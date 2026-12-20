"""Non-destructive unit tests for checklist persistence, report translation, chat language sync, and references."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import httpx
from google.genai._gaos.lib import compat_errors as gaos_errors

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_models.predictor import ModelNotLoadedError, PlantDiseasePredictor
from backend.app import _build_disease_payload, create_app
from backend.services.ai_vision import (
    GeminiVisionService,
    VisionRateLimitError,
    VisionTimeoutError,
)
from backend.services.chat_ai import FloriCareChatService
from backend.services.chat_db import ChatDatabase
from backend.services.report_translator import ReportTranslatorService


class _StubPredictor(PlantDiseasePredictor):
    def load(self) -> None:
        self._loaded = False

    def predict(self, pil_image, flower=None):
        raise ModelNotLoadedError("Unloaded")


class _StubVision(GeminiVisionService):
    def __init__(self):
        super().__init__(api_key="", model_name="gemini-3.5-flash-lite")

    @property
    def is_configured(self) -> bool:
        return False


class _StubTranslator(ReportTranslatorService):
    def __init__(self, raise_err: Exception | None = None):
        super().__init__(api_key="stub-key", model_name="gemini-3.5-flash-lite")
        self._raise_err = raise_err
        self.calls: list[tuple[str, str]] = []

    def translate_report(self, report, target_language):
        self.calls.append((report.get("disease", ""), target_language))
        if self._raise_err:
            raise self._raise_err
        if target_language == "kn":
            return {
                "flower": "ಗುಲಾಬಿ",
                "scientific_name": "ಬೊಟ್ರೈಟಿಸ್ ಸಿನಿರಿಯಾ",
                "disease": "ಬೂದು ರೋಗ",
                "category": "ಶಿಲೀಂಧ್ರ",
                "detection_status": "ರೋಗ ಪತ್ತೆಯಾಗಿದೆ",
                "severity_label": "ಮಧ್ಯಮ",
                "severity_explanation": "ದಳಗಳ ಮೇಲೆ ಬೂದು ಬಣ್ಣದ ಸೋಂಕು.",
                "preliminary_disclaimer": "ಪ್ರಾಥಮಿಕ ಎಐ ದೃಶ್ಯ ಮೌಲ್ಯಮಾಪನ.",
                "description": "ಅನುವಾದಿತ ವಿವರಣೆ",
                "treatment_details": {"immediate_actions": ["ಸೋಂಕಿತ ಮೊಗ್ಗುಗಳನ್ನು ತೆಗೆದುಹಾಕಿ."]},
                "prevention_details": {"watering_practices": "ಬೇರಿನ ಭಾಗಕ್ಕೆ ನೀರು ಹಾಕಿ."},
                "references": [{"title": "ಯುಸಿ ಐಪಿಎಂ ಗುಲಾಬಿ ಮಾರ್ಗದರ್ಶಿ", "source": "ಯುಸಿ ಕೃಷಿ ವಿಭಾಗ"}],
            }
        return {
            "disease": "अनूदित रोग",
            "description": "अनूदित विवरण",
            "treatment_details": {"immediate_actions": ["संक्रमित भाग हटाएं।"]},
            "prevention_details": {"watering_practices": "जड़ के पास पानी दें।"},
        }


class _LangRecordingChatService(FloriCareChatService):
    def __init__(self):
        super().__init__(api_key="stub-key", model_name="gemini-3.5-flash-lite")
        self.languages: list[str] = []

    def generate_reply(
        self,
        flower: str,
        disease_name: str,
        detection_context,
        history_messages,
        user_message: str,
        language: str = "en",
    ) -> str:
        self.languages.append(language)
        return "- कृपया संक्रमित कलियों को हटा दें।"


class UpgradesApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self._tmpdir.name) / "test_upgrades.db"
        self.chat_db = ChatDatabase(db_path=self.db_path)

    def tearDown(self) -> None:
        self._tmpdir.cleanup()

    def test_checklist_save_and_fetch_persistence(self):
        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
        )
        client = app.test_client()
        report_id = "rep-1234-uuid"

        initial = client.get(f"/api/checklist/{report_id}")
        self.assertEqual(initial.status_code, 200)
        self.assertEqual(initial.get_json()["items"], {})

        bad = client.post(
            f"/api/checklist/{report_id}",
            json={"item_key": "treat.immediate_actions.0", "checked": "yes"},
        )
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(bad.get_json()["error_code"], "INVALID_CHECKLIST_ITEM")

        tick1 = client.post(
            f"/api/checklist/{report_id}",
            json={"item_key": "treat.immediate_actions.0", "checked": True},
        )
        self.assertEqual(tick1.status_code, 200)
        self.assertTrue(tick1.get_json()["items"]["treat.immediate_actions.0"])

        tick2 = client.post(
            f"/api/checklist/{report_id}",
            json={"item_key": "prev.watering_practices", "checked": True},
        )
        self.assertEqual(len(tick2.get_json()["items"]), 2)

        untick1 = client.post(
            f"/api/checklist/{report_id}",
            json={"item_key": "treat.immediate_actions.0", "checked": False},
        )
        self.assertFalse(untick1.get_json()["items"]["treat.immediate_actions.0"])

        # Re-open SQLite file directly to confirm persistence across restarts
        reloaded = ChatDatabase(db_path=self.db_path).get_checklist_progress(report_id)
        self.assertEqual(
            reloaded,
            {"treat.immediate_actions.0": False, "prev.watering_practices": True},
        )

    def test_translation_cache_hit_and_miss(self):
        translator = _StubTranslator()
        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            translator_service=translator,
        )
        client = app.test_client()

        sample_report = {
            "report_id": "rep-translate-1",
            "flower": "Rose",
            "disease": "Botrytis Blight",
            "scientific_name": "Botrytis cinerea",
            "confidence": None,
            "severity": "Moderate",
            "severity_source": "gemini_vision_preliminary",
            "description": "Gray mold on rose petals.",
            "treatment_details": {"immediate_actions": ["Snip moldy buds."]},
            "prevention_details": {"watering_practices": "Water at root zone."},
            "references": [{"title": "UC IPM Roses", "source": "UC IPM", "url": "https://ipm.ucanr.edu"}],
        }

        # Miss -> calls translator once and stores in SQLite
        res1 = client.post(
            "/api/disease/translate",
            json={"report_id": "rep-translate-1", "language": "kn", "report": sample_report},
        )
        self.assertEqual(res1.status_code, 200)
        d1 = res1.get_json()
        self.assertFalse(d1["cached"])
        self.assertEqual(len(translator.calls), 1)
        self.assertEqual(d1["translated_report"]["scientific_name"], "ಬೊಟ್ರೈಟಿಸ್ ಸಿನಿರಿಯಾ")
        self.assertEqual(
            d1["translated_report"]["references"][0]["url"],
            sample_report["references"][0]["url"],
        )
        self.assertEqual(
            d1["translated_report"]["references"][0]["title"],
            "ಯುಸಿ ಐಪಿಎಂ ಗುಲಾಬಿ ಮಾರ್ಗದರ್ಶಿ",
        )
        self.assertIn("AI-translated from the verified English profile", d1["translation_notice"])

        # Hit -> serves directly from SQLite without calling translator again
        res2 = client.post(
            "/api/disease/translate",
            json={"report_id": "rep-translate-1", "language": "kn", "report": sample_report},
        )
        self.assertEqual(res2.status_code, 200)
        d2 = res2.get_json()
        self.assertTrue(d2["cached"])
        self.assertEqual(len(translator.calls), 1)

        bad_lang = client.post(
            "/api/disease/translate",
            json={"report_id": "rep-translate-1", "language": "fr", "report": sample_report},
        )
        self.assertEqual(bad_lang.status_code, 400)
        self.assertEqual(bad_lang.get_json()["error_code"], "UNSUPPORTED_LANGUAGE")

    def test_translation_429_and_timeout_fallbacks_and_service_config(self):
        rate_app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            translator_service=_StubTranslator(raise_err=VisionRateLimitError("Rate limit hit")),
        )
        res_429 = rate_app.test_client().post(
            "/api/disease/translate",
            json={"report_id": "rep-429", "language": "hi", "report": {"disease": "Black Spot"}},
        )
        self.assertEqual(res_429.status_code, 429)
        self.assertEqual(res_429.get_json()["error_category"], "rate_limited")

        timeout_app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            translator_service=_StubTranslator(raise_err=VisionTimeoutError("Timed out")),
        )
        res_504 = timeout_app.test_client().post(
            "/api/disease/translate",
            json={"report_id": "rep-504", "language": "mr", "report": {"disease": "Black Spot"}},
        )
        self.assertEqual(res_504.status_code, 504)
        self.assertEqual(res_504.get_json()["error_category"], "timeout")

        # Test real ReportTranslatorService against mocked genai.Client
        svc = ReportTranslatorService(api_key="stub-key")
        fake_client = mock.MagicMock()
        retry_cfg = SimpleNamespace(strategy="attempt-count-backoff", max_retries=1, retry_connection_errors=True)
        fake_client.interactions.sdk_configuration = SimpleNamespace(retry_config=retry_cfg)
        fake_client.interactions.create.return_value = SimpleNamespace(
            output_text=json.dumps({
                "disease": "काला धब्बा",
                "description": "पत्तियों पर काले धब्बे।",
                "treatment_details": {"immediate_actions": ["संक्रमित पत्तियां हटाएं।"]},
                "prevention_details": {"watering_practices": 123},
                "unexpected_key": "should-be-stripped",
            })
        )

        with mock.patch("backend.services.report_translator.genai.Client", return_value=fake_client):
            translated = svc.translate_report(
                {
                    "disease": "Black Spot",
                    "description": "Black spots on leaves.",
                    "treatment_details": {"immediate_actions": ["Remove infected leaves."]},
                    "prevention_details": {"watering_practices": "Water at base."},
                },
                "hi",
            )

        self.assertEqual(translated["disease"], "काला धब्बा")
        self.assertEqual(
            translated["treatment_details"]["immediate_actions"],
            ["संक्रमित पत्तियां हटाएं।"],
        )
        # Mismatched type falls back safely to verified English text; unknown keys stripped
        self.assertEqual(
            translated["prevention_details"]["watering_practices"],
            "Water at base.",
        )
        self.assertNotIn("unexpected_key", translated)
        self.assertEqual(retry_cfg.strategy, "none")
        self.assertEqual(retry_cfg.max_retries, 0)
        kwargs = fake_client.interactions.create.call_args_list[0].kwargs
        self.assertFalse(kwargs["store"])
        self.assertEqual(
            kwargs["response_format"],
            {"type": "text", "mime_type": "application/json"},
        )
        self.assertNotIn("response_mime_type", kwargs)
        for deprecated_key in ("temperature", "top_p", "top_k", "frequency_penalty", "presence_penalty"):
            self.assertNotIn(deprecated_key, kwargs)
        self.assertEqual(kwargs["generation_config"], {"thinking_level": "minimal"})
        self.assertEqual(kwargs["timeout"], 25.0)

        fake_req = httpx.Request("POST", "https://generativelanguage.googleapis.com/v1beta/interactions")
        fake_client.interactions.create.side_effect = gaos_errors.APITimeoutError(request=fake_req)
        with self.assertRaises(VisionTimeoutError):
            svc.translate_report({"disease": "Black Spot"}, "hi")

        fake_400_resp = httpx.Response(status_code=400, request=fake_req)
        fake_client.interactions.create.side_effect = gaos_errors.BadRequestError(
            "Error code: 400 - {'error': {'message': 'Invalid schema'}}",
            response=fake_400_resp,
            body={"error": {"message": "Invalid schema"}},
        )
        from backend.services.ai_vision import VisionInvalidRequestError
        with self.assertRaises(VisionInvalidRequestError):
            svc.translate_report({"disease": "Black Spot"}, "hi")

    def test_chat_language_sync_and_missing_references_handling(self):
        chat_svc = _LangRecordingChatService()
        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            chat_service=chat_svc,
        )
        res = app.test_client().post(
            "/api/chat/message",
            json={
                "flower": "Rose",
                "disease_name": "Botrytis Blight",
                "language": "hi",
                "message": "तुरंत क्या करना चाहिए?",
            },
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(chat_svc.languages, ["hi"])

        instr_hi = FloriCareChatService(api_key="stub-key")._build_system_instruction(
            "Rose", "Botrytis Blight", {}, language="hi"
        )
        self.assertIn("Hindi (हिन्दी)", instr_hi)

        # Missing references field stays empty rather than fabricating citations
        payload = _build_disease_payload(
            flower_name="Rose",
            disease={"name": "Custom Spot", "description": "Sample"},
        )
        self.assertEqual(payload["references"], [])
        self.assertTrue(bool(payload["report_id"]))


if __name__ == "__main__":
    unittest.main()
