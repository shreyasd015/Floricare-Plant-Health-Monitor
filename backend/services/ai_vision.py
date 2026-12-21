"""Google Gemini Vision service for observe-first preliminary plant health assessment."""

from __future__ import annotations

import hashlib
import io
import json
import logging
import os
import re
import threading
import time
from typing import Any, Literal

import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from PIL import Image
from pydantic import BaseModel, Field, ValidationError, model_validator

from backend.services.disease_catalog import build_condition_enum_and_lookup

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_HTTP_TIMEOUT_MS = 25_000
MAX_VISION_IMAGE_DIM = 1280
VISION_PROMPT_VERSION = "v3_balanced_differential"
PLACEHOLDER_KEYS = {"", "your_gemini_api_key_here", "replace_with_key"}
_SLUG_LIKE_RE = re.compile(r"^[a-z0-9]+(?:[-_][a-z0-9]+)+$", re.IGNORECASE)

logger = logging.getLogger("floricare.vision")

_DIFFERENTIAL_VISUAL_CUES: dict[str, str] = {
    "rose-black-spot": (
        "Black-to-dark-brown circular spots on leaves with diffuse FEATHERY or FRINGED margins, "
        "often starting on older lower leaves with surrounding yellowing halos."
    ),
    "rose-powdery-mildew": (
        "Dusty WHITE-to-GRAY POWDERY coating on upper/lower leaf surfaces, tender shoots, sepals, "
        "or flower buds; young leaves often curl or twist."
    ),
    "rose-downy-mildew": (
        "ANGULAR purplish-red, dark brown, or black leaf lesions sharply bounded by leaf veins, "
        "often with yellowing foliage/leaf drop and sometimes pale felty growth on undersides."
    ),
    "rose-rust": (
        "Bright ORANGE-to-RUSTY powdery pustules clustered on leaf undersides paired with small "
        "yellow/pale upper leaf spots (turning dark brown/black late season)."
    ),
    "rose-botrytis-blight": (
        "Water-soaked or necrotic brown spots/flecks expanding into soft brown petal blotches, "
        "bud blast (drooping brown unopened buds), cut-stem dieback, or fuzzy gray-brown mold on "
        "petals/calyx. Reserve 'inconclusive_or_other' only if dry papery crisp outer edges on an "
        "otherwise clean aging spent bloom show no sunken rot or bud blight."
    ),
    "rose-healthy": (
        "Clean green foliage and undamaged petals without spotting, white powder, pustules, "
        "angular vein blotches, or brown petal blight/mold."
    ),
    "gerbera-powdery-mildew": (
        "Noticeable WHITE flour-like POWDERY patches on upper/lower leaf blades, petioles, or "
        "flower stalks."
    ),
    "gerbera-leaf-spot": (
        "Circular or irregular dark brown/black spots on LEAVES with yellow halos or CONCENTRIC RINGS "
        "(often coalescing to leaf blight/scorch)."
    ),
    "gerbera-phytophthora-crown-rot": (
        "Sudden WHOLE-PLANT WILTING even in moist soil, dull grayish-green/yellowing leaves losing "
        "turgor, and dark brown-black soft rot at the crown or soil line."
    ),
    "gerbera-botrytis-blight": (
        "Water-soaked brown petal flecks expanding into soft brown ray-floret blotches, center blight, "
        "or fuzzy gray-brown mold in humid conditions."
    ),
    "gerbera-healthy": (
        "Firm upright green leaves and bright clean blooms without spotting, white powder, wilt, or mold."
    ),
}


class VisionNotConfiguredError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or unconfigured."""


class VisionRateLimitError(RuntimeError):
    """Raised immediately when Gemini API rate or quota limits are reached."""


class VisionUnavailableError(RuntimeError):
    """Raised immediately when the Gemini API reports temporary unavailability (503)."""


class VisionTimeoutError(RuntimeError):
    """Raised when the Gemini Vision API request exceeds the strict HTTP timeout."""


class VisionInvalidRequestError(RuntimeError):
    """Raised when the Gemini API rejects the request schema or parameters (400)."""


class VisionNetworkError(RuntimeError):
    """Raised when a network/DNS/socket connection error prevents reaching Gemini."""


class VisionServiceError(RuntimeError):
    """Raised on Gemini API, network, or response-parsing failures."""


class PlantVisionAssessment(BaseModel):
    """Observe-first structured visual diagnostic output returned by Gemini Vision."""

    detected_subject: Literal["rose", "gerbera", "other_plant", "not_a_plant", "unclear"] = Field(
        description="Identified crop or object from pixels, or 'unclear' on tight leaf close-ups."
    )
    primary_plant_part: Literal[
        "petals_or_buds",
        "leaves",
        "stem_or_cane",
        "crown_or_soil_line",
        "whole_plant",
        "unclear",
    ] = Field(description="Dominant anatomical plant part visible in the frame.")
    observed_visual_clues: list[str] = Field(
        default_factory=list,
        description="2-4 short objective visual observations strictly from pixels (no disease names).",
    )
    visible_fungal_growth: Literal[
        "none_visible",
        "white_powder",
        "fuzzy_gray_brown_mold",
        "orange_yellow_pustules",
        "pale_felty_underside",
        "unclear",
    ] = Field(description="Direct fungal growth morphology visible on the surface, if any.")
    visual_observation_summary: str = Field(
        default="",
        description=(
            "One plain-English visual summary sentence (10-24 words) describing what visible spots, "
            "lesions, powder, mold, or clean tissue appear in the photo. NEVER output slug IDs with "
            "hyphens or underscores such as rose-botrytis-blight or rose-healthy."
        ),
    )
    predicted_condition_id: str = Field(
        description="Exact catalog ID for the selected flower, 'healthy', or 'inconclusive_or_other'."
    )
    visual_certainty: Literal["clear", "ambiguous", "inconclusive"] = Field(
        description="Visual certainty of the match based strictly on visible clues."
    )
    possible_lookalikes: list[str] = Field(
        default_factory=list,
        description="0-3 plausible alternative explanations/look-alikes (empty list when 'clear').",
    )
    quick_checks: list[str] = Field(
        default_factory=list,
        description="1-2 practical physical checks before spraying (when 'ambiguous' or 'inconclusive').",
    )
    retake_tip: str = Field(
        default="",
        description="Short 1-line retake tip (when 'ambiguous' or 'inconclusive', empty otherwise).",
    )
    preliminary_severity: Literal["Low", "Moderate", "High", "Uncertain"] = Field(
        default="Uncertain",
        description="Preliminary visual severity estimate based solely on visible tissue impact.",
    )

    @model_validator(mode="before")
    @classmethod
    def _coerce_legacy_summary(cls, data: Any) -> Any:
        if isinstance(data, dict) and not data.get("visual_observation_summary"):
            legacy = data.get("candidate_differential")
            if isinstance(legacy, str) and legacy.strip():
                copied = dict(data)
                copied["visual_observation_summary"] = legacy.strip()
                return copied
        return data


def is_catalog_slug(text: str, known_ids: set[str] | None = None) -> bool:
    """Return True if text is a raw machine slug/ID rather than a human visual sentence."""
    clean = (text or "").strip()
    if not clean:
        return False
    lowered = clean.lower()
    if lowered == "inconclusive_or_other":
        return True
    if known_ids and lowered in {k.lower() for k in known_ids}:
        return True
    if " " not in clean and _SLUG_LIKE_RE.match(clean):
        return True
    if known_ids:
        tokens = [tok.strip(".,;:/()[]") for tok in clean.split()]
        lowered_ids = {k.lower() for k in known_ids}
        if tokens and all(tok.lower() in lowered_ids for tok in tokens):
            return True
    return False


def sanitize_visual_clues(
    clues: list[str] | None,
    known_ids: set[str] | None = None,
) -> list[str]:
    """Filter out raw slug IDs if a model accidentally places a catalog ID inside clues."""
    cleaned: list[str] = []
    for raw in clues or []:
        item = str(raw or "").strip()
        if not item or is_catalog_slug(item, known_ids):
            continue
        cleaned.append(item)
    return cleaned


def sanitize_observation_text(
    raw_text: str | None,
    fallback_clues: list[str] | None = None,
    known_ids: set[str] | None = None,
) -> str:
    """Ensure Observed in photo prose is always plain English visual observation (never a raw slug)."""
    text = (raw_text or "").strip()
    if text and not is_catalog_slug(text, known_ids):
        if known_ids:
            words = text.split()
            lowered_ids = {k.lower() for k in known_ids} | {"inconclusive_or_other"}
            filtered = [w for w in words if w.strip(".,;:()[]").lower() not in lowered_ids]
            candidate = " ".join(filtered).strip(" .,;:-")
            if len(candidate) >= 12:
                return candidate if candidate.endswith(".") else f"{candidate}."
        else:
            return text

    clean_clues = sanitize_visual_clues(fallback_clues, known_ids)
    if clean_clues:
        joined = "; ".join(clean_clues[:3]).strip()
        return joined if joined.endswith(".") else f"{joined}."
    return ""


def compute_image_sha256(image_bytes: bytes) -> str:
    """Return full SHA-256 hex digest for image content traceability."""
    return hashlib.sha256(image_bytes).hexdigest()


def build_vision_cache_key(
    flower_name: str,
    image_bytes: bytes,
    prompt_version: str = VISION_PROMPT_VERSION,
) -> tuple[str, str, str]:
    """Build an unambiguous content-addressed cache key scoped by flower, SHA-256, and prompt version."""
    return (
        (flower_name or "").strip().lower(),
        compute_image_sha256(image_bytes),
        prompt_version,
    )


def build_condition_enum(catalog_entries: list[dict[str, Any]]) -> list[str]:
    """Build a strict, deduplicated enum list from the single source of truth over diseases.json."""
    ordered_ids, _ = build_condition_enum_and_lookup(catalog_entries)
    return ordered_ids


def build_vision_response_schema(allowed_condition_ids: list[str]) -> dict[str, Any]:
    """Build a flat JSON schema enforcing visual-first property ordering and strict ID enums."""
    return {
        "type": "object",
        "properties": {
            "detected_subject": {
                "type": "string",
                "enum": ["rose", "gerbera", "other_plant", "not_a_plant", "unclear"],
            },
            "primary_plant_part": {
                "type": "string",
                "enum": [
                    "petals_or_buds",
                    "leaves",
                    "stem_or_cane",
                    "crown_or_soil_line",
                    "whole_plant",
                    "unclear",
                ],
            },
            "observed_visual_clues": {
                "type": "array",
                "items": {"type": "string"},
            },
            "visible_fungal_growth": {
                "type": "string",
                "enum": [
                    "none_visible",
                    "white_powder",
                    "fuzzy_gray_brown_mold",
                    "orange_yellow_pustules",
                    "pale_felty_underside",
                    "unclear",
                ],
            },
            "visual_observation_summary": {"type": "string"},
            "predicted_condition_id": {
                "type": "string",
                "enum": list(allowed_condition_ids),
            },
            "visual_certainty": {
                "type": "string",
                "enum": ["clear", "ambiguous", "inconclusive"],
            },
            "possible_lookalikes": {
                "type": "array",
                "items": {"type": "string"},
            },
            "quick_checks": {
                "type": "array",
                "items": {"type": "string"},
            },
            "retake_tip": {"type": "string"},
            "preliminary_severity": {
                "type": "string",
                "enum": ["Low", "Moderate", "High", "Uncertain"],
            },
        },
        "required": [
            "detected_subject",
            "primary_plant_part",
            "observed_visual_clues",
            "visible_fungal_growth",
            "visual_observation_summary",
            "predicted_condition_id",
            "visual_certainty",
            "possible_lookalikes",
            "quick_checks",
            "retake_tip",
            "preliminary_severity",
        ],
    }


def build_differential_visual_key(
    selected_flower: str, catalog_entries: list[dict[str, Any]]
) -> str:
    """Build a distinguishing visual key strictly from entries actually present in diseases.json."""
    lines = [
        f"Distinguishing Visual Key for {selected_flower} (match by plant part + spot edge + surface texture):"
    ]
    for entry in catalog_entries or []:
        cid = str(entry.get("id") or "").strip()
        name = str(entry.get("name") or cid).strip()
        if not cid:
            continue
        cue = _DIFFERENTIAL_VISUAL_CUES.get(cid)
        if not cue:
            desc = str(entry.get("description") or "").strip()
            cue = desc or f"Catalog condition '{name}'."
        lines.append(f"- {cid} ({name}): {cue}")
    return "\n".join(lines)


class GeminiVisionService:
    """Thread-safe wrapper around the official google-genai SDK with strict timeouts."""

    def __init__(
        self,
        api_key: str | None = None,
        model_name: str | None = None,
        timeout_ms: int = DEFAULT_HTTP_TIMEOUT_MS,
    ) -> None:
        self._explicit_api_key = api_key
        self._explicit_model_name = model_name
        self._timeout_ms = timeout_ms
        self._lock = threading.Lock()
        self._client: genai.Client | None = None
        self._cached_key: str | None = None

    @property
    def api_key(self) -> str:
        raw = (
            self._explicit_api_key
            if self._explicit_api_key is not None
            else os.getenv("GEMINI_API_KEY", "")
        )
        return raw.strip()

    @property
    def model_name(self) -> str:
        raw = (
            self._explicit_model_name
            if self._explicit_model_name is not None
            else os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
        )
        return raw.strip() or DEFAULT_GEMINI_MODEL

    @property
    def is_configured(self) -> bool:
        return self.api_key not in PLACEHOLDER_KEYS

    def status(self) -> dict[str, Any]:
        configured = self.is_configured
        return {
            "ready": configured,
            "mode": "gemini_vision" if configured else "not_configured",
            "framework": f"google-genai ({self.model_name})" if configured else None,
            "supports_flower_identification": configured,
            "confidence_threshold": None,
            "error": (
                None
                if configured
                else "GEMINI_API_KEY is not configured in backend/.env."
            ),
        }

    def _build_http_options(self) -> types.HttpOptions:
        return types.HttpOptions(
            timeout=self._timeout_ms,
            # Disable automatic Retry-After/backoff loops so 429/503/timeouts fail fast.
            retry_options=types.HttpRetryOptions(attempts=1),
        )

    def _get_client(self) -> genai.Client:
        key = self.api_key
        if key in PLACEHOLDER_KEYS:
            raise VisionNotConfiguredError(
                "GEMINI_API_KEY is not configured. Add your key to backend/.env."
            )

        with self._lock:
            if self._client is None or self._cached_key != key:
                self._client = genai.Client(
                    api_key=key,
                    http_options=self._build_http_options(),
                )
                self._cached_key = key
            return self._client

    @staticmethod
    def _encode_rgb_jpeg(
        pil_image: Image.Image, max_dim: int = MAX_VISION_IMAGE_DIM
    ) -> tuple[bytes, tuple[int, int]]:
        rgb = pil_image.convert("RGB")
        if max(rgb.size) > max_dim:
            rgb = rgb.copy()
            rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=88, optimize=True)
        return buf.getvalue(), rgb.size

    def _build_generation_config(
        self,
        system_instruction: str,
        response_schema: dict[str, Any] | None = None,
    ) -> types.GenerateContentConfig:
        schema = response_schema or build_vision_response_schema(
            ["healthy", "inconclusive_or_other"]
        )
        return types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.1,
            response_mime_type="application/json",
            response_json_schema=schema,
            thinking_config=types.ThinkingConfig(thinking_level="minimal"),
            http_options=self._build_http_options(),
        )

    @staticmethod
    def _coerce_catalog_entries(
        catalog_entries: list[dict[str, Any]] | None,
        catalog_disease_names: list[str] | None,
        selected_flower: str,
    ) -> list[dict[str, Any]]:
        if catalog_entries:
            return [dict(item) for item in catalog_entries if item.get("id")]
        slug_prefix = (selected_flower or "crop").strip().lower().replace(" ", "-")
        entries: list[dict[str, Any]] = []
        for raw_name in catalog_disease_names or []:
            clean = str(raw_name).strip()
            if not clean:
                continue
            cid = f"{slug_prefix}-{clean.lower().replace(' ', '-')}"
            entries.append({"id": cid, "name": clean})
        return entries

    def analyze_plant_image(
        self,
        pil_image: Image.Image,
        selected_flower: str,
        catalog_disease_names: list[str] | None = None,
        catalog_entries: list[dict[str, Any]] | None = None,
        request_start: float | None = None,
    ) -> PlantVisionAssessment:
        t_start = request_start if request_start is not None else time.perf_counter()
        client = self._get_client()
        image_bytes, encoded_size = self._encode_rgb_jpeg(pil_image)

        entries = self._coerce_catalog_entries(
            catalog_entries, catalog_disease_names, selected_flower
        )
        allowed_ids = build_condition_enum(entries)
        visual_key = build_differential_visual_key(selected_flower, entries)

        system_instruction = (
            "You are an agricultural plant pathology vision assistant for FloriCare, "
            "specializing in Rose and Gerbera cultivation. Inspect visual pixels FIRST before choosing predicted_condition_id.\n\n"
            f"{visual_key}\n\n"
            "Strict Classification Rules:\n"
            "1. Observe BEFORE diagnosing: populate detected_subject, primary_plant_part, 2-4 objective "
            "observed_visual_clues (colour, lesion margin shape, plant part, surface texture), visible_fungal_growth, "
            "and a natural plain-English visual_observation_summary sentence FIRST. NEVER write raw catalog slugs "
            "(like rose-botrytis-blight or rose-healthy) inside observed_visual_clues or visual_observation_summary.\n"
            "2. Select the best matching catalog predicted_condition_id whenever visible symptoms reasonably match "
            "one of the listed diseases (or '-healthy' when foliage and petals look clean). If key confirmatory clues "
            "(like underside spores) are partly obscured or look-alikes overlap, still choose the best-matching catalog ID "
            "and set visual_certainty='ambiguous' with 1-2 possible_lookalikes and quick_checks.\n"
            "3. Distinguish diseases carefully by plant part + spot edge + coating (do not force leaf-spot or mildew "
            "photos into Botrytis Blight). Reserve predicted_condition_id='inconclusive_or_other' ONLY when the frame is "
            "too blurry/dark to judge, clearly outside the disease catalog (e.g., clean torn petal or insect chewing alone), "
            "or a non-supported crop/non-plant image.\n"
            "4. Crop identity rule: if the image clearly shows Rose when Gerbera is selected (or Gerbera when Rose is selected), "
            "set detected_subject to the true crop ('rose' or 'gerbera'). On tight single-leaf close-ups where species is unclear, "
            "set detected_subject='unclear'. On non-plant images, set detected_subject='not_a_plant' and predicted_condition_id='inconclusive_or_other'.\n"
            "5. When visual_certainty='clear', keep possible_lookalikes=[], quick_checks=[], retake_tip=''. When 'ambiguous' or "
            "'inconclusive', give 1-3 human-readable possible_lookalikes, 1-2 quick_checks, and a short 1-line retake_tip.\n"
            "6. Never invent pesticide dosages, spray intervals, or diseases not in the enum."
        )
        user_prompt = (
            f"Selected FloriCare module: {selected_flower}.\n"
            f"Allowed predicted_condition_id enum: {json.dumps(allowed_ids)}.\n"
            "Examine the photo carefully, describe what is visibly happening in plain English (no slugs in prose), "
            "and return valid JSON."
        )

        active_model = self.model_name
        schema = build_vision_response_schema(allowed_ids)
        config = self._build_generation_config(system_instruction, response_schema=schema)

        logger.info(
            "[+%.2fs] Gemini call started (model=%s, encoded=%dx%d, payload=%.1f KB, prompt=%s)",
            time.perf_counter() - t_start,
            active_model,
            encoded_size[0],
            encoded_size[1],
            len(image_bytes) / 1024.0,
            VISION_PROMPT_VERSION,
        )

        call_start = time.perf_counter()
        try:
            response = client.models.generate_content(
                model=active_model,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"),
                    user_prompt,
                ],
                config=config,
            )
        except genai_errors.APIError as exc:
            elapsed = time.perf_counter() - call_start
            status_code = getattr(exc, "code", None)
            logger.warning(
                "[+%.2fs] Gemini API error after %.2fs (status=%s)",
                time.perf_counter() - t_start,
                elapsed,
                status_code,
            )
            if status_code == 429:
                raise VisionRateLimitError(
                    "The Gemini Vision API rate limit has been reached. Please wait a moment and try again."
                ) from exc
            if status_code == 503:
                raise VisionUnavailableError(
                    "The Gemini Vision service is temporarily overloaded (503). Please try again shortly."
                ) from exc
            if status_code in {408, 504}:
                raise VisionTimeoutError(
                    "The Gemini Vision request timed out. Please try again with a smaller or clearer image."
                ) from exc
            if status_code in {401, 403}:
                raise VisionServiceError(
                    "Gemini API authentication failed. Please check GEMINI_API_KEY in backend/.env."
                ) from exc
            if status_code == 404:
                raise VisionServiceError(
                    f"Configured Gemini model '{active_model}' was not found or is unavailable for this API key."
                ) from exc
            if status_code == 400:
                raise VisionInvalidRequestError(
                    "The Gemini Vision request format was rejected. Please try again."
                ) from exc
            raise VisionServiceError(
                "The Gemini Vision service returned an error while analyzing the image."
            ) from exc
        except (httpx.TimeoutException, TimeoutError) as exc:
            elapsed = time.perf_counter() - call_start
            logger.warning(
                "[+%.2fs] Gemini request timed out after %.2fs",
                time.perf_counter() - t_start,
                elapsed,
            )
            raise VisionTimeoutError(
                "Gemini Vision analysis timed out after 25 seconds. Please try again."
            ) from exc
        except Exception as exc:
            elapsed = time.perf_counter() - call_start
            logger.warning(
                "[+%.2fs] Gemini network/client failure after %.2fs (%s)",
                time.perf_counter() - t_start,
                elapsed,
                type(exc).__name__,
            )
            raise VisionServiceError(
                "Unable to reach the Gemini Vision API. Check your internet connection and try again."
            ) from exc

        logger.info(
            "[+%.2fs] Gemini call finished in %.2fs",
            time.perf_counter() - t_start,
            time.perf_counter() - call_start,
        )

        parsed = getattr(response, "parsed", None)
        if isinstance(parsed, PlantVisionAssessment):
            assessment = parsed
        else:
            raw_text = (getattr(response, "text", None) or "").strip()
            if not raw_text:
                logger.warning("Gemini Vision returned empty response text for flower=%s", selected_flower)
                raise VisionServiceError(
                    "The AI Vision service returned an empty response. Please try again."
                )
            if raw_text.startswith("```"):
                lines = raw_text.splitlines()
                if lines and lines[0].startswith("```"):
                    lines = lines[1:]
                if lines and lines[-1].strip() == "```":
                    lines = lines[:-1]
                raw_text = "\n".join(lines).strip()
            try:
                payload = json.loads(raw_text)
                assessment = PlantVisionAssessment.model_validate(payload)
            except (json.JSONDecodeError, ValidationError) as exc:
                logger.warning(
                    "Gemini Vision structured parse failed (%s): %s",
                    type(exc).__name__,
                    str(exc)[:180],
                )
                raise VisionServiceError(
                    "The AI Vision service returned an unreadable response format. Please try again."
                ) from exc

        # Strictly validate semantics against runtime enum in Python as well
        allowed_set = set(allowed_ids)
        clean_clues = sanitize_visual_clues(assessment.observed_visual_clues, allowed_set)
        clean_summary = sanitize_observation_text(
            assessment.visual_observation_summary,
            clean_clues,
            allowed_set,
        )
        raw_pred = (assessment.predicted_condition_id or "").strip()
        clean_id = raw_pred
        if clean_id not in allowed_set:
            # Normalize hyphens/underscores/case strictly against known allowed IDs before declaring inconclusive
            norm_pred = re.sub(r"[\s_-]+", "", raw_pred.lower())
            canonical_map = {re.sub(r"[\s_-]+", "", cid.lower()): cid for cid in allowed_ids}
            clean_id = canonical_map.get(norm_pred, "inconclusive_or_other")

        if clean_id not in allowed_set:
            logger.warning(
                "Gemini Vision predicted ID %r did not match runtime enum %s",
                raw_pred,
                allowed_ids,
            )
            assessment = assessment.model_copy(
                update={
                    "observed_visual_clues": clean_clues,
                    "visual_observation_summary": clean_summary,
                    "predicted_condition_id": "inconclusive_or_other",
                    "visual_certainty": "inconclusive",
                    "preliminary_severity": "Uncertain",
                }
            )
        else:
            updates: dict[str, Any] = {
                "observed_visual_clues": clean_clues,
                "visual_observation_summary": clean_summary,
                "predicted_condition_id": clean_id,
            }
            if assessment.visual_certainty == "clear":
                updates.update(
                    {
                        "possible_lookalikes": [],
                        "quick_checks": [],
                        "retake_tip": "",
                    }
                )
            assessment = assessment.model_copy(update=updates)

        return assessment
