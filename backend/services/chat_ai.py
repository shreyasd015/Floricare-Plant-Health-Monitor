"""Context-aware Gemini Interactions chat service anchored to verified pathology data."""

from __future__ import annotations

import json
import logging
import os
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
from backend.services.disease_catalog import DiseaseCatalog

logger = logging.getLogger("floricare.chat")

MAX_HISTORY_MESSAGES = 20
BACKEND_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
CHAT_LANGUAGE_LABELS = {
    "en": "English",
    "kn": "Kannada (ಕನ್ನಡ)",
    "hi": "Hindi (हिन्दी)",
    "mr": "Marathi (मराठी)",
}


class FloriCareChatService:
    """Thread-safe agricultural chat service backed by Google Gemini Interactions API."""

    def __init__(
        self,
        catalog: DiseaseCatalog | None = None,
        api_key: str | None = None,
        model_name: str | None = None,
        timeout_ms: int = DEFAULT_HTTP_TIMEOUT_MS,
    ) -> None:
        self._catalog = catalog or DiseaseCatalog()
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
                # Ensure the Interactions sub-client never sleeps on Retry-After / 429 backoff.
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

    def _build_system_instruction(
        self,
        flower: str,
        disease_name: str,
        detection_context: dict[str, Any] | None,
        language: str = "en",
        latest_spray_log: dict[str, Any] | None = None,
    ) -> str:
        matched = self._catalog.get_disease(disease_name, flower_name=flower)
        verified_block = ""
        if matched:
            _, profile = matched
            is_healthy_profile = (profile.get("category") or "").lower() == "healthy"
            verified_summary = {
                "flower": flower,
                "disease": profile.get("name"),
                "scientific_name": profile.get("scientific_name"),
                "category": profile.get("category"),
                "severity": profile.get("severity"),
                "severity_explanation": profile.get("severity_explanation"),
                "overview": profile.get("overview"),
                "symptoms": profile.get("symptoms"),
                "causes": profile.get("causes"),
                "treatment": profile.get("treatment"),
                "treatments_catalog": (
                    None if is_healthy_profile else profile.get("treatments_catalog")
                ),
                "official_indian_portals": (
                    []
                    if is_healthy_profile
                    else self._catalog.get_official_indian_portals()
                ),
                "prevention": profile.get("prevention"),
                "additional_info": profile.get("additional_info"),
                "references": profile.get("references"),
            }
            verified_block = (
                "\nVerified Pathology Reference (diseases.json):\n"
                + json.dumps(verified_summary, ensure_ascii=False)
            )

        ctx_block = ""
        if detection_context:
            safe_ctx = {
                k: v
                for k, v in detection_context.items()
                if k
                in {
                    "flower",
                    "disease",
                    "scientific_name",
                    "severity",
                    "severity_label",
                    "detection_source",
                    "ai_observations",
                }
            }
            if safe_ctx:
                ctx_block = (
                    "\nCurrent Image Preliminary Detection Context:\n"
                    + json.dumps(safe_ctx, ensure_ascii=False)
                )

        spray_block = ""
        if latest_spray_log:
            spray_block = (
                "\nLatest Logged Treatment Step for This Scan:\n"
                + json.dumps(latest_spray_log, ensure_ascii=False)
            )

        lang_code = (language or "en").strip().lower()
        lang_label = CHAT_LANGUAGE_LABELS.get(lang_code, "English")
        script_names = {
            "kn": "Kannada",
            "hi": "Devanagari",
            "mr": "Devanagari",
        }
        language_rule = (
            f"6. Respond 100% in natural, everyday {lang_label} using ONLY {script_names[lang_code]} script. "
            "Do NOT include English words in parentheses, do NOT write botanical or pathogen scientific names "
            "in Latin script, and do NOT leave English acronyms (like FRAC, ICAR, KVK, AI, or FloriCare) in A-Z letters—"
            f"transliterate or express every term naturally in {lang_label}."
            if lang_code in script_names
            else "6. Respond clearly in English."
        )

        return (
            "You are FloriCare's agricultural assistant for Rose and Gerbera cultivation.\n"
            f"Active crop: {flower}. Preliminary detected condition: {disease_name}.\n\n"
            "Core Rules:\n"
            "1. Answer clearly in concise, point-wise Markdown (short bullet points and bold headings when helpful).\n"
            "2. Anchor your guidance to the verified pathology reference and preliminary detection context below. "
            "Treat photo-based detection as a preliminary visual assessment—never claim laboratory certainty.\n"
            "3. Anchor all home/pot (`home_cultural`), farm/garden (`cultural`), biological, and chemical treatment guidance strictly to the curated `treatments_catalog` entries, their reference `frac_group` codes (for resistance rotation), latest logged spray (if provided), and official portals below. "
            "Never invent pesticide brand names, new active ingredients, numeric dosages (ml/L or g/L), tank mixes, or pre-harvest intervals; always tell growers to follow the registered product label and confirm with your local KVK or call KCC 1800-180-1551.\n"
            "4. Remember details the user shares earlier in this conversation (such as pot vs. field/polyhouse, "
            "watering habits, weather, or location) and tailor follow-up answers accordingly.\n"
            "5. If the user asks unrelated off-topic questions (not about Rose, Gerbera, plant health, or cultivation), "
            "politely redirect them back to plant care for their detected crop.\n"
            f"{language_rule}"
            f"{ctx_block}"
            f"{spray_block}"
            f"{verified_block}"
        )

    @staticmethod
    def _build_interaction_steps(
        history_messages: list[dict[str, Any]],
        new_user_message: str,
    ) -> list[dict[str, Any]]:
        """Build Interactions API step_list input, always ending on user_input."""
        steps: list[dict[str, Any]] = []
        recent = history_messages[-MAX_HISTORY_MESSAGES:]
        for msg in recent:
            step_type = (
                "model_output" if msg.get("role") == "assistant" else "user_input"
            )
            content = (msg.get("content") or "").strip()
            if not content:
                continue
            steps.append(
                {
                    "type": step_type,
                    "content": [{"type": "text", "text": content}],
                }
            )

        steps.append(
            {
                "type": "user_input",
                "content": [{"type": "text", "text": new_user_message.strip()}],
            }
        )
        return steps

    @staticmethod
    def _extract_reply_text(interaction: Any) -> str:
        text = (getattr(interaction, "output_text", None) or "").strip()
        if text:
            return text

        steps = getattr(interaction, "steps", None) or []
        parts: list[str] = []
        for step in steps:
            step_type = getattr(step, "type", None)
            if step_type == "user_input":
                continue
            step_text = getattr(step, "text", None)
            if isinstance(step_text, str) and step_text.strip():
                parts.append(step_text.strip())
                continue
            content = getattr(step, "content", None)
            if isinstance(content, str) and content.strip():
                parts.append(content.strip())
            elif isinstance(content, list):
                for item in content:
                    item_text = (
                        item.get("text")
                        if isinstance(item, dict)
                        else getattr(item, "text", None)
                    )
                    if isinstance(item_text, str) and item_text.strip():
                        parts.append(item_text.strip())

        return "\n\n".join(parts).strip()

    @staticmethod
    def _safe_error_summary(exc: Exception) -> str:
        raw = str(exc).strip().splitlines()[0] if str(exc) else ""
        return raw[:240]

    def generate_reply(
        self,
        flower: str,
        disease_name: str,
        detection_context: dict[str, Any] | None,
        history_messages: list[dict[str, Any]],
        user_message: str,
        language: str = "en",
        latest_spray_log: dict[str, Any] | None = None,
    ) -> str:
        client = self._get_client()
        system_instruction = self._build_system_instruction(
            flower=flower,
            disease_name=disease_name,
            detection_context=detection_context,
            language=language,
            latest_spray_log=latest_spray_log,
        )
        steps = self._build_interaction_steps(history_messages, user_message)
        active_model = self.model_name
        timeout_seconds = max(1.0, self._timeout_ms / 1000.0)

        t_start = time.perf_counter()
        logger.info(
            "Chat interaction started (model=%s, flower=%s, disease=%s, steps=%d)",
            active_model,
            flower,
            disease_name,
            len(steps),
        )

        try:
            interaction = client.interactions.create(
                model=active_model,
                input=steps,
                system_instruction=system_instruction,
                store=False,
                generation_config={"thinking_level": "minimal"},
                timeout=timeout_seconds,
            )
        except (gaos_errors.APITimeoutError, httpx.TimeoutException, TimeoutError) as exc:
            logger.warning(
                "Chat interaction timed out after %.2fs (%s: %s)",
                time.perf_counter() - t_start,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            raise VisionTimeoutError(
                "The AI assistant timed out after 25 seconds. Please try again."
            ) from exc
        except (gaos_errors.APIConnectionError, httpx.ConnectError, httpx.NetworkError) as exc:
            logger.warning(
                "Chat interaction network error after %.2fs (%s: %s)",
                time.perf_counter() - t_start,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            raise VisionNetworkError(
                "Network connection to the Gemini AI service failed. Please check your internet connection and try again."
            ) from exc
        except (gaos_errors.APIError, genai_errors.APIError) as exc:
            elapsed = time.perf_counter() - t_start
            status_code = getattr(exc, "status_code", getattr(exc, "code", None))
            logger.warning(
                "Chat interaction API error after %.2fs (status=%s, %s: %s)",
                elapsed,
                status_code,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            if status_code == 429:
                raise VisionRateLimitError(
                    "The Gemini API rate limit has been reached. Please wait a moment and try again."
                ) from exc
            if status_code == 503:
                raise VisionUnavailableError(
                    "The Gemini AI service is temporarily overloaded (503). Please try again shortly."
                ) from exc
            if status_code in {408, 504}:
                raise VisionTimeoutError(
                    "The AI assistant request timed out. Please try again."
                ) from exc
            if status_code == 400:
                raise VisionInvalidRequestError(
                    "The AI assistant request format was rejected by Gemini (400 Invalid Request)."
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
                "The Gemini AI service returned an error. Please try again."
            ) from exc
        except Exception as exc:
            logger.warning(
                "Chat interaction unexpected failure after %.2fs (%s: %s)",
                time.perf_counter() - t_start,
                type(exc).__name__,
                self._safe_error_summary(exc),
            )
            raise VisionServiceError(
                "The AI assistant encountered an unexpected error while generating a reply."
            ) from exc

        reply = self._extract_reply_text(interaction)
        logger.info(
            "Chat interaction finished in %.2fs (chars=%d)",
            time.perf_counter() - t_start,
            len(reply),
        )
        if not reply:
            raise VisionServiceError(
                "The AI assistant returned an empty response. Please try again."
            )
        return reply
