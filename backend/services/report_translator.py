"""Regional language translation service for FloriCare diagnosis reports."""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from google.genai._gaos.lib import compat_errors as gaos_errors

from backend.services.ai_vision import (
    DEFAULT_GEMINI_MODEL,
    DEFAULT_HTTP_TIMEOUT_MS,
    PLACEHOLDER_KEYS,
    VisionInvalidRequestError,
    VisionNetworkError,
    VisionNotConfiguredError,
    VisionRateLimitError,
    VisionServiceError,
    VisionTimeoutError,
    VisionUnavailableError,
)

logger = logging.getLogger("floricare.translate")

BACKEND_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"

SUPPORTED_LANGUAGES: dict[str, str] = {
    "en": "English",
    "kn": "Kannada (ಕನ್ನಡ)",
    "hi": "Hindi (हिन्दी)",
    "mr": "Marathi (मराठी)",
}

TARGET_SCRIPT_NAMES: dict[str, str] = {
    "kn": "Kannada",
    "hi": "Devanagari",
    "mr": "Devanagari",
}

TRANSLATABLE_REPORT_KEYS = (
    "flower",
    "scientific_name",
    "disease",
    "category",
    "detection_status",
    "description",
    "severity_label",
    "severity_explanation",
    "severity_description",
    "observed_note",
    "preliminary_disclaimer",
    "overview_details",
    "symptoms",
    "causes",
    "treatment_details",
    "treatments_catalog",
    "official_indian_portals",
    "prevention_details",
    "additional_info",
    "ai_observations",
    "references",
)

URL_RE = re.compile(r"https?://\S+")
TEMP_UNIT_RE = re.compile(r"(?<=[\d\s–-])°[CF]\b|°[CF]\b")
ASCII_WORD_RE = re.compile(r"[A-Za-z]{2,}")
GLUED_ASCII_IN_INDIC_RE = re.compile(
    r"[\u0900-\u097F\u0C80-\u0CFF][A-Za-z:_-]*[A-Za-z]+[A-Za-z0-9:_-]*[\u0900-\u097F\u0C80-\u0CFF]*"
    r"|[A-Za-z]+[\u0900-\u097F\u0C80-\u0CFF]"
    r"|[\u0900-\u097F\u0C80-\u0CFF]:[\u0900-\u097F\u0C80-\u0CFF]"
)


class ReportTranslatorService:
    """Translates verified English pathology payloads into regional Indic languages."""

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
        if self._explicit_api_key is not None:
            return self._explicit_api_key.strip()
        if not os.getenv("GEMINI_API_KEY") and BACKEND_ENV_PATH.exists():
            load_dotenv(BACKEND_ENV_PATH, override=False)
        return os.getenv("GEMINI_API_KEY", "").strip()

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

    def _get_client(self) -> genai.Client:
        key = self.api_key
        if key in PLACEHOLDER_KEYS:
            raise VisionNotConfiguredError(
                "GEMINI_API_KEY is not configured. Add your key to backend/.env."
            )

        with self._lock:
            if self._client is None or self._cached_key != key:
                client = genai.Client(
                    api_key=key,
                    http_options=types.HttpOptions(
                        timeout=self._timeout_ms,
                        retry_options=types.HttpRetryOptions(attempts=1),
                    ),
                )
                retry_cfg = getattr(
                    getattr(client.interactions, "sdk_configuration", None),
                    "retry_config",
                    None,
                )
                if retry_cfg is not None:
                    retry_cfg.strategy = "none"
                    retry_cfg.max_retries = 0
                    retry_cfg.retry_connection_errors = False
                self._client = client
                self._cached_key = key
            return self._client

    @staticmethod
    def extract_translatable_subset(report: dict[str, Any]) -> dict[str, Any]:
        subset: dict[str, Any] = {}
        for key in TRANSLATABLE_REPORT_KEYS:
            val = report.get(key)
            if val is None:
                continue
            if key == "references" and isinstance(val, list):
                cleaned_refs = [
                    {
                        k: ref.get(k, "")
                        for k in ("title", "source")
                        if isinstance(ref.get(k), str) and ref.get(k, "").strip()
                    }
                    for ref in val
                    if isinstance(ref, dict)
                ]
                if cleaned_refs:
                    subset[key] = cleaned_refs
            elif key == "official_indian_portals" and isinstance(val, list):
                cleaned_portals = [
                    {
                        k: portal.get(k, "")
                        for k in ("title", "description")
                        if isinstance(portal.get(k), str) and portal.get(k, "").strip()
                    }
                    for portal in val
                    if isinstance(portal, dict)
                ]
                if cleaned_portals:
                    subset[key] = cleaned_portals
            elif key == "treatments_catalog" and isinstance(val, dict):
                cat_subset = {
                    k: val[k]
                    for k in ("cultural", "biological", "chemical")
                    if k in val and isinstance(val[k], list)
                }
                if cat_subset:
                    subset[key] = cat_subset
            elif key == "ai_observations" and isinstance(val, dict):
                obs_subset = {
                    k: v
                    for k, v in val.items()
                    if k
                    in {
                        "observed_note",
                        "visual_reasoning",
                        "observed_symptoms",
                        "observed_visual_clues",
                        "possible_causes",
                        "candidate_differential",
                        "possible_lookalikes",
                        "quick_checks",
                        "retake_tip",
                        "image_quality_note",
                        "detected_flower",
                        "preliminary_severity",
                    }
                    and v
                }
                if obs_subset:
                    subset[key] = obs_subset
            else:
                subset[key] = val
        return subset

    @staticmethod
    def _extract_raw_text(interaction: Any) -> str:
        text = (getattr(interaction, "output_text", None) or "").strip()
        if text:
            return text
        steps = getattr(interaction, "steps", None) or []
        for step in steps:
            if getattr(step, "type", None) == "user_input":
                continue
            content = getattr(step, "content", None)
            if isinstance(content, list):
                for item in content:
                    t = (
                        item.get("text")
                        if isinstance(item, dict)
                        else getattr(item, "text", None)
                    )
                    if isinstance(t, str) and t.strip():
                        return t.strip()
        return ""

    @staticmethod
    def _clean_json_text(raw: str) -> str:
        cleaned = raw.strip()
        if cleaned.startswith("```"):
            lines = cleaned.splitlines()
            if lines and lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            cleaned = "\n".join(lines).strip()
        return cleaned

    @staticmethod
    def _safe_error_summary(exc: Exception) -> str:
        raw = str(exc).strip().splitlines()[0] if str(exc) else ""
        return raw[:240]

    @classmethod
    def _normalize_value(cls, candidate: Any, reference: Any) -> Any:
        if isinstance(reference, str):
            if isinstance(candidate, str) and candidate.strip():
                return candidate.strip()
            return reference
        if isinstance(reference, list):
            if reference and all(isinstance(item, dict) for item in reference):
                cand_list = candidate if isinstance(candidate, list) else []
                return [
                    cls._normalize_value(
                        cand_list[idx] if idx < len(cand_list) else {},
                        ref_item,
                    )
                    for idx, ref_item in enumerate(reference)
                ]
            if isinstance(candidate, list):
                cleaned_items = [
                    item.strip()
                    for item in candidate
                    if isinstance(item, str) and item.strip()
                ]
                if cleaned_items:
                    return cleaned_items
            return list(reference)
        if isinstance(reference, dict):
            source_dict = candidate if isinstance(candidate, dict) else {}
            return {
                k: cls._normalize_value(source_dict.get(k), v)
                for k, v in reference.items()
            }
        return reference if candidate is None else candidate

    @classmethod
    def normalize_translated_payload(
        cls,
        parsed: dict[str, Any],
        source_subset: dict[str, Any],
    ) -> dict[str, Any]:
        """Ensure translated JSON strictly matches the English source schema & types."""
        return {
            key: cls._normalize_value(parsed.get(key), source_val)
            for key, source_val in source_subset.items()
        }

    @classmethod
    def find_script_leaks(
        cls,
        payload: Any,
        *,
        allow_brand: bool = False,
        _prefix: str = "",
    ) -> dict[str, str]:
        """Return {dot_path: value} for strings containing Latin words or glued ASCII corruption."""
        leaks: dict[str, str] = {}
        if isinstance(payload, dict):
            for key, val in payload.items():
                if key in {"url", "id", "frac_group"}:
                    continue
                path = f"{_prefix}.{key}" if _prefix else str(key)
                leaks.update(
                    cls.find_script_leaks(val, allow_brand=allow_brand, _prefix=path)
                )
        elif isinstance(payload, list):
            for idx, item in enumerate(payload):
                path = f"{_prefix}.{idx}" if _prefix else str(idx)
                leaks.update(
                    cls.find_script_leaks(item, allow_brand=allow_brand, _prefix=path)
                )
        elif isinstance(payload, str):
            text = URL_RE.sub(" ", payload)
            text = TEMP_UNIT_RE.sub(" ", text)
            if allow_brand:
                text = re.sub(r"\bFloriCare\b", " ", text)
            if ASCII_WORD_RE.search(text) or GLUED_ASCII_IN_INDIC_RE.search(text):
                leaks[_prefix or "value"] = payload
        return leaks

    @staticmethod
    def _set_dot_path(target: Any, path: str, value: str) -> None:
        parts = path.split(".")
        curr = target
        for seg in parts[:-1]:
            if isinstance(curr, dict) and seg in curr:
                curr = curr[seg]
            elif isinstance(curr, list) and seg.isdigit() and int(seg) < len(curr):
                curr = curr[int(seg)]
            else:
                return
        last = parts[-1]
        if isinstance(curr, dict) and last in curr and isinstance(curr[last], str):
            curr[last] = value
        elif isinstance(curr, list) and last.isdigit() and int(last) < len(curr):
            if isinstance(curr[int(last)], str):
                curr[int(last)] = value

    def _call_gemini_json(
        self,
        *,
        client: genai.Client,
        active_model: str,
        system_instruction: str,
        user_prompt: str,
        lang_code: str,
        timeout_seconds: float,
        t_start: float,
    ) -> dict[str, Any]:
        try:
            interaction = client.interactions.create(
                model=active_model,
                input=[
                    {
                        "type": "user_input",
                        "content": [{"type": "text", "text": user_prompt}],
                    }
                ],
                system_instruction=system_instruction,
                store=False,
                response_format={"type": "text", "mime_type": "application/json"},
                generation_config={"thinking_level": "minimal"},
                timeout=timeout_seconds,
            )
        except (gaos_errors.APITimeoutError, httpx.TimeoutException, TimeoutError) as exc:
            logger.warning(
                "Translation timed out after %.2fs (%s: %s)",
                time.perf_counter() - t_start,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            raise VisionTimeoutError(
                "Translation timed out after 25 seconds. Showing the verified English report instead."
            ) from exc
        except (gaos_errors.APIConnectionError, httpx.ConnectError, httpx.NetworkError) as exc:
            logger.warning(
                "Translation network error after %.2fs (%s: %s)",
                time.perf_counter() - t_start,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            raise VisionNetworkError(
                "Unable to reach the translation service. Showing the English report instead."
            ) from exc
        except (gaos_errors.APIError, genai_errors.APIError) as exc:
            status_code = getattr(exc, "status_code", getattr(exc, "code", None))
            logger.warning(
                "Translation API error after %.2fs (status=%s, %s: %s)",
                time.perf_counter() - t_start,
                status_code,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            if status_code == 429:
                raise VisionRateLimitError(
                    "Gemini translation rate limit reached. Showing the verified English report instead."
                ) from exc
            if status_code == 503:
                raise VisionUnavailableError(
                    "Translation service temporarily overloaded (503). Showing English report instead."
                ) from exc
            if status_code in {408, 504}:
                raise VisionTimeoutError(
                    "Translation request timed out. Showing English report instead."
                ) from exc
            if status_code == 400:
                raise VisionInvalidRequestError(
                    "Translation request format was rejected by Gemini."
                ) from exc
            raise VisionServiceError(
                "Unable to translate the report right now. Showing English report instead."
            ) from exc
        except Exception as exc:
            logger.warning(
                "Translation unexpected failure after %.2fs (%s: %s)",
                time.perf_counter() - t_start,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            raise VisionServiceError(
                "Unable to translate the report right now. Showing English report instead."
            ) from exc

        raw_text = self._clean_json_text(self._extract_raw_text(interaction))
        if not raw_text:
            raise VisionServiceError(
                "The translation service returned an empty response. Showing English report."
            )

        try:
            parsed = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            raise VisionServiceError(
                "The translation response was not valid JSON. Showing English report."
            ) from exc

        if not isinstance(parsed, dict):
            raise VisionServiceError(
                "Unexpected translation payload format. Showing English report."
            )
        return parsed

    def _run_targeted_cleanup(
        self,
        *,
        client: genai.Client,
        active_model: str,
        lang_label: str,
        script_name: str,
        lang_code: str,
        normalized: dict[str, Any],
        leaks: dict[str, str],
        timeout_seconds: float,
        t_start: float,
    ) -> None:
        remaining_budget = timeout_seconds - (time.perf_counter() - t_start)
        if remaining_budget < 2.0:
            logger.warning(
                "Skipping translation cleanup pass due to tight timeout budget (%.2fs remaining)",
                remaining_budget,
            )
            return

        logger.warning(
            "Translation leak guard triggered for lang=%s on %d field(s): %s",
            lang_code,
            len(leaks),
            list(leaks.keys()),
        )
        cleanup_sys = (
            f"You are cleaning partially translated agricultural JSON strings into 100% pure {lang_label} "
            f"written strictly in {script_name} script.\n"
            "Rules:\n"
            "1. Return ONLY a valid JSON object with the exact same flat keys.\n"
            "2. Remove all English parenthetical glosses (for example, remove '(Powdery Mildew)' or '(Red Flags)').\n"
            "3. Fix any corrupted mixed-script words cleanly into proper native wording.\n"
            f"4. Transliterate every Latin plant/pathogen name, website domain, or acronym (such as FRAC, ICAR, TNAU, CIB&RC, ppqs.gov.in, PPE, KVK, KCC, Bacillus subtilis) into {script_name} script or everyday wording.\n"
            "5. Leave ZERO A-Z or a-z Latin letters anywhere in any value."
        )
        cleanup_prompt = (
            f"Rewrite every value cleanly in pure {lang_label} ({script_name} script only):\n"
            + json.dumps(leaks, ensure_ascii=False)
        )
        try:
            fixed_map = self._call_gemini_json(
                client=client,
                active_model=active_model,
                system_instruction=cleanup_sys,
                user_prompt=cleanup_prompt,
                lang_code=lang_code,
                timeout_seconds=max(2.0, min(remaining_budget, 12.0)),
                t_start=t_start,
            )
        except Exception as exc:
            logger.warning(
                "Targeted translation cleanup pass did not complete (%s)",
                type(exc).__name__,
            )
            return

        for dot_path, fixed_val in fixed_map.items():
            if dot_path in leaks and isinstance(fixed_val, str) and fixed_val.strip():
                self._set_dot_path(normalized, dot_path, fixed_val.strip())

    def _translate_structured_dict(
        self,
        subset: dict[str, Any],
        target_language: str,
    ) -> dict[str, Any]:
        lang_code = (target_language or "").strip().lower()
        if lang_code not in TARGET_SCRIPT_NAMES:
            raise VisionInvalidRequestError(
                "Target translation language must be one of: kn, hi, mr."
            )

        if not subset:
            raise VisionInvalidRequestError(
                "Diagnosis report contains no translatable text fields."
            )

        client = self._get_client()
        lang_label = SUPPORTED_LANGUAGES[lang_code]
        script_name = TARGET_SCRIPT_NAMES[lang_code]

        system_instruction = (
            f"You are an accurate agricultural translator translating a plant health JSON object "
            f"from English into natural, everyday {lang_label} for flower farmers.\n"
            "Strict Script Rules:\n"
            "1. Return ONLY a single valid JSON object preserving the EXACT same JSON keys (including `treatments_catalog.home_cultural` and `treatments_catalog.cultural`), nested structure, and array lengths.\n"
            f"2. Translate EVERY user-visible string value purely into {lang_label} using ONLY {script_name} script.\n"
            "3. NEVER add English glosses or translations in parentheses (for example, never write '(Powdery Mildew)', '(Petioles)', '(Red Flags)', or '(Bacillus subtilis)').\n"
            f"4. NEVER leave Latin botanical/pathogen names (such as 'Rosa × hybrida', 'Gerbera jamesonii', 'Diplocarpon rosae', 'Botrytis cinerea', 'Erysiphe cichoracearum', 'Podosphaera xanthii'), domain names ('ppqs.gov.in', 'icardfr.in', 'iihr.res.in'), or English acronyms ('CIB&RC', 'FRAC', 'ICAR', 'DFR', 'IIHR', 'TNAU', 'PPE', 'KVK', 'KCC', 'AI', 'FloriCare') in A-Z letters — transliterate them phonetically into {script_name} script or express them naturally. Keep exact short FRAC codes inside `frac_group` fields (such as 'M1', 'M2', 'M3', 'NC') unchanged.\n"
            "5. Keep digits (0-9) and '°C'/'%' intact, and never mix Latin letters inside native words.\n"
            "6. Never add, invent, or alter pesticide dosages or recommendations. Output valid JSON only."
        )

        user_prompt = (
            f"Translate all string values inside this JSON object into pure {lang_label} ({script_name} script ONLY):\n"
            + json.dumps(subset, ensure_ascii=False)
        )

        active_model = self.model_name
        timeout_seconds = max(1.0, self._timeout_ms / 1000.0)
        t_start = time.perf_counter()

        logger.info(
            "Report translation started (model=%s, target=%s)",
            active_model,
            lang_code,
        )

        parsed = self._call_gemini_json(
            client=client,
            active_model=active_model,
            system_instruction=system_instruction,
            user_prompt=user_prompt,
            lang_code=lang_code,
            timeout_seconds=timeout_seconds,
            t_start=t_start,
        )
        normalized = self.normalize_translated_payload(parsed, subset)

        leaks = self.find_script_leaks(normalized)
        if leaks:
            self._run_targeted_cleanup(
                client=client,
                active_model=active_model,
                lang_label=lang_label,
                script_name=script_name,
                lang_code=lang_code,
                normalized=normalized,
                leaks=leaks,
                timeout_seconds=timeout_seconds,
                t_start=t_start,
            )
            normalized = self.normalize_translated_payload(normalized, subset)
            remaining = self.find_script_leaks(normalized)
            if remaining:
                logger.warning(
                    "Translation fields still contain Latin/corrupted tokens after cleanup (target=%s): %s",
                    lang_code,
                    list(remaining.keys()),
                )

        logger.info(
            "Report translation finished in %.2fs (target=%s)",
            time.perf_counter() - t_start,
            lang_code,
        )
        return normalized

    def translate_report(
        self,
        report: dict[str, Any],
        target_language: str,
    ) -> dict[str, Any]:
        subset = self.extract_translatable_subset(report)
        return self._translate_structured_dict(subset, target_language)

    def translate_catalog_list(
        self,
        flower_name: str,
        flower_scientific_name: str,
        diseases: list[dict[str, Any]],
        target_language: str,
    ) -> dict[str, Any]:
        subset = {
            "flower": flower_name,
            "scientific_name": flower_scientific_name,
            "diseases": [
                {
                    "name": d.get("name", ""),
                    "scientific_name": d.get("scientific_name", "") or "",
                    "category": d.get("category", "") or "",
                    "severity": d.get("severity", "") or "",
                    "description": d.get("description", "") or "",
                    "affected_parts": (
                        []
                        if (d.get("category") or "").strip().lower() == "healthy"
                        else ((d.get("overview") or {}).get("affected_parts") or [])
                    ),
                    "symptoms": d.get("symptoms") or [],
                    "spread_mechanism": (
                        ""
                        if (d.get("category") or "").strip().lower() == "healthy"
                        else ((d.get("overview") or {}).get("spread_mechanism") or "")
                    ),
                    "favourable_conditions": (
                        (d.get("additional_info") or {}).get("favourable_conditions")
                        or ""
                    ),
                }
                for d in diseases
            ],
        }
        return self._translate_structured_dict(subset, target_language)
