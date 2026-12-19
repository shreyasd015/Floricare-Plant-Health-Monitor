"""Google Gemini Vision service for preliminary plant health assessment."""

from __future__ import annotations

import io
import json
import logging
import os
import threading
import time
from typing import Any, Literal

import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from PIL import Image
from pydantic import BaseModel, Field, ValidationError

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_HTTP_TIMEOUT_MS = 25_000
MAX_VISION_IMAGE_DIM = 1024
PLACEHOLDER_KEYS = {"", "your_gemini_api_key_here", "replace_with_key"}

logger = logging.getLogger("floricare.vision")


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
    """Structured diagnostic output returned by Gemini Vision."""

    is_plant: bool = Field(
        description="True if the image depicts plant foliage, stems, buds, roots, or flowers."
    )
    is_clear_enough: bool = Field(
        description="True if focus, lighting, and resolution allow preliminary visual inspection."
    )
    image_quality_note: str = Field(
        default="",
        description="Short note if the photo is blurry, dark, too distant, or non-plant.",
    )
    detected_flower: Literal["Rose", "Gerbera", "Other Plant", "Unknown"] = Field(
        description="Identified flower species if clearly distinguishable, or Unknown for close-up leaves."
    )
    matches_selected_flower: bool = Field(
        description=(
            "True if the image matches the selected flower OR species cannot be ruled out "
            "from a close-up leaf. False only if it clearly shows a different species."
        )
    )
    disease_name: str = Field(
        description=(
            "Exact matching condition name from the provided flower catalog, 'Healthy', "
            "'Uncertain', or 'Other: <name>' if a clearly distinct uncataloged condition is visible."
        )
    )
    observed_symptoms: list[str] = Field(
        default_factory=list,
        description="Visual symptoms directly observed in the submitted photograph.",
    )
    possible_causes: list[str] = Field(
        default_factory=list,
        description="Likely biological or environmental causes consistent with visible signs.",
    )
    preliminary_severity: Literal["Low", "Moderate", "High", "Uncertain"] = Field(
        description="Preliminary visual severity estimate based solely on visible tissue impact."
    )
    visual_reasoning: str = Field(
        default="",
        description="Concise 1-2 sentence explanation of the visible leaf/flower evidence.",
    )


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
            rgb.thumbnail((max_dim, max_dim), Image.Resampling.BILINEAR)
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=85, optimize=True)
        return buf.getvalue(), rgb.size

    def _build_generation_config(
        self,
        system_instruction: str,
    ) -> types.GenerateContentConfig:
        return types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=PlantVisionAssessment,
            thinking_config=types.ThinkingConfig(thinking_level="minimal"),
            http_options=self._build_http_options(),
        )

    def analyze_plant_image(
        self,
        pil_image: Image.Image,
        selected_flower: str,
        catalog_disease_names: list[str],
        request_start: float | None = None,
    ) -> PlantVisionAssessment:
        t_start = request_start if request_start is not None else time.perf_counter()
        client = self._get_client()
        image_bytes, encoded_size = self._encode_rgb_jpeg(pil_image)

        catalog_list = ", ".join(catalog_disease_names)
        system_instruction = (
            "You are an agricultural plant pathology vision assistant for FloriCare, "
            "specializing in Rose and Gerbera cultivation. Inspect the uploaded photograph "
            "carefully and respond ONLY using the requested JSON schema.\n"
            "Rules:\n"
            "1. Only report symptoms that are genuinely visible in the photo.\n"
            "2. Never invent pesticide dosages or chemical mixing rates.\n"
            "3. If the image is NOT a plant/leaf/stem/flower, set is_plant=false and disease_name='Uncertain'.\n"
            "4. If the image is too blurry, dark, overexposed, or distant to assess, set "
            "is_clear_enough=false and disease_name='Uncertain'.\n"
            "5. If the photo is a close-up leaf where species cannot be conclusively told apart, "
            "set detected_flower='Unknown' and matches_selected_flower=true. Set matches_selected_flower=false "
            "ONLY when the photo clearly shows a different flower or unrelated plant species."
        )
        user_prompt = (
            f"The user selected the '{selected_flower}' cultivation module.\n"
            f"Supported catalog conditions for {selected_flower}: [{catalog_list}].\n"
            "Examine the uploaded image:\n"
            "- Confirm whether it shows a plant and is clear enough to inspect.\n"
            "- Check whether it matches the selected flower.\n"
            "- If a catalog condition matches the visible evidence, set disease_name to that exact "
            "catalog name (or 'Healthy' if tissue looks healthy). Otherwise use 'Uncertain' or "
            "'Other: <condition name>'."
        )

        active_model = self.model_name
        config = self._build_generation_config(system_instruction)

        logger.info(
            "[+%.2fs] Gemini call started (model=%s, encoded=%dx%d, payload=%.1f KB)",
            time.perf_counter() - t_start,
            active_model,
            encoded_size[0],
            encoded_size[1],
            len(image_bytes) / 1024.0,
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
            return parsed

        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            raise VisionServiceError(
                "The AI Vision service returned an empty response. Please try again."
            )

        try:
            payload = json.loads(raw_text)
            return PlantVisionAssessment.model_validate(payload)
        except (json.JSONDecodeError, ValidationError) as exc:
            raise VisionServiceError(
                "The AI Vision service returned an unreadable response format. Please try again."
            ) from exc
