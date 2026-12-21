"""FloriCare Flask Backend API for AI-based Plant Disease Detection."""

from __future__ import annotations

import logging
import os
import re
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_models.image_processor import (  # noqa: E402
    ImageValidationError,
    validate_and_load_rgb,
)
from ai_models.predictor import (  # noqa: E402
    ModelInferenceError,
    ModelNotLoadedError,
    PlantDiseasePredictor,
)
from backend.services.ai_vision import (  # noqa: E402
    GeminiVisionService,
    PlantVisionAssessment,
    VisionInvalidRequestError,
    VisionNetworkError,
    VisionNotConfiguredError,
    VisionRateLimitError,
    VisionServiceError,
    VisionTimeoutError,
    VisionUnavailableError,
    sanitize_observation_text,
    sanitize_visual_clues,
)
from backend.services.chat_ai import FloriCareChatService  # noqa: E402
from backend.services.chat_db import ChatDatabase, ChatDatabaseError  # noqa: E402
from backend.services.disease_catalog import DiseaseCatalog  # noqa: E402
from backend.services.report_translator import (  # noqa: E402
    SUPPORTED_LANGUAGES,
    ReportTranslatorService,
)
from backend.services.weather_service import (  # noqa: E402
    OpenMeteoWeatherService,
    WeatherServiceError,
)

MAX_CHAT_MESSAGE_CHARS = 2000
TRANSLATION_NOTICE = (
    "AI-translated from the verified English profile — always verify "
    "pesticide/treatment labels before use."
)

if not logging.getLogger().handlers:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

logger = logging.getLogger("floricare.api")

PRELIMINARY_DISCLAIMER = (
    "Preliminary AI visual assessment powered by Google Gemini Vision. "
    "Treatment and prevention guidance are sourced from verified agricultural "
    "pathology references. Always follow registered product labels and confirm "
    "severe outbreaks with a local agricultural extension specialist."
)


_PASSIVE_HEALTHY_STEP_PATTERNS = (
    re.compile(r"^no\s+(curative|active)?\s*(disease\s+)?treatment\s+(is\s+)?required", re.I),
    re.compile(r"^no\s+treatment\s+needed\s+unless", re.I),
    re.compile(r"^not\s+needed\s+unless", re.I),
    re.compile(r"^avoid\s+unnecessary\s+fungicide", re.I),
    re.compile(r"^do\s+not\s+apply\s+unnecessary", re.I),
    re.compile(r"^reserve\s+crop-protection\s+sprays\s+only", re.I),
    re.compile(r"^monitor\s+regularly\s+and\s+apply\s+protection\s+only", re.I),
)


_AFFECTED_PART_TAG_RULES = (
    ("roots_crown", re.compile(r"\b(roots?|plant crown)\b", re.I)),
    ("buds_petals", re.compile(r"\b(buds?|petals?|florets?)\b", re.I)),
    ("leaves", re.compile(r"\b(leaf|leaves|foliage|rosette)\b", re.I)),
    ("flower_stalks", re.compile(r"\bflower\s+stalks?\b|\bpedicels?\b", re.I)),
    ("stems_canes", re.compile(r"\b(stems?|canes?|shoots?)\b", re.I)),
    ("petioles", re.compile(r"\bpetioles?\b", re.I)),
)


def _extract_affected_part_tags(
    affected_parts: list[Any] | None, *, is_healthy: bool = False
) -> list[str]:
    """Extract up to 3 concise canonical part tags strictly from existing affected_parts."""
    if is_healthy or not isinstance(affected_parts, list):
        return []
    tags: list[str] = []
    for raw_item in affected_parts:
        text = str(raw_item or "").strip()
        if not text or text.lower().startswith("none"):
            continue
        for tag_key, pattern in _AFFECTED_PART_TAG_RULES:
            if pattern.search(text) and tag_key not in tags:
                tags.append(tag_key)
                if len(tags) >= 3:
                    return tags
    return tags


def _count_checklist_items(report_payload: dict[str, Any]) -> int:
    if report_payload.get("is_inconclusive"):
        return 0
    is_healthy = bool(report_payload.get("is_healthy"))
    treatment = report_payload.get("treatment_details") or {}
    prevention = report_payload.get("prevention_details") or {}

    if is_healthy:
        treat_cats = (
            "immediate_actions",
            "infected_parts_management",
            "cultural_practices",
            "precautions",
        )
    else:
        treat_cats = (
            "immediate_actions",
            "infected_parts_management",
            "cultural_practices",
            "biological_options",
            "chemical_options",
            "application_instructions",
            "precautions",
        )

    count = 0
    for cat in treat_cats:
        items = treatment.get(cat) or []
        if not isinstance(items, list):
            continue
        for step in items:
            clean = str(step or "").strip()
            if not clean:
                continue
            if is_healthy and any(p.match(clean) for p in _PASSIVE_HEALTHY_STEP_PATTERNS):
                continue
            count += 1

    prev_keys = (
        "watering_practices",
        "plant_spacing",
        "sunlight_and_ventilation",
        "hygiene_and_sanitation",
        "soil_management",
        "regular_inspection",
        "preventive_practices",
    )
    for field in prev_keys:
        if str(prevention.get(field) or "").strip():
            count += 1
    return count


def _sanitize_saved_report_snapshot(
    report_obj: dict[str, Any] | None, known_slugs: set[str] | None = None
) -> dict[str, Any] | None:
    if not isinstance(report_obj, dict):
        return report_obj
    copied = dict(report_obj)
    ai_obs = dict(copied.get("ai_observations") or {}) if isinstance(copied.get("ai_observations"), dict) else {}
    raw_clues = ai_obs.get("observed_visual_clues") or ai_obs.get("observed_symptoms") or []
    clean_clues = sanitize_visual_clues(raw_clues if isinstance(raw_clues, list) else [], known_slugs)
    clean_note = sanitize_observation_text(
        ai_obs.get("observed_note")
        or ai_obs.get("visual_reasoning")
        or ai_obs.get("candidate_differential")
        or copied.get("observed_note"),
        clean_clues,
        known_slugs,
    )
    if ai_obs:
        ai_obs["observed_visual_clues"] = clean_clues
        ai_obs["observed_symptoms"] = clean_clues
        ai_obs["observed_note"] = clean_note
        ai_obs["visual_reasoning"] = clean_note
        ai_obs["candidate_differential"] = clean_note
        copied["ai_observations"] = ai_obs
    copied["observed_note"] = clean_note
    return copied


def _flatten_treatment(treatment: dict[str, Any]) -> list[str]:
    ordered_keys = [
        "immediate_actions",
        "infected_parts_management",
        "cultural_practices",
        "biological_options",
        "chemical_options",
        "application_instructions",
        "precautions",
    ]
    steps: list[str] = []
    for key in ordered_keys:
        items = treatment.get(key) or []
        steps.extend(items)
    return steps


def _flatten_prevention(prevention: dict[str, str]) -> list[str]:
    ordered_keys = [
        "watering_practices",
        "soil_management",
        "plant_spacing",
        "sunlight_and_ventilation",
        "hygiene_and_sanitation",
        "regular_inspection",
        "preventive_practices",
    ]
    return [prevention[key] for key in ordered_keys if prevention.get(key)]


def _build_disease_payload(
    flower_name: str,
    disease: dict[str, Any],
    confidence: float | None = None,
    flower_identified_by_model: bool = False,
    model_severity: str | None = None,
    image_metadata: dict[str, Any] | None = None,
    ai_observations: dict[str, Any] | None = None,
    preliminary_disclaimer: str | None = None,
    detection_source: str | None = None,
    report_id: str | None = None,
    analyzed_at: str | None = None,
    official_indian_portals: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    is_healthy = (disease.get("category") or "").lower() == "healthy"
    treatment_details = disease.get("treatment", {})
    prevention_details = disease.get("prevention", {})
    raw_catalog = None if is_healthy else disease.get("treatments_catalog")

    if model_severity and model_severity != "Uncertain":
        severity_value = model_severity
        severity_source = (
            "gemini_vision_preliminary" if ai_observations else "model"
        )
    else:
        severity_value = disease.get("severity_level") or disease.get("severity", "Moderate")
        severity_source = "knowledge_base"

    return {
        "success": True,
        "report_id": report_id or str(uuid.uuid4()),
        "analyzed_at": analyzed_at
        or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "flower": flower_name,
        "flower_identified_by_model": flower_identified_by_model,
        "disease": disease["name"],
        "scientific_name": disease.get("scientific_name"),
        "category": disease.get("category"),
        "is_healthy": is_healthy,
        "confidence": confidence,
        "detection_status": (
            "Healthy Plant Tissue" if is_healthy else "Disease Detected"
        ),
        "detection_source": detection_source,
        "preliminary_disclaimer": preliminary_disclaimer,
        "ai_observations": ai_observations,
        "description": disease.get("description", ""),
        "overview_details": disease.get("overview", {}),
        "symptoms": disease.get("symptoms", []),
        "causes": disease.get("causes", []),
        "treatment": _flatten_treatment(treatment_details),
        "treatment_details": treatment_details,
        "treatments_catalog": raw_catalog,
        "official_indian_portals": [] if is_healthy else (official_indian_portals or []),
        "prevention": _flatten_prevention(prevention_details),
        "prevention_details": prevention_details,
        "severity": severity_value,
        "severity_label": disease.get("severity", severity_value),
        "severity_source": severity_source,
        "severity_explanation": disease.get("severity_explanation", ""),
        "severity_description": disease.get("severity_explanation", ""),
        "observed_note": (ai_observations or {}).get("observed_note", ""),
        "additional_info": disease.get("additional_info", {}),
        "references": disease.get("references", []),
        "image_metadata": image_metadata,
    }


def _validate_upload_request(active_catalog: DiseaseCatalog):
    """Validate flower parameter and uploaded image, returning (flower_name, ProcessedImage)."""
    flower_raw = (request.form.get("flower") or "").strip()
    if not flower_raw:
        raise ImageValidationError(
            "UNSUPPORTED_FLOWER",
            "Please select either Rose or Gerbera before analyzing an image.",
        )

    flower_meta = active_catalog.get_flower_metadata(flower_raw)
    if not flower_meta:
        raise ImageValidationError(
            "UNSUPPORTED_FLOWER",
            f"'{flower_raw}' is not currently supported. Please select Rose or Gerbera.",
        )

    if "image" not in request.files:
        raise ImageValidationError(
            "NO_IMAGE",
            "Please upload a plant or leaf image before running analysis.",
        )

    processed = validate_and_load_rgb(request.files["image"])
    return flower_meta["flower_name"], processed


def _build_inconclusive_payload(
    *,
    flower_name: str,
    report_id: str,
    image_metadata: dict[str, Any] | None,
    ai_observations: dict[str, Any],
    detection_source: str,
    official_indian_portals: list[dict[str, Any]],
) -> dict[str, Any]:
    inconclusive_urgency = (
        "Visual symptoms in this photograph cannot be matched confidently to a single "
        "catalog condition — inspect leaf undersides, stems, and soil moisture in person "
        "before applying chemical sprays."
    )
    return {
        "success": True,
        "report_id": report_id,
        "analyzed_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "flower": flower_name,
        "flower_identified_by_model": ai_observations.get("detected_subject")
        == flower_name.lower(),
        "disease": "Needs Closer Look",
        "scientific_name": None,
        "category": "Inconclusive",
        "is_healthy": False,
        "is_inconclusive": True,
        "confidence": None,
        "detection_status": "Needs Closer Look",
        "detection_source": detection_source,
        "preliminary_disclaimer": PRELIMINARY_DISCLAIMER,
        "ai_observations": ai_observations,
        "observed_note": (ai_observations or {}).get("observed_note", ""),
        "description": (
            "Visual clues in this photo do not clearly match a single verified catalog "
            "condition with certainty."
        ),
        "overview_details": {},
        "symptoms": [],
        "causes": [],
        "treatment": [],
        "treatment_details": {},
        "treatments_catalog": None,
        "official_indian_portals": official_indian_portals or [],
        "prevention": [],
        "prevention_details": {},
        "severity": "Uncertain",
        "severity_label": "Needs Closer Look",
        "severity_source": "gemini_vision_preliminary",
        "severity_explanation": inconclusive_urgency,
        "severity_description": inconclusive_urgency,
        "additional_info": {},
        "references": [],
        "image_metadata": image_metadata,
    }


def _handle_gemini_prediction(
    active_vision: GeminiVisionService,
    active_catalog: DiseaseCatalog,
    active_chat_db: ChatDatabase,
    selected_flower: str,
    processed,
    request_start: float,
    plant_label: str = "",
):
    catalog_entries = active_catalog.list_diseases(selected_flower) or []
    catalog_names = [entry["name"] for entry in catalog_entries]
    report_id = str(uuid.uuid4())
    sha8 = getattr(processed, "sha256", "")[:8] or "nohash"

    try:
        assessment: PlantVisionAssessment = active_vision.analyze_plant_image(
            pil_image=processed.image,
            selected_flower=selected_flower,
            catalog_disease_names=catalog_names,
            catalog_entries=catalog_entries,
            request_start=request_start,
        )
    except VisionNotConfiguredError as exc:
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "MODEL_NOT_LOADED",
                    "image_validated": True,
                    "image": processed.to_metadata(),
                    "message": str(exc),
                }
            ),
            503,
        )
    except VisionRateLimitError as exc:
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "RATE_LIMITED",
                    "message": str(exc),
                }
            ),
            429,
        )
    except VisionUnavailableError as exc:
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "AI_UNAVAILABLE",
                    "message": str(exc),
                }
            ),
            503,
        )
    except VisionTimeoutError as exc:
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "AI_TIMEOUT",
                    "message": str(exc),
                }
            ),
            504,
        )
    except VisionServiceError as exc:
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "AI_SERVICE_ERROR",
                    "message": str(exc),
                }
            ),
            502,
        )

    subject = (assessment.detected_subject or "").strip().lower()
    if subject == "not_a_plant":
        logger.info(
            "[FloriCare Vision] report_id=%s flower=%s sha8=%s subject=%s part=%s fungal_growth=%s predicted=%s certainty=%s matched=non_plant",
            report_id,
            selected_flower,
            sha8,
            assessment.detected_subject,
            assessment.primary_plant_part,
            assessment.visible_fungal_growth,
            assessment.predicted_condition_id,
            assessment.visual_certainty,
        )
        clue_note = (
            f" ({assessment.observed_visual_clues[0]})"
            if assessment.observed_visual_clues
            else ""
        )
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "NON_PLANT_IMAGE",
                    "message": (
                        "The uploaded image does not appear to show a plant, leaf, or flower"
                        f"{clue_note}. Please upload a clear plant photograph."
                    ),
                }
            ),
            422,
        )

    if subject in {"rose", "gerbera"} and subject != selected_flower.lower():
        detected = subject.capitalize()
        logger.info(
            "[FloriCare Vision] report_id=%s flower=%s sha8=%s subject=%s part=%s fungal_growth=%s predicted=%s certainty=%s matched=wrong_flower",
            report_id,
            selected_flower,
            sha8,
            assessment.detected_subject,
            assessment.primary_plant_part,
            assessment.visible_fungal_growth,
            assessment.predicted_condition_id,
            assessment.visual_certainty,
        )
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "FLOWER_MISMATCH",
                    "detected_flower": detected,
                    "selected_flower": selected_flower,
                    "message": (
                        f"The uploaded image appears to be {detected}, but you are "
                        f"currently in the {selected_flower} module. Switch to {detected} "
                        f"or upload a {selected_flower} photograph."
                    ),
                }
            ),
            422,
        )

    if subject == "other_plant":
        logger.info(
            "[FloriCare Vision] report_id=%s flower=%s sha8=%s subject=%s part=%s fungal_growth=%s predicted=%s certainty=%s matched=unsupported_flower",
            report_id,
            selected_flower,
            sha8,
            assessment.detected_subject,
            assessment.primary_plant_part,
            assessment.visible_fungal_growth,
            assessment.predicted_condition_id,
            assessment.visual_certainty,
        )
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "UNSUPPORTED_FLOWER",
                    "message": (
                        "The uploaded image does not appear to match Rose or Gerbera. "
                        "FloriCare currently supports Rose and Gerbera cultivation."
                    ),
                }
            ),
            422,
        )

    detected_flower_display = (
        "Rose"
        if subject == "rose"
        else "Gerbera"
        if subject == "gerbera"
        else "Unknown"
    )
    allowed_ids, _ = active_catalog.build_condition_lookup(selected_flower)
    known_slugs = set(allowed_ids)
    sanitized_clues = sanitize_visual_clues(assessment.observed_visual_clues, known_slugs)
    observed_note = sanitize_observation_text(
        assessment.visual_observation_summary,
        sanitized_clues,
        known_slugs,
    )

    ai_observations = {
        "detected_subject": assessment.detected_subject,
        "primary_plant_part": assessment.primary_plant_part,
        "observed_symptoms": sanitized_clues,
        "observed_visual_clues": sanitized_clues,
        "visible_fungal_growth": assessment.visible_fungal_growth,
        "observed_note": observed_note,
        "visual_reasoning": observed_note,
        "candidate_differential": observed_note,
        "predicted_condition_id": assessment.predicted_condition_id,
        "visual_certainty": assessment.visual_certainty,
        "possible_lookalikes": (
            []
            if assessment.visual_certainty == "clear"
            else assessment.possible_lookalikes
        ),
        "quick_checks": (
            [] if assessment.visual_certainty == "clear" else assessment.quick_checks
        ),
        "retake_tip": (
            "" if assessment.visual_certainty == "clear" else assessment.retake_tip
        ),
        "preliminary_severity": assessment.preliminary_severity,
        "detected_flower": detected_flower_display,
    }

    raw_pred_id = (assessment.predicted_condition_id or "").strip()
    matched = active_catalog.get_by_condition_id(
        raw_pred_id, flower_name=selected_flower
    )
    if raw_pred_id.lower() == "inconclusive_or_other":
        match_status = "inconclusive"
    elif matched is None:
        match_status = "unmatched"
    else:
        match_status = "ok"

    logger.info(
        "[FloriCare Vision] report_id=%s flower=%s sha8=%s subject=%s part=%s fungal_growth=%s predicted=%s certainty=%s matched=%s",
        report_id,
        selected_flower,
        sha8,
        assessment.detected_subject,
        assessment.primary_plant_part,
        assessment.visible_fungal_growth,
        raw_pred_id,
        assessment.visual_certainty,
        match_status,
    )

    detection_source = f"Google Gemini Vision ({active_vision.model_name})"
    official_portals = active_catalog.get_official_indian_portals()

    if match_status != "ok" or not matched:
        inc_payload = _build_inconclusive_payload(
            flower_name=selected_flower,
            report_id=report_id,
            image_metadata=processed.to_metadata(),
            ai_observations=ai_observations,
            detection_source=detection_source,
            official_indian_portals=official_portals,
        )
        try:
            active_chat_db.save_scan_record(
                report_payload=inc_payload,
                condition_id=raw_pred_id or "inconclusive_or_other",
                pil_image=processed.image,
                checklist_total=0,
                plant_label=plant_label,
                image_hash=getattr(processed, "sha256", None) or None,
            )
        except ChatDatabaseError as exc:
            logger.warning("Failed to save inconclusive scan history for %s: %s", report_id, exc)
        return jsonify(inc_payload)

    flower_name, disease_entry = matched
    payload = _build_disease_payload(
        flower_name=flower_name,
        disease=disease_entry,
        confidence=None,
        flower_identified_by_model=subject == selected_flower.lower(),
        model_severity=assessment.preliminary_severity,
        image_metadata=processed.to_metadata(),
        ai_observations=ai_observations,
        preliminary_disclaimer=PRELIMINARY_DISCLAIMER,
        detection_source=detection_source,
        report_id=report_id,
        official_indian_portals=official_portals,
    )
    try:
        active_chat_db.save_scan_record(
            report_payload=payload,
            condition_id=str(disease_entry.get("id") or raw_pred_id),
            pil_image=processed.image,
            checklist_total=_count_checklist_items(payload),
            plant_label=plant_label,
            image_hash=getattr(processed, "sha256", None) or None,
        )
    except ChatDatabaseError as exc:
        logger.warning("Failed to save scan history for %s: %s", report_id, exc)
    return jsonify(payload)


def _map_vision_error(exc: Exception, *, chat_mode: bool = False):
    """Map Gemini SDK / network exceptions into clean HTTP status + JSON error."""
    if isinstance(exc, VisionNotConfiguredError):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "missing_key" if chat_mode else "MODEL_NOT_LOADED",
                    "error_category": "missing_key",
                    "message": str(exc),
                }
            ),
            503,
        )
    if isinstance(exc, VisionRateLimitError):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "rate_limited" if chat_mode else "RATE_LIMITED",
                    "error_category": "rate_limited",
                    "message": str(exc),
                }
            ),
            429,
        )
    if isinstance(exc, VisionUnavailableError):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "ai_unavailable" if chat_mode else "AI_UNAVAILABLE",
                    "error_category": "ai_unavailable",
                    "message": str(exc),
                }
            ),
            503,
        )
    if isinstance(exc, VisionTimeoutError):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "timeout" if chat_mode else "AI_TIMEOUT",
                    "error_category": "timeout",
                    "message": str(exc),
                }
            ),
            504,
        )
    if isinstance(exc, VisionInvalidRequestError):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "invalid_request",
                    "error_category": "invalid_request",
                    "message": str(exc),
                }
            ),
            400,
        )
    if isinstance(exc, VisionNetworkError):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "network_error",
                    "error_category": "network_error",
                    "message": str(exc),
                }
            ),
            502,
        )
    return (
        jsonify(
            {
                "success": False,
                "error_code": "ai_service_error" if chat_mode else "AI_SERVICE_ERROR",
                "error_category": "ai_service_error",
                "message": str(exc),
            }
        ),
        502,
    )


def create_app(
    predictor: PlantDiseasePredictor | None = None,
    catalog: DiseaseCatalog | None = None,
    vision_service: GeminiVisionService | None = None,
    chat_db: ChatDatabase | None = None,
    chat_service: FloriCareChatService | None = None,
    translator_service: ReportTranslatorService | None = None,
    weather_service: OpenMeteoWeatherService | None = None,
) -> Flask:
    load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

    app = Flask(__name__)
    max_upload_mb = int(os.getenv("FLORICARE_MAX_UPLOAD_MB", "10"))
    app.config["MAX_CONTENT_LENGTH"] = max_upload_mb * 1024 * 1024

    origins_raw = os.getenv(
        "FLORICARE_ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    allowed_origins = [o.strip() for o in origins_raw.split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

    model_dir_env = os.getenv("FLORICARE_MODEL_DIR")
    active_predictor = predictor or PlantDiseasePredictor(
        model_dir=model_dir_env if model_dir_env else None
    )
    if not active_predictor.is_ready:
        active_predictor.load()

    active_vision = vision_service or GeminiVisionService()
    active_catalog = catalog or DiseaseCatalog()
    active_chat_db = chat_db or ChatDatabase()
    active_chat_ai = chat_service or FloriCareChatService(catalog=active_catalog)
    active_translator = translator_service or ReportTranslatorService()
    active_weather = weather_service or OpenMeteoWeatherService()

    def _active_model_status() -> dict[str, Any]:
        if active_vision.is_configured:
            return active_vision.status()
        if active_predictor.is_ready:
            return active_predictor.status()
        return active_vision.status()

    @app.errorhandler(RequestEntityTooLarge)
    def handle_file_too_large(_err):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "FILE_TOO_LARGE",
                    "message": (
                        f"The uploaded image exceeds the {max_upload_mb} MB size limit. "
                        "Please upload a smaller image."
                    ),
                }
            ),
            413,
        )

    @app.get("/api/health")
    def health():
        return jsonify(
            {
                "success": True,
                "service": "FloriCare Disease Detection API",
                "supported_flowers": ["Rose", "Gerbera"],
                "max_upload_mb": max_upload_mb,
                "model": _active_model_status(),
            }
        )

    @app.get("/api/disease/list/<flower_name>")
    def list_diseases(flower_name: str):
        diseases = active_catalog.list_diseases(flower_name)
        if diseases is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "UNSUPPORTED_FLOWER",
                        "message": (
                            f"'{flower_name}' is not supported. FloriCare currently "
                            "supports Rose and Gerbera."
                        ),
                    }
                ),
                404,
            )

        flower_meta = active_catalog.get_flower_metadata(flower_name)
        lang = (request.args.get("lang") or "en").strip().lower()
        localized_catalog = None
        if lang in {"kn", "hi", "mr"}:
            catalog_cache_id = f"catalog_v2:{flower_meta['flower_name'].lower()}"
            try:
                cached_cat = active_chat_db.get_cached_translation(catalog_cache_id, lang)
            except ChatDatabaseError:
                cached_cat = None

            if cached_cat is not None:
                localized_catalog = cached_cat.get("translated_report")
            elif active_translator.is_configured:
                try:
                    translated_cat = active_translator.translate_catalog_list(
                        flower_name=flower_meta["flower_name"],
                        flower_scientific_name=flower_meta["scientific_name"],
                        diseases=diseases,
                        target_language=lang,
                    )
                    localized_catalog = translated_cat
                    if not active_translator.find_script_leaks(translated_cat):
                        try:
                            active_chat_db.save_cached_translation(
                                catalog_cache_id, lang, translated_cat
                            )
                        except ChatDatabaseError:
                            logger.warning(
                                "Failed to cache catalog translation (%s, %s)",
                                catalog_cache_id,
                                lang,
                            )
                except Exception as exc:
                    logger.warning(
                        "Catalog translation fallback to English (flower=%s, lang=%s, %s)",
                        flower_meta["flower_name"],
                        lang,
                        type(exc).__name__,
                    )

        translated_items = (
            localized_catalog.get("diseases", [])
            if isinstance(localized_catalog, dict)
            else []
        )

        response_diseases = []
        for idx, d in enumerate(diseases):
            t_item = (
                translated_items[idx]
                if idx < len(translated_items) and isinstance(translated_items[idx], dict)
                else {}
            )
            overview = d.get("overview") if isinstance(d.get("overview"), dict) else {}
            additional_info = (
                d.get("additional_info")
                if isinstance(d.get("additional_info"), dict)
                else {}
            )
            raw_category = d.get("category") or ""
            is_healthy_entry = raw_category.strip().lower() == "healthy"
            raw_affected_parts = (
                list(overview.get("affected_parts"))
                if isinstance(overview.get("affected_parts"), list)
                else []
            )
            raw_symptoms = (
                list(d.get("symptoms")) if isinstance(d.get("symptoms"), list) else []
            )
            raw_spread = str(overview.get("spread_mechanism") or "").strip()
            raw_favourable = str(
                additional_info.get("favourable_conditions") or ""
            ).strip()

            response_diseases.append(
                {
                    "id": d["id"],
                    "disease_key": d["name"],
                    "name": t_item.get("name") or d["name"],
                    "scientific_name": t_item.get("scientific_name")
                    or d.get("scientific_name"),
                    "category": t_item.get("category") or raw_category,
                    "category_key": raw_category,
                    "is_healthy": is_healthy_entry,
                    "severity": t_item.get("severity") or d.get("severity"),
                    "description": t_item.get("description") or d.get("description"),
                    "affected_part_tags": _extract_affected_part_tags(
                        raw_affected_parts, is_healthy=is_healthy_entry
                    ),
                    "affected_parts": (
                        []
                        if is_healthy_entry
                        else (t_item.get("affected_parts") or raw_affected_parts)
                    ),
                    "symptoms": t_item.get("symptoms") or raw_symptoms,
                    "spread_mechanism": (
                        ""
                        if is_healthy_entry
                        else (t_item.get("spread_mechanism") or raw_spread)
                    ),
                    "favourable_conditions": (
                        t_item.get("favourable_conditions") or raw_favourable
                    ),
                }
            )

        return jsonify(
            {
                "success": True,
                "language": lang if localized_catalog else "en",
                "flower": flower_meta["flower_name"],
                "flower_label": (
                    localized_catalog.get("flower")
                    if isinstance(localized_catalog, dict)
                    else None
                )
                or flower_meta["flower_name"],
                "scientific_name": (
                    localized_catalog.get("scientific_name")
                    if isinstance(localized_catalog, dict)
                    else None
                )
                or flower_meta["scientific_name"],
                "count": len(response_diseases),
                "diseases": response_diseases,
            }
        )

    @app.get("/api/disease/info/<path:disease_name>")
    def get_disease_info(disease_name: str):
        flower_query = request.args.get("flower")
        if flower_query and not active_catalog.get_flower_metadata(flower_query):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "UNSUPPORTED_FLOWER",
                        "message": (
                            f"'{flower_query}' is not supported. Please choose Rose or Gerbera."
                        ),
                    }
                ),
                400,
            )

        matched = active_catalog.get_disease(disease_name, flower_name=flower_query)
        if not matched:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_DISEASE_INFO",
                        "message": (
                            f"No disease profile found for '{disease_name}'."
                        ),
                    }
                ),
                404,
            )

        flower_name, disease_entry = matched
        payload = _build_disease_payload(
            flower_name=flower_name,
            disease=disease_entry,
            confidence=None,
            flower_identified_by_model=False,
            official_indian_portals=active_catalog.get_official_indian_portals(),
        )
        return jsonify(payload)

    @app.post("/api/disease/validate")
    def validate_image_upload():
        """Validate and normalize an uploaded image without invoking AI inference."""
        try:
            selected_flower, processed = _validate_upload_request(active_catalog)
        except ImageValidationError as err:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": err.code,
                        "message": err.message,
                    }
                ),
                400,
            )

        return jsonify(
            {
                "success": True,
                "flower": selected_flower,
                "model_ready": active_vision.is_configured or active_predictor.is_ready,
                "image": processed.to_metadata(),
            }
        )

    @app.post("/api/disease/predict")
    def predict_disease():
        request_start = time.perf_counter()
        flower_label = (request.form.get("flower") or "").strip() or "unspecified"
        logger.info("[+0.00s] Upload received (flower=%s)", flower_label)

        try:
            selected_flower, processed = _validate_upload_request(active_catalog)
        except ImageValidationError as err:
            logger.info(
                "[+%.2fs] Upload validation rejected (%s)",
                time.perf_counter() - request_start,
                err.code,
            )
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": err.code,
                        "message": err.message,
                    }
                ),
                400,
            )

        logger.info(
            "[+%.2fs] Image validated (%s %dx%d, %.1f KB)",
            time.perf_counter() - request_start,
            processed.original_format,
            processed.width,
            processed.height,
            processed.size_bytes / 1024.0,
        )

        plant_label = (request.form.get("plant_label") or "").strip()[:80]
        if active_vision.is_configured:
            return _handle_gemini_prediction(
                active_vision=active_vision,
                active_catalog=active_catalog,
                active_chat_db=active_chat_db,
                selected_flower=selected_flower,
                processed=processed,
                request_start=request_start,
                plant_label=plant_label,
            )

        rgb_image = processed.image

        try:
            prediction = active_predictor.predict(rgb_image, flower=selected_flower)
        except ModelNotLoadedError as exc:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MODEL_NOT_LOADED",
                        "image_validated": True,
                        "image": processed.to_metadata(),
                        "message": (
                            "Image validated successfully, but AI prediction is inactive. "
                            "Add GEMINI_API_KEY to backend/.env (or model weights in ai_models/) "
                            "and restart the backend."
                        ),
                        "details": str(exc),
                    }
                ),
                503,
            )
        except ModelInferenceError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MODEL_INFERENCE_ERROR",
                        "message": (
                            "The AI model encountered an issue while processing this image. "
                            "Please try again with a clear photograph."
                        ),
                    }
                ),
                500,
            )

        # Only enforce flower mismatch if the plugged-in model genuinely supports flower identification
        if prediction.supports_flower_identification and prediction.detected_flower:
            detected_meta = active_catalog.get_flower_metadata(prediction.detected_flower)
            if not detected_meta:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "UNSUPPORTED_FLOWER",
                            "message": (
                                f"The uploaded image appears to be '{prediction.detected_flower}', "
                                "which is not supported. FloriCare currently supports Rose and Gerbera."
                            ),
                        }
                    ),
                    422,
                )
            if detected_meta["flower_name"].lower() != selected_flower.lower():
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "FLOWER_MISMATCH",
                            "detected_flower": detected_meta["flower_name"],
                            "selected_flower": selected_flower,
                            "confidence": prediction.confidence,
                            "message": (
                                f"The uploaded photo was identified as {detected_meta['flower_name']}, "
                                f"but you are currently in the {selected_flower} module. "
                                f"Switch to {detected_meta['flower_name']} or upload a {selected_flower} image."
                            ),
                        }
                    ),
                    422,
                )

        # Confidence threshold check
        if (
            prediction.confidence is not None
            and prediction.confidence < active_predictor.confidence_threshold
        ):
            return (
                jsonify(
                    {
                        "success": False,
                        "uncertain": True,
                        "error_code": "LOW_CONFIDENCE",
                        "flower": selected_flower,
                        "confidence": prediction.confidence,
                        "confidence_threshold": active_predictor.confidence_threshold,
                        "message": (
                            "Unable to confidently identify the disease. "
                            "Please upload a clearer image."
                        ),
                    }
                ),
                200,
            )

        matched = active_catalog.get_disease(
            prediction.disease, flower_name=selected_flower
        )
        if not matched:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_DISEASE_INFO",
                        "flower": selected_flower,
                        "predicted_disease": prediction.disease,
                        "confidence": prediction.confidence,
                        "message": (
                            f"The AI model returned '{prediction.disease}', which does not have "
                            f"a matching {selected_flower} pathology profile in the database yet."
                        ),
                    }
                ),
                422,
            )

        flower_name, disease_entry = matched
        payload = _build_disease_payload(
            flower_name=flower_name,
            disease=disease_entry,
            confidence=prediction.confidence,
            flower_identified_by_model=bool(
                prediction.supports_flower_identification and prediction.detected_flower
            ),
            model_severity=prediction.severity,
            image_metadata=processed.to_metadata(),
            official_indian_portals=active_catalog.get_official_indian_portals(),
        )
        try:
            active_chat_db.save_scan_record(
                report_payload=payload,
                condition_id=str(disease_entry.get("id") or ""),
                pil_image=processed.image,
                checklist_total=_count_checklist_items(payload),
                plant_label=plant_label,
                image_hash=getattr(processed, "sha256", None) or None,
            )
        except ChatDatabaseError as exc:
            logger.warning("Failed to save local-model scan history: %s", exc)
        return jsonify(payload)

    @app.get("/api/chat/sessions")
    def list_chat_sessions():
        query = (request.args.get("q") or "").strip() or None
        flower_filter = (request.args.get("flower") or "").strip() or None
        if flower_filter:
            meta = active_catalog.get_flower_metadata(flower_filter)
            if not meta:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "UNSUPPORTED_FLOWER",
                            "message": (
                                f"'{flower_filter}' is not supported. Use Rose or Gerbera."
                            ),
                        }
                    ),
                    400,
                )
            flower_filter = meta["flower_name"]

        try:
            sessions = active_chat_db.list_sessions(
                query=query, flower=flower_filter
            )
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to load chat history right now.",
                    }
                ),
                500,
            )

        return jsonify({"success": True, "count": len(sessions), "sessions": sessions})

    @app.get("/api/chat/sessions/<session_id>")
    def get_chat_session(session_id: str):
        try:
            session = active_chat_db.get_session(session_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to load the requested chat conversation.",
                    }
                ),
                500,
            )

        if session is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SESSION_NOT_FOUND",
                        "message": "Chat session not found.",
                    }
                ),
                404,
            )

        return jsonify({"success": True, "session": session})

    @app.delete("/api/chat/sessions/<session_id>")
    def delete_chat_session(session_id: str):
        try:
            deleted = active_chat_db.delete_session(session_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to delete this chat conversation.",
                    }
                ),
                500,
            )

        if not deleted:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SESSION_NOT_FOUND",
                        "message": "Chat session not found.",
                    }
                ),
                404,
            )

        return jsonify(
            {"success": True, "deleted": True, "session_id": session_id}
        )

    @app.post("/api/chat/message")
    def send_chat_message():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON",
                        "message": "Request body must be valid JSON.",
                    }
                ),
                400,
            )

        raw_message = payload.get("message")
        if not isinstance(raw_message, str) or not raw_message.strip():
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_MESSAGE",
                        "message": "Please enter a non-empty question before sending.",
                    }
                ),
                400,
            )

        user_message = raw_message.strip()
        if len(user_message) > MAX_CHAT_MESSAGE_CHARS:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MESSAGE_TOO_LONG",
                        "message": (
                            f"Message exceeds the {MAX_CHAT_MESSAGE_CHARS}-character limit."
                        ),
                    }
                ),
                400,
            )

        session_id = payload.get("session_id")
        existing_session: dict[str, Any] | None = None

        try:
            if session_id:
                existing_session = active_chat_db.get_session(str(session_id).strip())
                if existing_session is None:
                    return (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "SESSION_NOT_FOUND",
                                "message": "Selected chat session was not found.",
                            }
                        ),
                        404,
                    )
                flower_name = existing_session["flower"]
                disease_name = existing_session["disease_name"]
                detection_context = existing_session.get("detection_context") or {}
                history_messages = existing_session.get("messages") or []
            else:
                flower_raw = str(payload.get("flower") or "").strip()
                flower_meta = (
                    active_catalog.get_flower_metadata(flower_raw)
                    if flower_raw
                    else None
                )
                if not flower_meta:
                    return (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "UNSUPPORTED_FLOWER",
                                "message": (
                                    "Please provide a valid flower ('Rose' or 'Gerbera') for the chat context."
                                ),
                            }
                        ),
                        400,
                    )
                flower_name = flower_meta["flower_name"]
                disease_name = str(payload.get("disease_name") or "").strip()
                if not disease_name:
                    return (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "MISSING_DISEASE_CONTEXT",
                                "message": "A detected disease name is required to start FloriCare AI chat.",
                            }
                        ),
                        400,
                    )
                raw_ctx = payload.get("detection_context")
                detection_context = raw_ctx if isinstance(raw_ctx, dict) else {}
                history_messages = []
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to read chat context from the database.",
                    }
                ),
                500,
            )

        language = str(payload.get("language") or "en").strip().lower()
        if language not in SUPPORTED_LANGUAGES:
            language = "en"

        latest_spray_log = None
        report_id_ctx = str((detection_context or {}).get("report_id") or "").strip()
        if report_id_ctx:
            try:
                latest_spray_log = active_chat_db.get_latest_treatment_log(report_id_ctx)
            except ChatDatabaseError:
                latest_spray_log = None

        try:
            chat_kwargs = {
                "flower": flower_name,
                "disease_name": disease_name,
                "detection_context": detection_context,
                "history_messages": history_messages,
                "user_message": user_message,
                "language": language,
            }
            if latest_spray_log is not None:
                chat_kwargs["latest_spray_log"] = latest_spray_log
            reply_text = active_chat_ai.generate_reply(**chat_kwargs)
        except (
            VisionNotConfiguredError,
            VisionRateLimitError,
            VisionUnavailableError,
            VisionTimeoutError,
            VisionInvalidRequestError,
            VisionNetworkError,
            VisionServiceError,
        ) as exc:
            return _map_vision_error(exc, chat_mode=True)

        try:
            if existing_session is None:
                created_session = active_chat_db.create_session(
                    flower=flower_name,
                    disease_name=disease_name,
                    detection_context=detection_context,
                )
                target_session_id = created_session["id"]
                session_title = created_session["title"]
            else:
                target_session_id = existing_session["id"]
                session_title = existing_session["title"]

            active_chat_db.add_message(target_session_id, "user", user_message)
            assistant_row = active_chat_db.add_message(
                target_session_id, "assistant", reply_text
            )
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Generated reply, but failed to save conversation history.",
                    }
                ),
                500,
            )

        return jsonify(
            {
                "success": True,
                "session_id": target_session_id,
                "title": session_title,
                "flower": flower_name,
                "disease_name": disease_name,
                "reply": reply_text,
                "created_at": assistant_row["created_at"],
            }
        )

    @app.get("/api/checklist/<report_id>")
    def get_checklist(report_id: str):
        clean_id = report_id.strip()
        if not clean_id or len(clean_id) > 128:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_REPORT_ID",
                        "message": "Invalid report ID.",
                    }
                ),
                400,
            )
        try:
            items = active_chat_db.get_checklist_progress(clean_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to load checklist progress.",
                    }
                ),
                500,
            )
        return jsonify({"success": True, "report_id": clean_id, "items": items})

    @app.post("/api/checklist/<report_id>")
    def update_checklist_item(report_id: str):
        clean_id = report_id.strip()
        if not clean_id or len(clean_id) > 128:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_REPORT_ID",
                        "message": "Invalid report ID.",
                    }
                ),
                400,
            )

        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON",
                        "message": "Request body must be valid JSON.",
                    }
                ),
                400,
            )

        item_key = str(payload.get("item_key") or "").strip()
        checked = payload.get("checked")
        if not item_key or len(item_key) > 128 or not isinstance(checked, bool):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_CHECKLIST_ITEM",
                        "message": "Checklist update requires a valid 'item_key' and boolean 'checked'.",
                    }
                ),
                400,
            )

        try:
            saved = active_chat_db.set_checklist_item(clean_id, item_key, checked)
            items = active_chat_db.get_checklist_progress(clean_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to save checklist progress.",
                    }
                ),
                500,
            )

        return jsonify({"success": True, **saved, "items": items})

    @app.post("/api/treatment/plan")
    def create_treatment_plan():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON",
                        "message": "Request body must be valid JSON.",
                    }
                ),
                400,
            )

        report_id = str(payload.get("report_id") or "").strip()
        flower_raw = str(payload.get("flower") or "").strip()
        disease_name = str(payload.get("disease_name") or "").strip()
        setup_type = str(payload.get("setup_type") or "polyhouse").strip()
        spread_level = str(payload.get("spread_level") or "spreading").strip()
        try:
            repeat_days = int(payload.get("repeat_interval_days") or 7)
        except (TypeError, ValueError):
            repeat_days = 7

        if not report_id or len(report_id) > 128 or not flower_raw or not disease_name:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_TREATMENT_PLAN",
                        "message": "report_id, flower, and disease_name are required.",
                    }
                ),
                400,
            )

        try:
            bundle = active_chat_db.create_or_resume_treatment_plan(
                report_id=report_id,
                flower=flower_raw,
                disease_name=disease_name,
                setup_type=setup_type,
                spread_level=spread_level,
                repeat_interval_days=repeat_days,
            )
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to save treatment plan.",
                    }
                ),
                500,
            )

        return jsonify({"success": True, **bundle})

    @app.get("/api/treatment/plan/<report_id>")
    def get_treatment_plan(report_id: str):
        clean_id = (report_id or "").strip()
        if not clean_id or len(clean_id) > 128:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_REPORT_ID",
                        "message": "Invalid report identifier.",
                    }
                ),
                400,
            )
        try:
            bundle = active_chat_db.get_treatment_plan_by_report(clean_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to load treatment plan.",
                    }
                ),
                500,
            )
        if bundle is None:
            return jsonify(
                {
                    "success": True,
                    "plan": None,
                    "logs": [],
                    "last_chemical_frac": None,
                }
            )
        return jsonify({"success": True, **bundle})

    @app.post("/api/treatment/log")
    def add_treatment_log_entry():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON",
                        "message": "Request body must be valid JSON.",
                    }
                ),
                400,
            )

        report_id = str(payload.get("report_id") or "").strip()
        action_tier = str(payload.get("action_tier") or "").strip().lower()
        item_name = str(payload.get("item_name") or "").strip()
        frac_group = payload.get("frac_group")
        performed_at = str(payload.get("performed_at") or "").strip() or None
        notes = str(payload.get("notes") or "").strip()

        if (
            not report_id
            or len(report_id) > 128
            or action_tier not in {"cultural", "biological", "chemical"}
            or not item_name
        ):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_TREATMENT_LOG",
                        "message": "report_id, valid action_tier, and item_name are required.",
                    }
                ),
                400,
            )

        try:
            result_bundle = active_chat_db.add_treatment_log(
                report_id=report_id,
                action_tier=action_tier,
                item_name=item_name,
                frac_group=str(frac_group).strip() if frac_group else None,
                performed_at=performed_at,
                notes=notes,
            )
        except ChatDatabaseError as exc:
            status = 404 if "No active treatment plan" in str(exc) else 500
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "PLAN_NOT_FOUND" if status == 404 else "DATABASE_ERROR",
                        "message": str(exc),
                    }
                ),
                status,
            )

        return jsonify({"success": True, **result_bundle})

    @app.delete("/api/treatment/log/<int:log_id>")
    def delete_treatment_log_entry(log_id: int):
        try:
            result_bundle = active_chat_db.delete_treatment_log(log_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to undo treatment log entry.",
                    }
                ),
                500,
            )
        if result_bundle is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "LOG_NOT_FOUND",
                        "message": "Treatment log entry was not found.",
                    }
                ),
                404,
            )
        return jsonify({"success": True, **result_bundle})

    @app.post("/api/disease/translate")
    def translate_disease_report():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON",
                        "message": "Request body must be valid JSON.",
                    }
                ),
                400,
            )

        report_id = str(payload.get("report_id") or "").strip()
        language = str(payload.get("language") or "").strip().lower()
        report = payload.get("report")

        if not report_id or len(report_id) > 128:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_REPORT_ID",
                        "message": "A valid 'report_id' is required for report translation.",
                    }
                ),
                400,
            )

        if language not in SUPPORTED_LANGUAGES:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "UNSUPPORTED_LANGUAGE",
                        "message": "Supported languages are English (en), Kannada (kn), Hindi (hi), and Marathi (mr).",
                    }
                ),
                400,
            )

        if (
            not isinstance(report, dict)
            or not isinstance(report.get("disease"), str)
            or not report.get("disease", "").strip()
        ):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_REPORT",
                        "message": "A valid diagnosis report object is required.",
                    }
                ),
                400,
            )

        if language == "en":
            return jsonify(
                {
                    "success": True,
                    "report_id": report_id,
                    "language": "en",
                    "cached": True,
                    "translation_notice": None,
                    "translated_report": report,
                }
            )

        def _merge_translated_report(
            src_report: dict[str, Any], translated_fields: dict[str, Any]
        ) -> dict[str, Any]:
            orig_refs = src_report.get("references") or []
            trans_refs = translated_fields.get("references")
            merged_refs = []
            if isinstance(orig_refs, list):
                for idx, orig in enumerate(orig_refs):
                    if not isinstance(orig, dict):
                        continue
                    t_ref = (
                        trans_refs[idx]
                        if isinstance(trans_refs, list)
                        and idx < len(trans_refs)
                        and isinstance(trans_refs[idx], dict)
                        else {}
                    )
                    merged_refs.append(
                        {
                            "title": t_ref.get("title") or orig.get("title", ""),
                            "source": t_ref.get("source") or orig.get("source", ""),
                            "url": orig.get("url", ""),
                        }
                    )

            orig_portals = src_report.get("official_indian_portals") or []
            trans_portals = translated_fields.get("official_indian_portals")
            merged_portals = []
            if isinstance(orig_portals, list):
                for idx, orig in enumerate(orig_portals):
                    if not isinstance(orig, dict):
                        continue
                    t_portal = (
                        trans_portals[idx]
                        if isinstance(trans_portals, list)
                        and idx < len(trans_portals)
                        and isinstance(trans_portals[idx], dict)
                        else {}
                    )
                    merged_portals.append(
                        {
                            "id": orig.get("id", ""),
                            "title": t_portal.get("title") or orig.get("title", ""),
                            "description": t_portal.get("description")
                            or orig.get("description", ""),
                            "url": orig.get("url", ""),
                        }
                    )

            merged_ai_obs = {
                **(src_report.get("ai_observations") or {}),
                **(translated_fields.get("ai_observations") or {}),
            }

            return {
                **src_report,
                **translated_fields,
                "report_id": report_id,
                "flower": src_report.get("flower"),
                "flower_label": translated_fields.get("flower")
                or src_report.get("flower"),
                "scientific_name": translated_fields.get("scientific_name")
                or src_report.get("scientific_name"),
                "confidence": src_report.get("confidence"),
                "ai_observations": merged_ai_obs or src_report.get("ai_observations"),
                "references": merged_refs,
                "official_indian_portals": merged_portals,
                "severity": src_report.get("severity"),
                "severity_source": src_report.get("severity_source"),
                "analyzed_at": src_report.get("analyzed_at"),
                "image_metadata": src_report.get("image_metadata"),
            }

        try:
            cached = active_chat_db.get_cached_translation(report_id, language)
        except ChatDatabaseError:
            cached = None

        if cached is not None:
            merged_cached = _merge_translated_report(
                report, cached["translated_report"]
            )
            return jsonify(
                {
                    "success": True,
                    "report_id": report_id,
                    "language": language,
                    "cached": True,
                    "translation_notice": TRANSLATION_NOTICE,
                    "translated_report": merged_cached,
                }
            )

        try:
            translated_fields = active_translator.translate_report(report, language)
        except (
            VisionNotConfiguredError,
            VisionRateLimitError,
            VisionUnavailableError,
            VisionTimeoutError,
            VisionInvalidRequestError,
            VisionNetworkError,
            VisionServiceError,
        ) as exc:
            return _map_vision_error(exc, chat_mode=True)

        merged_report = _merge_translated_report(report, translated_fields)

        remaining_leaks = active_translator.find_script_leaks(translated_fields)
        if not remaining_leaks:
            try:
                active_chat_db.save_cached_translation(
                    report_id, language, translated_fields
                )
            except ChatDatabaseError:
                logger.warning("Failed to cache translation for report_id=%s", report_id)
        else:
            logger.warning(
                "Skipping SQLite translation cache for report_id=%s (lang=%s) due to residual script leaks: %s",
                report_id,
                language,
                list(remaining_leaks.keys()),
            )

        return jsonify(
            {
                "success": True,
                "report_id": report_id,
                "language": language,
                "cached": False,
                "translation_notice": TRANSLATION_NOTICE,
                "translated_report": merged_report,
            }
        )

    # --- Brick 4: Scan History, Follow-up Compare & Open-Meteo Weather Proxy ---

    def _all_known_slugs() -> set[str]:
        slugs: set[str] = {"healthy", "inconclusive_or_other"}
        for fname in active_catalog.supported_flowers():
            allowed, _ = active_catalog.build_condition_lookup(fname)
            slugs.update(allowed)
        return slugs

    def _validate_scan_filters(source: Any):
        flower_param = (source.get("flower") or "all").strip().lower()
        if flower_param not in {"all", "rose", "gerbera"}:
            return None, (
                jsonify(
                    {
                        "success": False,
                        "error_code": "UNSUPPORTED_FLOWER",
                        "message": "Flower filter must be 'all', 'rose', or 'gerbera'.",
                    }
                ),
                400,
            )

        result_type = (source.get("result_type") or "all").strip().lower()
        if result_type not in {"all", "healthy", "diseased", "inconclusive"}:
            return None, (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_FILTER",
                        "message": "result_type must be 'all', 'healthy', 'diseased', or 'inconclusive'.",
                    }
                ),
                400,
            )

        severity = (source.get("severity") or "all").strip().lower()
        if severity not in {"all", "high", "moderate", "low"}:
            return None, (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_FILTER",
                        "message": "severity must be 'all', 'high', 'moderate', or 'low'.",
                    }
                ),
                400,
            )

        q_text = str(source.get("q") or "").strip()[:100]
        date_from = str(source.get("date_from") or "").strip()
        date_to = str(source.get("date_to") or "").strip()
        for label_name, date_val in (("date_from", date_from), ("date_to", date_to)):
            if date_val:
                if not re.match(r"^\d{4}-\d{2}-\d{2}$", date_val):
                    return None, (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "INVALID_DATE",
                                "message": f"{label_name} must be in YYYY-MM-DD format.",
                            }
                        ),
                        400,
                    )
                try:
                    datetime.strptime(date_val, "%Y-%m-%d")
                except ValueError:
                    return None, (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "INVALID_DATE",
                                "message": f"{label_name} is not a valid calendar date.",
                            }
                        ),
                        400,
                    )

        return (
            {
                "flower": flower_param,
                "result_type": result_type,
                "severity": severity,
                "q": q_text,
                "date_from": date_from,
                "date_to": date_to,
            },
            None,
        )

    @app.get("/api/scans")
    def list_scan_history():
        parsed_filters, filter_err = _validate_scan_filters(request.args)
        if filter_err is not None:
            return filter_err

        sort_param = (request.args.get("sort") or "newest").strip().lower()
        if sort_param not in {"newest", "oldest", "severity"}:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_FILTER",
                        "message": "sort must be 'newest', 'oldest', or 'severity'.",
                    }
                ),
                400,
            )

        try:
            limit_val = int(request.args.get("limit") or 50)
        except (TypeError, ValueError):
            limit_val = 50
        try:
            offset_val = max(0, int(request.args.get("offset") or 0))
        except (TypeError, ValueError):
            offset_val = 0

        try:
            result = active_chat_db.query_scans(
                **parsed_filters,
                sort=sort_param,
                limit=limit_val,
                offset=offset_val,
            )
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to load scan history.",
                    }
                ),
                500,
            )
        return jsonify(
            {
                "success": True,
                "scans": result["scans"],
                "filtered_count": result["filtered_count"],
                "stats": result["stats"],
            }
        )

    @app.get("/api/scans/compare")
    def compare_saved_scans():
        from_id = (request.args.get("from") or "").strip()
        to_id = (request.args.get("to") or "").strip()
        if not from_id or not to_id:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_COMPARE_PARAMS",
                        "message": "Both 'from' and 'to' scan report IDs are required.",
                    }
                ),
                400,
            )
        if from_id == to_id:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SAME_SCAN_COMPARE",
                        "message": "Select two different scans to compare.",
                    }
                ),
                400,
            )
        try:
            comparison = active_chat_db.compare_scans(from_id, to_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to compare selected scans.",
                    }
                ),
                500,
            )
        if comparison is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SCAN_NOT_FOUND",
                        "message": "One or both selected scans were not found.",
                    }
                ),
                404,
            )
        return jsonify({"success": True, "comparison": comparison})

    @app.get("/api/scans/<report_id>")
    def get_saved_scan(report_id: str):
        clean_id = report_id.strip()
        try:
            scan = active_chat_db.get_scan(clean_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to load saved scan report.",
                    }
                ),
                500,
            )
        if scan is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SCAN_NOT_FOUND",
                        "message": "Saved scan report was not found.",
                    }
                ),
                404,
            )

        known_slugs = _all_known_slugs()
        if scan.get("report"):
            scan["report"] = _sanitize_saved_report_snapshot(scan["report"], known_slugs)
        return jsonify({"success": True, "scan": scan})

    @app.get("/api/scans/<report_id>/thumbnail")
    def get_saved_scan_thumbnail(report_id: str):
        clean_id = report_id.strip()
        try:
            thumb_path = active_chat_db.get_scan_thumbnail_path(clean_id)
        except ChatDatabaseError:
            return jsonify({"success": False, "error_code": "DATABASE_ERROR"}), 500
        if thumb_path is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "THUMBNAIL_NOT_FOUND",
                        "message": "Scan thumbnail not found.",
                    }
                ),
                404,
            )
        resp = send_file(thumb_path, mimetype="image/jpeg")
        resp.headers["Cache-Control"] = "public, max-age=86400"
        return resp

    @app.patch("/api/scans/<report_id>")
    def update_saved_scan(report_id: str):
        clean_id = report_id.strip()
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON",
                        "message": "Request body must be valid JSON.",
                    }
                ),
                400,
            )

        kwargs: dict[str, Any] = {}
        if "plant_label" in payload:
            raw_label = payload.get("plant_label")
            if raw_label is not None and not isinstance(raw_label, str):
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "INVALID_REQUEST",
                            "message": "plant_label must be a string.",
                        }
                    ),
                    400,
                )
            kwargs["plant_label"] = raw_label or ""

        if "is_pinned" in payload:
            raw_pinned = payload.get("is_pinned")
            if isinstance(raw_pinned, bool):
                kwargs["is_pinned"] = raw_pinned
            elif isinstance(raw_pinned, int) and raw_pinned in (0, 1):
                kwargs["is_pinned"] = bool(raw_pinned)
            else:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "INVALID_REQUEST",
                            "message": "is_pinned must be a boolean.",
                        }
                    ),
                    400,
                )

        if not kwargs:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_REQUEST",
                        "message": "Provide plant_label and/or is_pinned to update.",
                    }
                ),
                400,
            )

        try:
            updated = active_chat_db.update_scan_metadata(clean_id, **kwargs)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to update saved scan metadata.",
                    }
                ),
                500,
            )
        if updated is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SCAN_NOT_FOUND",
                        "message": "Saved scan was not found.",
                    }
                ),
                404,
            )
        return jsonify({"success": True, "scan": updated})

    @app.post("/api/scans/bulk-delete")
    def bulk_delete_saved_scans():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON",
                        "message": "Request body must be valid JSON.",
                    }
                ),
                400,
            )

        explicit_mode = str(payload.get("mode") or "").strip().lower()
        inferred_modes = [
            key
            for key in ("ids", "missing_photo", "older_than_days", "filtered", "all")
            if key in payload and payload.get(key) not in (None, False)
        ]
        if not explicit_mode:
            if len(inferred_modes) == 1:
                explicit_mode = inferred_modes[0]
            else:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "INVALID_BULK_DELETE_MODE",
                            "message": "Specify exactly one bulk-delete mode.",
                        }
                    ),
                    400,
                )

        if explicit_mode not in {"ids", "missing_photo", "older_than_days", "filtered", "all"}:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_BULK_DELETE_MODE",
                        "message": "Bulk-delete mode must be ids, missing_photo, older_than_days, filtered, or all.",
                    }
                ),
                400,
            )

        ids_arg: list[str] | None = None
        days_arg: int | None = None
        filters_arg: dict[str, str] | None = None

        if explicit_mode == "ids":
            raw_ids = payload.get("ids")
            if not isinstance(raw_ids, list) or not raw_ids:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "INVALID_REQUEST",
                            "message": "Provide a non-empty list of scan IDs to delete.",
                        }
                    ),
                    400,
                )
            ids_arg = [str(item).strip() for item in raw_ids if isinstance(item, str) and item.strip()]
            if not ids_arg:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "INVALID_REQUEST",
                            "message": "Provide at least one valid scan ID.",
                        }
                    ),
                    400,
                )
        elif explicit_mode == "older_than_days":
            raw_days = payload.get("days")
            if raw_days is None and "older_than_days" in payload and not isinstance(payload.get("older_than_days"), bool):
                raw_days = payload.get("older_than_days")
            if isinstance(raw_days, bool) or raw_days is None:
                days_val = -1
            else:
                try:
                    days_val = int(raw_days)
                except (TypeError, ValueError):
                    days_val = -1
            if days_val < 1:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "INVALID_REQUEST",
                            "message": "older_than_days requires a positive integer >= 1.",
                        }
                    ),
                    400,
                )
            days_arg = days_val
        elif explicit_mode == "filtered":
            raw_filter_source = (
                payload.get("filters")
                if isinstance(payload.get("filters"), dict)
                else payload
            )
            filters_arg, filter_err = _validate_scan_filters(raw_filter_source)
            if filter_err is not None:
                return filter_err
        elif explicit_mode == "all":
            if payload.get("confirm") is not True:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "CONFIRMATION_REQUIRED",
                            "message": "Clearing all scan history requires confirm: true.",
                        }
                    ),
                    400,
                )

        try:
            outcome = active_chat_db.bulk_delete_scans(
                mode=explicit_mode,
                ids=ids_arg,
                older_than_days=days_arg,
                filters=filters_arg,
            )
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to complete bulk delete.",
                    }
                ),
                500,
            )

        return jsonify(
            {
                "success": True,
                "deleted_count": outcome["deleted_count"],
                "deleted_ids": outcome["deleted_ids"],
            }
        )

    @app.delete("/api/scans/<report_id>")
    def delete_saved_scan(report_id: str):
        clean_id = report_id.strip()
        try:
            deleted = active_chat_db.delete_scan(clean_id)
        except ChatDatabaseError:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DATABASE_ERROR",
                        "message": "Unable to delete saved scan.",
                    }
                ),
                500,
            )
        if not deleted:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SCAN_NOT_FOUND",
                        "message": "Saved scan was not found.",
                    }
                ),
                404,
            )
        return jsonify({"success": True, "deleted": True, "report_id": clean_id})

    @app.get("/api/weather/geocode")
    def geocode_weather_city():
        query = (request.args.get("q") or "").strip()
        try:
            result = active_weather.geocode_city(query)
        except ValueError as exc:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_CITY_QUERY",
                        "message": str(exc),
                    }
                ),
                400,
            )
        except WeatherServiceError as exc:
            return (
                jsonify(
                    {
                        "success": False,
                        "unavailable": True,
                        "error_code": "WEATHER_UNAVAILABLE",
                        "message": str(exc),
                    }
                ),
                503,
            )
        return jsonify(result)

    @app.get("/api/weather/spray-window")
    def get_weather_spray_window():
        raw_lat = (request.args.get("lat") or "").strip()
        raw_lon = (request.args.get("lon") or "").strip()
        try:
            lat = float(raw_lat)
            lon = float(raw_lon)
            forecast = active_weather.get_spray_window(lat, lon)
        except (TypeError, ValueError):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_COORDINATES",
                        "message": "Valid 'lat' and 'lon' query parameters are required.",
                    }
                ),
                400,
            )
        except WeatherServiceError as exc:
            return (
                jsonify(
                    {
                        "success": False,
                        "unavailable": True,
                        "error_code": "WEATHER_UNAVAILABLE",
                        "message": str(exc),
                    }
                ),
                503,
            )
        return jsonify(forecast)

    return app


app = create_app()


if __name__ == "__main__":
    host = os.getenv("FLORICARE_HOST", "127.0.0.1")
    port = int(os.getenv("FLORICARE_PORT", "5000"))
    debug = os.getenv("FLASK_ENV", "development") == "development"
    app.run(host=host, port=port, debug=debug)
