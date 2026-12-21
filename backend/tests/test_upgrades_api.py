"""Non-destructive unit tests for checklist persistence, report translation, chat language sync, and references."""

from __future__ import annotations

import json
import re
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

    def test_treatments_catalog_safety_and_portals_in_json_and_api(self):
        from backend.services.disease_catalog import DiseaseCatalog

        catalog = DiseaseCatalog()
        portals = catalog.get_official_indian_portals()
        self.assertEqual(len(portals), 4)
        self.assertEqual(
            [p["url"] for p in portals],
            [
                "https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides",
                "https://ppqs.gov.in/divisions/cib-rc/registered-products",
                "https://icardfr.in/",
                "https://iihr.res.in/",
            ],
        )

        dosage_re = re.compile(
            r"\b\d+(?:\.\d+)?\s*(?:ml|g|kg|l)\s*/\s*(?:l|litre|liter|ha|acre)\b",
            re.IGNORECASE,
        )

        for flower in ("rose", "gerbera"):
            entries = catalog.list_diseases(flower)
            self.assertIsNotNone(entries)
            for entry in entries:
                is_healthy = (entry.get("category") or "").lower() == "healthy"
                if is_healthy:
                    tc = entry.get("treatments_catalog")
                    self.assertTrue(tc is None or tc == {})
                    payload = _build_disease_payload(
                        flower_name=flower.title(),
                        disease=entry,
                        official_indian_portals=portals,
                    )
                    self.assertIsNone(payload["treatments_catalog"])
                    self.assertEqual(payload["official_indian_portals"], [])
                else:
                    tc = entry.get("treatments_catalog")
                    self.assertIsInstance(tc, dict, f"Missing treatments_catalog on {entry['id']}")
                    self.assertTrue(tc.get("home_cultural"), f"Missing home_cultural items on {entry['id']}")
                    self.assertGreaterEqual(len(tc["home_cultural"]), 4)
                    self.assertTrue(tc.get("cultural"), f"Missing cultural items on {entry['id']}")
                    farm_jargon_re = re.compile(
                        r"\b(?:polyhouse|greenhouse|drip|raised bed|fertigation|bench|benches)\b",
                        re.IGNORECASE,
                    )
                    self.assertEqual(
                        farm_jargon_re.findall(" ".join(tc["home_cultural"])),
                        [],
                        f"Farm/polyhouse jargon found in home_cultural on {entry['id']}",
                    )
                    self.assertIsInstance(tc.get("biological"), list)
                    self.assertIsInstance(tc.get("chemical"), list)
                    self.assertEqual(
                        dosage_re.findall(json.dumps(tc, ensure_ascii=False)),
                        [],
                        f"Numeric dosage found inside {entry['id']}",
                    )
                    for bio in tc["biological"]:
                        for key in ("name", "type", "label_status", "notes", "verification_source"):
                            self.assertIn(key, bio)
                    for chem in tc["chemical"]:
                        for key in (
                            "active_ingredient",
                            "formulation",
                            "mode_of_action",
                            "cibrc_label_status",
                            "rotation_group",
                            "ppe_required",
                            "spray_conditions",
                            "dosage_note",
                            "verification_source",
                        ):
                            self.assertIn(key, chem)
                        self.assertEqual(
                            chem["dosage_note"],
                            "Follow registered product label and confirm with local KVK or horticulture officer",
                        )

        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
        )
        client = app.test_client()
        rose_bs = client.get("/api/disease/info/Black%20Spot?flower=Rose").get_json()
        self.assertEqual(len(rose_bs["official_indian_portals"]), 4)
        self.assertIsInstance(rose_bs["treatments_catalog"], dict)
        self.assertEqual(len(rose_bs["treatments_catalog"]["biological"]), 3)
        self.assertEqual(len(rose_bs["treatments_catalog"]["chemical"]), 3)

        healthy_gerbera = client.get("/api/disease/info/Healthy?flower=Gerbera").get_json()
        self.assertTrue(healthy_gerbera["is_healthy"])
        self.assertIsNone(healthy_gerbera["treatments_catalog"])
        self.assertEqual(healthy_gerbera["official_indian_portals"], [])

    def test_translator_preserves_portals_and_handles_treatments_catalog(self):
        from backend.services.chat_db import TRANSLATION_CACHE_VERSION

        self.assertEqual(TRANSLATION_CACHE_VERSION, "v8_clean_observed_note")
        svc = ReportTranslatorService(api_key="stub-key")
        sample_report = {
            "report_id": "rep-cat-1",
            "flower": "Rose",
            "disease": "Black Spot",
            "description": "Black leaf spots.",
            "treatments_catalog": {
                "home_cultural": ["Pick off spotted pot leaves and water only the soil."],
                "cultural": ["Remove infected leaves."],
                "biological": [
                    {
                        "name": "Bacillus subtilis",
                        "type": "Bio-fungicide",
                        "label_status": "Verify crop-specific label claim on ppqs.gov.in or product pack",
                        "notes": "Preventive foliar bio-fungicide.",
                        "verification_source": "UC IPM",
                    }
                ],
                "chemical": [
                    {
                        "active_ingredient": "Sulfur",
                        "formulation": "Not specified in source — confirm on product label",
                        "mode_of_action": "Protectant fungicide",
                        "cibrc_label_status": "Verify crop-specific label claim on ppqs.gov.in or product pack",
                        "rotation_group": "Not specified in source — confirm on product label",
                        "ppe_required": "Follow product label PPE",
                        "spray_conditions": "Avoid >32°C",
                        "dosage_note": "Follow registered product label and confirm with local KVK or horticulture officer",
                        "verification_source": "UC IPM",
                    }
                ],
            },
            "official_indian_portals": [
                {
                    "id": "cibrc-major-uses",
                    "title": "CIB&RC Major Uses of Pesticides",
                    "description": "Approved crop-wise lists.",
                    "url": "https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides",
                }
            ],
        }

        subset = svc.extract_translatable_subset(sample_report)
        self.assertIn("treatments_catalog", subset)
        self.assertIn("official_indian_portals", subset)
        self.assertNotIn("url", subset["official_indian_portals"][0])

        fake_client = mock.MagicMock()
        fake_client.interactions.sdk_configuration = SimpleNamespace(
            retry_config=SimpleNamespace(strategy="default", max_retries=1, retry_connection_errors=True)
        )
        fake_client.interactions.create.return_value = SimpleNamespace(
            output_text=json.dumps({
                "flower": "गुलाब",
                "disease": "काला धब्बा",
                "description": "पत्तियों पर काले धब्बे।",
                "treatments_catalog": {
                    "home_cultural": ["गमले की दाग वाली पत्तियां तोड़ें और केवल मिट्टी में पानी दें।"],
                    "cultural": ["संक्रमित पत्तियां हटाएं।"],
                    "biological": [
                        {
                            "name": "बैसिलस सब्टिलिस",
                            "type": "जैव फफूंदनाशी",
                            "label_status": "आधिकारिक पोर्टल या पैक पर लेबल जांचें",
                            "notes": "निवारक पर्ण जैव फफूंदनाशी।",
                            "verification_source": "कृषि विश्वविद्यालय विस्तार सेवा",
                        }
                    ],
                    "chemical": [
                        {
                            "active_ingredient": "सल्फर",
                            "formulation": "स्रोत में निर्दिष्ट नहीं — उत्पाद लेबल देखें",
                            "mode_of_action": "सुरक्षात्मक फफूंदनाशी",
                            "cibrc_label_status": "आधिकारिक पोर्टल या पैक पर लेबल जांचें",
                            "rotation_group": "स्रोत में निर्दिष्ट नहीं — उत्पाद लेबल देखें",
                            "ppe_required": "उत्पाद लेबल के अनुसार सुरक्षा गियर पहनें",
                            "spray_conditions": "32°C से अधिक तापमान से बचें",
                            "dosage_note": "पंजीकृत उत्पाद लेबल का पालन करें और स्थानीय कृषि केंद्र से पुष्टि करें",
                            "verification_source": "कृषि विश्वविद्यालय विस्तार सेवा",
                        }
                    ],
                },
                "official_indian_portals": [
                    {
                        "title": "केंद्रीय कीटनाशक बोर्ड प्रमुख उपयोग",
                        "description": "स्वीकृत फसल-वार सूची।",
                    }
                ],
            }, ensure_ascii=False)
        )

        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            translator_service=svc,
        )
        with mock.patch("backend.services.report_translator.genai.Client", return_value=fake_client):
            res = app.test_client().post(
                "/api/disease/translate",
                json={"report_id": "rep-cat-1", "language": "hi", "report": sample_report},
            )
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertFalse(body["cached"])
        tr = body["translated_report"]
        self.assertEqual(
            tr["official_indian_portals"][0]["url"],
            "https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides",
        )
        self.assertEqual(
            tr["official_indian_portals"][0]["title"],
            "केंद्रीय कीटनाशक बोर्ड प्रमुख उपयोग",
        )
        self.assertEqual(
            tr["treatments_catalog"]["chemical"][0]["active_ingredient"],
            "सल्फर",
        )
        # Clean payload with zero leaks is cached in SQLite
        self.assertIsNotNone(self.chat_db.get_cached_translation("rep-cat-1", "hi"))

        # Verify chatbot system instruction embeds treatments_catalog and safety guidance
        chat_instr = FloriCareChatService(api_key="stub-key")._build_system_instruction(
            "Rose", "Black Spot", {}, language="en"
        )
        self.assertIn("treatments_catalog", chat_instr)
        self.assertIn("1800-180-1551", chat_instr)

    def test_treatment_plan_log_undo_and_last_chemical_frac(self):
        from backend.services.disease_catalog import DiseaseCatalog

        # 1. Verify FRAC group assignments in diseases.json match verified active ingredients
        catalog = DiseaseCatalog()
        for flower in ("rose", "gerbera"):
            for entry in catalog.list_diseases(flower):
                tc = entry.get("treatments_catalog") or {}
                for bio in tc.get("biological", []):
                    self.assertIn("frac_group", bio)
                for chem in tc.get("chemical", []):
                    self.assertIn("frac_group", chem)
                    name_low = (chem.get("active_ingredient") or "").lower()
                    if "copper" in name_low:
                        self.assertEqual(chem["frac_group"], "M1")
                    elif "sulfur" in name_low:
                        self.assertEqual(chem["frac_group"], "M2")
                    elif "mancozeb" in name_low:
                        self.assertEqual(chem["frac_group"], "M3")
                    elif "potassium bicarbonate" in name_low or "neem" in name_low or "horticultural" in name_low:
                        self.assertEqual(chem["frac_group"], "NC")

        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
        )
        client = app.test_client()

        # 2. Missing plan returns 200 with plan=None
        missing = client.get("/api/treatment/plan/nonexistent-rep")
        self.assertEqual(missing.status_code, 200)
        missing_body = missing.get_json()
        self.assertTrue(missing_body["success"])
        self.assertIsNone(missing_body["plan"])
        self.assertEqual(missing_body["logs"], [])
        self.assertIsNone(missing_body["last_chemical_frac"])

        # 3. Create treatment plan
        created = client.post(
            "/api/treatment/plan",
            json={
                "report_id": "rep-wb-1",
                "flower": "Rose",
                "disease_name": "Black Spot",
                "setup_type": "polyhouse",
                "spread_level": "spreading",
                "repeat_interval_days": 7,
            },
        )
        self.assertEqual(created.status_code, 200)
        body = created.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["plan"]["setup_type"], "polyhouse")
        self.assertEqual(body["logs"], [])
        self.assertIsNone(body["last_chemical_frac"])

        # 4. Log cultural, biological, and two chemical applications
        client.post(
            "/api/treatment/log",
            json={
                "report_id": "rep-wb-1",
                "action_tier": "cultural",
                "item_name": "Remove infected leaves",
            },
        )
        client.post(
            "/api/treatment/log",
            json={
                "report_id": "rep-wb-1",
                "action_tier": "biological",
                "item_name": "Bacillus subtilis",
            },
        )
        chem1 = client.post(
            "/api/treatment/log",
            json={
                "report_id": "rep-wb-1",
                "action_tier": "chemical",
                "item_name": "Sulfur",
                "frac_group": "M2",
            },
        ).get_json()
        self.assertEqual(chem1["last_chemical_frac"], "M2")

        chem2 = client.post(
            "/api/treatment/log",
            json={
                "report_id": "rep-wb-1",
                "action_tier": "chemical",
                "item_name": "Propiconazole",
                "frac_group": "3",
            },
        ).get_json()
        self.assertEqual(chem2["last_chemical_frac"], "3")
        self.assertEqual(len(chem2["logs"]), 4)
        latest_chem2_id = chem2["log"]["id"]
        older_chem1_id = chem1["log"]["id"]

        # 5. Undo latest chemical log -> last_chemical_frac reverts to M2
        undo2 = client.delete(f"/api/treatment/log/{latest_chem2_id}")
        self.assertEqual(undo2.status_code, 200)
        undo2_body = undo2.get_json()
        self.assertTrue(undo2_body["deleted"])
        self.assertEqual(undo2_body["last_chemical_frac"], "M2")

        # 6. Verify chat_ai embeds latest_spray_log
        latest_log = self.chat_db.get_latest_treatment_log("rep-wb-1")
        self.assertIsNotNone(latest_log)
        chat_instr = FloriCareChatService(api_key="stub-key")._build_system_instruction(
            "Rose",
            "Black Spot",
            {},
            language="en",
            latest_spray_log=latest_log,
        )
        self.assertIn("Sulfur", chat_instr)
        self.assertIn('"frac_group": "M2"', chat_instr)

        # 7. Undo remaining chemical log -> last_chemical_frac reverts to None
        undo1 = client.delete(f"/api/treatment/log/{older_chem1_id}")
        self.assertEqual(undo1.status_code, 200)
        self.assertIsNone(undo1.get_json()["last_chemical_frac"])

    def test_non_botrytis_biological_catalog_no_gray_mold_cross_leak(self):
        from backend.services.disease_catalog import DiseaseCatalog

        catalog = DiseaseCatalog()
        rose_bios_by_disease = {}
        for flower in ("rose", "gerbera"):
            for entry in catalog.list_diseases(flower):
                tc = entry.get("treatments_catalog") or {}
                bios = tc.get("biological") or []
                names = [b.get("name", "") for b in bios]
                if flower == "rose":
                    rose_bios_by_disease[entry["name"]] = names
                if "botrytis" not in (entry.get("id") or "").lower():
                    serialized = json.dumps(bios, ensure_ascii=False).lower()
                    self.assertNotIn(
                        "gray mold",
                        serialized,
                        f"Non-Botrytis entry {entry['id']} mistakenly mentions 'gray mold' in biological options",
                    )
                    self.assertNotIn(
                        "gliocladium",
                        serialized,
                        f"Non-Botrytis entry {entry['id']} mistakenly duplicates Gliocladium",
                    )
        # Ensure Rose diseases maintain distinct verified biological sets
        self.assertNotEqual(rose_bios_by_disease["Black Spot"], rose_bios_by_disease["Botrytis Blight"])
        self.assertNotEqual(rose_bios_by_disease["Powdery Mildew"], rose_bios_by_disease["Botrytis Blight"])


if __name__ == "__main__":
    unittest.main()
