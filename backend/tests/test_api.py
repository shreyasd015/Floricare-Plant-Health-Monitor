"""Integration tests for FloriCare Flask disease detection API."""

from __future__ import annotations

import io
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

import httpx
from google.genai import errors as genai_errors
from google.genai import types
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_models.predictor import ModelNotLoadedError, PlantDiseasePredictor, PredictionResult
from backend.app import create_app
from backend.services.ai_vision import (
    DEFAULT_GEMINI_MODEL,
    MAX_VISION_IMAGE_DIM,
    GeminiVisionService,
    PlantVisionAssessment,
    VisionRateLimitError,
    VisionServiceError,
    VisionTimeoutError,
    VisionUnavailableError,
    build_condition_enum,
    build_vision_cache_key,
)
from backend.services.disease_catalog import DiseaseCatalog


def _make_image_bytes(fmt: str = "PNG", size: tuple[int, int] = (64, 64)) -> io.BytesIO:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(40, 110, 60))
    img.save(buf, format=fmt)
    buf.seek(0)
    return buf


class StubPredictor(PlantDiseasePredictor):
    def __init__(self, result: PredictionResult | None = None, raise_unloaded: bool = False):
        super().__init__()
        self._result = result
        self._raise_unloaded = raise_unloaded
        self._loaded = not raise_unloaded

    def load(self) -> None:
        self._loaded = not self._raise_unloaded

    def predict(self, pil_image: Image.Image, flower: str | None = None) -> PredictionResult:
        if self._raise_unloaded:
            raise ModelNotLoadedError("No model weights configured.")
        assert self._result is not None
        return self._result


class StubVisionService(GeminiVisionService):
    def __init__(
        self,
        assessment: PlantVisionAssessment | None = None,
        configured: bool = True,
        raise_error: Exception | None = None,
    ):
        super().__init__(api_key="stub-test-key" if configured else "", model_name="gemini-3.5-flash-lite")
        self._assessment = assessment
        self._configured = configured
        self._raise_error = raise_error

    @property
    def is_configured(self) -> bool:
        return self._configured

    def analyze_plant_image(
        self,
        pil_image: Image.Image,
        selected_flower: str,
        catalog_disease_names: list[str] | None = None,
        catalog_entries: list[dict] | None = None,
        request_start: float | None = None,
    ) -> PlantVisionAssessment:
        if self._raise_error:
            raise self._raise_error
        assert self._assessment is not None
        return self._assessment


class DiseaseApiTestCase(unittest.TestCase):
    def test_health_and_catalog_endpoints(self):
        app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(configured=False),
        )
        client = app.test_client()

        health = client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertFalse(health.get_json()["model"]["ready"])

        rose_list = client.get("/api/disease/list/rose")
        self.assertEqual(rose_list.status_code, 200)
        rose_items = rose_list.get_json()["diseases"]
        rose_names = [d["name"] for d in rose_items]
        self.assertIn("Black Spot", rose_names)
        self.assertNotIn("Phytophthora Crown and Root Rot", rose_names)
        rose_by_id = {d["id"]: d for d in rose_items}
        self.assertEqual(rose_by_id["rose-black-spot"]["category_key"], "Fungal")
        self.assertFalse(rose_by_id["rose-black-spot"]["is_healthy"])
        self.assertIn("leaves", rose_by_id["rose-black-spot"]["affected_part_tags"])
        self.assertEqual(
            rose_by_id["rose-rust"]["affected_part_tags"],
            ["leaves", "stems_canes"],
        )
        self.assertTrue(len(rose_by_id["rose-black-spot"]["symptoms"]) > 0)
        self.assertTrue(bool(rose_by_id["rose-black-spot"]["spread_mechanism"]))
        self.assertTrue(bool(rose_by_id["rose-black-spot"]["favourable_conditions"]))
        self.assertTrue(rose_by_id["rose-healthy"]["is_healthy"])
        self.assertEqual(rose_by_id["rose-healthy"]["affected_part_tags"], [])
        self.assertEqual(rose_by_id["rose-healthy"]["affected_parts"], [])

        gerbera_list = client.get("/api/disease/list/gerbera")
        self.assertEqual(gerbera_list.status_code, 200)
        gerbera_items = gerbera_list.get_json()["diseases"]
        gerbera_names = [d["name"] for d in gerbera_items]
        self.assertIn("Phytophthora Crown and Root Rot", gerbera_names)
        self.assertNotIn("Black Spot", gerbera_names)
        gerbera_by_id = {d["id"]: d for d in gerbera_items}
        self.assertEqual(
            gerbera_by_id["gerbera-powdery-mildew"]["affected_part_tags"][0],
            "leaves",
        )
        self.assertIn(
            "roots_crown",
            gerbera_by_id["gerbera-phytophthora-crown-rot"]["affected_part_tags"],
        )
        self.assertTrue(gerbera_by_id["gerbera-healthy"]["is_healthy"])
        self.assertEqual(gerbera_by_id["gerbera-healthy"]["affected_part_tags"], [])

        info = client.get("/api/disease/info/Black%20Spot?flower=rose")
        self.assertEqual(info.status_code, 200)
        self.assertEqual(info.get_json()["scientific_name"], "Diplocarpon rosae")

    def test_upload_validation_and_unloaded_model(self):
        app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(configured=False),
        )
        client = app.test_client()

        no_file = client.post("/api/disease/predict", data={"flower": "rose"})
        self.assertEqual(no_file.status_code, 400)
        self.assertEqual(no_file.get_json()["error_code"], "NO_IMAGE")

        bad_ext = client.post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (io.BytesIO(b"abc"), "leaf.gif")},
            content_type="multipart/form-data",
        )
        self.assertEqual(bad_ext.status_code, 400)
        self.assertEqual(bad_ext.get_json()["error_code"], "UNSUPPORTED_FORMAT")

        corrupt = client.post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (io.BytesIO(b"not-an-image"), "leaf.jpg")},
            content_type="multipart/form-data",
        )
        self.assertEqual(corrupt.status_code, 400)
        self.assertEqual(corrupt.get_json()["error_code"], "CORRUPTED_IMAGE")

        unloaded = client.post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("JPEG"), "leaf.jpg")},
            content_type="multipart/form-data",
        )
        self.assertEqual(unloaded.status_code, 503)
        self.assertEqual(unloaded.get_json()["error_code"], "MODEL_NOT_LOADED")

    def test_low_confidence_and_successful_prediction(self):
        low_conf_app = create_app(
            predictor=StubPredictor(
                PredictionResult(disease="Black Spot", confidence=0.42)
            ),
            vision_service=StubVisionService(configured=False),
        )
        res_low = low_conf_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "leaf.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_low.status_code, 200)
        low_data = res_low.get_json()
        self.assertFalse(low_data["success"])
        self.assertEqual(low_data["error_code"], "LOW_CONFIDENCE")
        self.assertIn("Unable to confidently identify the disease", low_data["message"])

        ok_app = create_app(
            predictor=StubPredictor(
                PredictionResult(disease="Black Spot", confidence=0.94)
            ),
            vision_service=StubVisionService(configured=False),
        )
        res_ok = ok_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("WEBP"), "leaf.webp")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_ok.status_code, 200)
        ok_data = res_ok.get_json()
        self.assertTrue(ok_data["success"])
        self.assertEqual(ok_data["flower"], "Rose")
        self.assertEqual(ok_data["disease"], "Black Spot")
        self.assertEqual(ok_data["confidence"], 0.94)
        self.assertEqual(ok_data["severity_source"], "knowledge_base")
        self.assertTrue(len(ok_data["references"]) >= 1)

    def test_flower_isolation_rejects_cross_flower_disease(self):
        wrong_disease_app = create_app(
            predictor=StubPredictor(
                PredictionResult(disease="Phytophthora Crown and Root Rot", confidence=0.91)
            ),
            vision_service=StubVisionService(configured=False),
        )
        res = wrong_disease_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("JPEG"), "leaf.jpg")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res.status_code, 422)
        self.assertEqual(res.get_json()["error_code"], "MISSING_DISEASE_INFO")

    def test_validate_endpoint_and_preprocessing(self):
        from ai_models.image_processor import preprocess_for_model

        app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(configured=False),
        )
        res = app.test_client().post(
            "/api/disease/validate",
            data={"flower": "gerbera", "image": (_make_image_bytes("WEBP", (120, 90)), "gerbera1.webp")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["flower"], "Gerbera")
        self.assertFalse(data["model_ready"])
        self.assertEqual(data["image"]["format"], "WEBP")
        self.assertEqual(data["image"]["width"], 120)
        self.assertEqual(data["image"]["height"], 90)

        tensor = preprocess_for_model(Image.new("RGB", (120, 90)), (224, 224))
        self.assertEqual(tensor.shape, (224, 224, 3))
        self.assertEqual(str(tensor.dtype), "float32")

    def test_gemini_vision_hybrid_success_and_health(self):
        assessment = PlantVisionAssessment(
            detected_subject="gerbera",
            primary_plant_part="petals_or_buds",
            observed_visual_clues=[
                "Water-soaked brown spots spreading from outer petal margins",
                "Fine grayish-brown mold growth visible near the center calyx",
            ],
            visible_fungal_growth="fuzzy_gray_brown_mold",
            candidate_differential="Matches Botrytis Blight due to wet rot and fuzzy gray mold on petals.",
            predicted_condition_id="gerbera-botrytis-blight",
            visual_certainty="clear",
            possible_lookalikes=["Petal Scorch"],
            quick_checks=["Inspect inner bud folds"],
            retake_tip="Move closer",
            preliminary_severity="Moderate",
        )
        app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(assessment=assessment, configured=True),
        )
        client = app.test_client()

        health = client.get("/api/health").get_json()
        self.assertTrue(health["model"]["ready"])
        self.assertEqual(health["model"]["mode"], "gemini_vision")
        self.assertIn("gemini-3.5-flash-lite", health["model"]["framework"])

        res = client.post(
            "/api/disease/predict",
            data={"flower": "gerbera", "image": (_make_image_bytes("WEBP"), "gerbera1.webp")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertFalse(data.get("is_inconclusive", False))
        self.assertEqual(data["flower"], "Gerbera")
        self.assertEqual(data["disease"], "Botrytis Blight")
        self.assertIsNone(data["confidence"])
        self.assertIn("Preliminary AI visual assessment", data["preliminary_disclaimer"])
        self.assertEqual(data["ai_observations"]["preliminary_severity"], "Moderate")
        self.assertEqual(data["ai_observations"]["visual_certainty"], "clear")
        self.assertEqual(data["ai_observations"]["possible_lookalikes"], [])
        self.assertEqual(data["ai_observations"]["quick_checks"], [])
        self.assertEqual(data["ai_observations"]["retake_tip"], "")
        self.assertTrue(len(data["treatment"]) > 0)
        self.assertTrue(len(data["references"]) > 0)

    def test_gemini_vision_edge_cases(self):
        non_plant_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    detected_subject="not_a_plant",
                    primary_plant_part="unclear",
                    observed_visual_clues=["Plastic laptop keys visible"],
                    visible_fungal_growth="unclear",
                    candidate_differential="No plant tissue in frame.",
                    predicted_condition_id="inconclusive_or_other",
                    visual_certainty="inconclusive",
                    preliminary_severity="Uncertain",
                )
            ),
        )
        res_np = non_plant_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "obj.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_np.status_code, 422)
        self.assertEqual(res_np.get_json()["error_code"], "NON_PLANT_IMAGE")

        other_plant_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    detected_subject="other_plant",
                    primary_plant_part="leaves",
                    observed_visual_clues=["Broadlobed tomato-like leaf"],
                    visible_fungal_growth="none_visible",
                    candidate_differential="Appears to be a different vegetable crop.",
                    predicted_condition_id="inconclusive_or_other",
                    visual_certainty="inconclusive",
                    preliminary_severity="Uncertain",
                )
            ),
        )
        res_other = other_plant_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "tomato.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_other.status_code, 422)
        self.assertEqual(res_other.get_json()["error_code"], "UNSUPPORTED_FLOWER")

        inconclusive_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    detected_subject="rose",
                    primary_plant_part="petals_or_buds",
                    observed_visual_clues=["Dry tan crisping along outer petal tips without mold"],
                    visible_fungal_growth="none_visible",
                    candidate_differential="Could be aging bloom edges, heat scorch, or early thrips damage.",
                    predicted_condition_id="inconclusive_or_other",
                    visual_certainty="inconclusive",
                    possible_lookalikes=["Heat Scorch", "Thrips Damage", "Early Botrytis"],
                    quick_checks=["Peel one outer petal to check inside", "Check for tiny thrips"],
                    retake_tip="Upload a bright side close-up showing the sepals and stem.",
                    preliminary_severity="Uncertain",
                )
            ),
        )
        res_inc = inconclusive_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "spent.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_inc.status_code, 200)
        inc_json = res_inc.get_json()
        self.assertTrue(inc_json["success"])
        self.assertTrue(inc_json["is_inconclusive"])
        self.assertEqual(inc_json["disease"], "Needs Closer Look")
        self.assertEqual(len(inc_json["ai_observations"]["possible_lookalikes"]), 3)
        self.assertEqual(len(inc_json["ai_observations"]["quick_checks"]), 2)
        self.assertTrue(bool(inc_json["ai_observations"]["retake_tip"]))

        ambiguous_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    detected_subject="rose",
                    primary_plant_part="leaves",
                    observed_visual_clues=["Dark feathery spots with yellow margin on lower leaf"],
                    visible_fungal_growth="none_visible",
                    candidate_differential="Resembles Black Spot, though angular vein borders also overlap with Downy Mildew.",
                    predicted_condition_id="rose-black-spot",
                    visual_certainty="ambiguous",
                    possible_lookalikes=["Downy Mildew", "Rose Rust"],
                    quick_checks=["Inspect leaf underside for pale down or orange pustules"],
                    retake_tip="Include an in-focus underside view of the spotted leaf.",
                    preliminary_severity="Moderate",
                )
            ),
        )
        res_amb = ambiguous_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "spot.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_amb.status_code, 200)
        amb_json = res_amb.get_json()
        self.assertTrue(amb_json["success"])
        self.assertFalse(amb_json.get("is_inconclusive", False))
        self.assertEqual(amb_json["disease"], "Black Spot")
        self.assertEqual(amb_json["ai_observations"]["visual_certainty"], "ambiguous")
        self.assertEqual(amb_json["ai_observations"]["possible_lookalikes"], ["Downy Mildew", "Rose Rust"])

        mismatch_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    detected_subject="rose",
                    primary_plant_part="leaves",
                    observed_visual_clues=["Serrated rose leaflets with dark spots"],
                    visible_fungal_growth="none_visible",
                    candidate_differential="Clearly Rose foliage.",
                    predicted_condition_id="rose-black-spot",
                    visual_certainty="clear",
                    preliminary_severity="Moderate",
                )
            ),
        )
        res_mm = mismatch_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "gerbera", "image": (_make_image_bytes("PNG"), "rose.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_mm.status_code, 422)
        self.assertEqual(res_mm.get_json()["error_code"], "FLOWER_MISMATCH")

        rate_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                raise_error=VisionRateLimitError("Rate limit hit")
            ),
        )
        res_rate = rate_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "leaf.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_rate.status_code, 429)
        self.assertEqual(res_rate.get_json()["error_code"], "RATE_LIMITED")

        err_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                raise_error=VisionServiceError("Upstream failure")
            ),
        )
        res_err = err_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "leaf.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_err.status_code, 502)
        self.assertEqual(res_err.get_json()["error_code"], "AI_SERVICE_ERROR")

        timeout_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                raise_error=VisionTimeoutError("Timed out after 25s")
            ),
        )
        res_timeout = timeout_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "leaf.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_timeout.status_code, 504)
        self.assertEqual(res_timeout.get_json()["error_code"], "AI_TIMEOUT")

        unavailable_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                raise_error=VisionUnavailableError("Service overloaded")
            ),
        )
        res_unavail = unavailable_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "leaf.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_unavail.status_code, 503)
        self.assertEqual(res_unavail.get_json()["error_code"], "AI_UNAVAILABLE")

    def test_vision_service_config_resize_and_fast_failures(self):
        self.assertEqual(DEFAULT_GEMINI_MODEL, "gemini-3.5-flash-lite")

        with mock.patch.dict(os.environ, {"GEMINI_MODEL": "gemini-3.6-flash"}):
            overridden = GeminiVisionService(api_key="stub-key")
            self.assertEqual(overridden.model_name, "gemini-3.6-flash")

        service = GeminiVisionService(api_key="stub-key")
        http_opts = service._build_http_options()
        self.assertEqual(http_opts.timeout, 25_000)
        self.assertEqual(http_opts.retry_options.attempts, 1)

        gen_cfg = service._build_generation_config("system prompt")
        self.assertEqual(gen_cfg.thinking_config.thinking_level, types.ThinkingLevel.MINIMAL)
        self.assertEqual(gen_cfg.temperature, 0.1)
        self.assertIsNone(gen_cfg.top_p)
        self.assertIsNone(gen_cfg.top_k)

        large_img = Image.new("RGB", (4000, 3000), color=(20, 90, 40))
        jpeg_bytes, encoded_size = service._encode_rgb_jpeg(large_img)
        self.assertLessEqual(max(encoded_size), MAX_VISION_IMAGE_DIM)
        self.assertTrue(len(jpeg_bytes) > 0)

        fake_client = mock.MagicMock()
        service._client = fake_client
        service._cached_key = "stub-key"

        fake_client.models.generate_content.side_effect = genai_errors.APIError(
            429, {"error": {"message": "Quota exceeded"}}
        )
        with self.assertRaises(VisionRateLimitError):
            service.analyze_plant_image(large_img, "Rose", ["Black Spot", "Healthy"])

        fake_client.models.generate_content.side_effect = genai_errors.APIError(
            503, {"error": {"message": "Service unavailable"}}
        )
        with self.assertRaises(VisionUnavailableError):
            service.analyze_plant_image(large_img, "Rose", ["Black Spot", "Healthy"])

        fake_client.models.generate_content.side_effect = httpx.ReadTimeout("timed out")
        with self.assertRaises(VisionTimeoutError):
            service.analyze_plant_image(large_img, "Rose", ["Black Spot", "Healthy"])

    def test_strict_catalog_matching_enums_and_cache_key(self):
        catalog = DiseaseCatalog()
        rose_entries = catalog.list_diseases("Rose") or []
        gerbera_entries = catalog.list_diseases("Gerbera") or []

        rose_enum = build_condition_enum(rose_entries)
        gerbera_enum = build_condition_enum(gerbera_entries)
        self.assertIn("rose-black-spot", rose_enum)
        self.assertIn("rose-botrytis-blight", rose_enum)
        self.assertIn("rose-healthy", rose_enum)
        self.assertIn("healthy", rose_enum)
        self.assertIn("inconclusive_or_other", rose_enum)
        self.assertIn("gerbera-leaf-spot", gerbera_enum)
        self.assertIn("gerbera-phytophthora-crown-rot", gerbera_enum)

        # Unknown IDs never fall back silently to Botrytis Blight or diseases[0]
        self.assertIsNone(catalog.get_by_condition_id("unknown-condition", "Rose"))
        self.assertIsNone(catalog.get_by_condition_id("inconclusive_or_other", "Rose"))
        self.assertIsNone(catalog.get_by_condition_id("rose-black-spot", "Gerbera"))
        self.assertIsNone(catalog.get_by_condition_id("", "Rose"))

        # Single-source enum + lookup resolves ALL Rose and Gerbera entries accurately
        for flower_name in ("Rose", "Gerbera"):
            allowed_ids, id_lookup = catalog.build_condition_lookup(flower_name)
            entries = catalog.list_diseases(flower_name) or []
            self.assertEqual(len(entries), len([cid for cid in allowed_ids if cid not in {"healthy", "inconclusive_or_other"}]))
            for entry in entries:
                cid = entry["id"]
                self.assertIn(cid, allowed_ids)
                self.assertIn(cid.lower(), id_lookup)
                matched = catalog.get_by_condition_id(cid, flower_name)
                self.assertIsNotNone(matched, f"Failed lookup for {cid}")
                self.assertEqual(matched[1]["name"], entry["name"])

                # Verify hyphen/underscore/case normalization resolves the exact canonical disease
                variant = cid.upper().replace("-", "_")
                norm_matched = catalog.get_by_condition_id(variant, flower_name)
                self.assertIsNotNone(norm_matched, f"Failed normalized lookup for {variant}")
                self.assertEqual(norm_matched[1]["id"], cid)

        matched_healthy = catalog.get_by_condition_id("healthy", "Gerbera")
        self.assertIsNotNone(matched_healthy)
        self.assertEqual(matched_healthy[1]["id"], "gerbera-healthy")

        b1 = _make_image_bytes("PNG", (32, 32)).getvalue()
        img2 = Image.new("RGB", (32, 32), color=(200, 30, 30))
        buf2 = io.BytesIO()
        img2.save(buf2, format="PNG")
        b2 = buf2.getvalue()

        k1 = build_vision_cache_key("Rose", b1)
        k2 = build_vision_cache_key("Rose", b2)
        k3 = build_vision_cache_key("Gerbera", b1)
        self.assertNotEqual(k1, k2)
        self.assertNotEqual(k1, k3)

    def test_all_catalog_diseases_roundtrip_and_zero_raw_slug_leakage(self):
        catalog = DiseaseCatalog()
        for flower_name in ("Rose", "Gerbera"):
            subject = flower_name.lower()
            for entry in catalog.list_diseases(flower_name) or []:
                is_healthy_entry = (entry.get("category") or "").lower() == "healthy"
                assessment = PlantVisionAssessment(
                    detected_subject=subject,
                    primary_plant_part="petals_or_buds" if "botrytis" in entry["id"] else "leaves",
                    observed_visual_clues=[
                        f"Distinct visual pattern observed matching {entry['name']} on {subject}",
                    ],
                    visible_fungal_growth="none_visible",
                    visual_observation_summary=f"Visible pattern on {subject} matches {entry['name']}.",
                    predicted_condition_id=entry["id"],
                    visual_certainty="clear",
                    preliminary_severity="Low" if is_healthy_entry else "Moderate",
                )
                app = create_app(
                    predictor=StubPredictor(raise_unloaded=True),
                    vision_service=StubVisionService(assessment=assessment, configured=True),
                )
                res = app.test_client().post(
                    "/api/disease/predict",
                    data={"flower": subject, "image": (_make_image_bytes("PNG"), f"{entry['id']}.png")},
                    content_type="multipart/form-data",
                )
                self.assertEqual(res.status_code, 200)
                data = res.get_json()
                self.assertTrue(data["success"])
                self.assertFalse(data.get("is_inconclusive", False), f"Entry {entry['id']} fell back to inconclusive")
                self.assertEqual(data["disease"], entry["name"])
                self.assertTrue(bool(data["overview_details"]))
                self.assertTrue(bool(data["severity"]))
                if is_healthy_entry:
                    self.assertTrue(data["is_healthy"])
                    self.assertIsNone(data["treatments_catalog"])
                else:
                    self.assertFalse(data["is_healthy"])
                    self.assertIsInstance(data["treatments_catalog"], dict)
                    self.assertTrue(len(data["treatments_catalog"].get("cultural", [])) > 0)

        # Simulate Gemini accidentally putting raw slug 'rose-botrytis-blight' inside visual_observation_summary
        slug_echo_assessment = PlantVisionAssessment(
            detected_subject="rose",
            primary_plant_part="petals_or_buds",
            observed_visual_clues=[
                "Water-soaked brown spots on outer rose petals",
                "Fuzzy gray-brown mold near calyx",
            ],
            visible_fungal_growth="fuzzy_gray_brown_mold",
            candidate_differential="rose-botrytis-blight",
            predicted_condition_id="rose-botrytis-blight",
            visual_certainty="clear",
            preliminary_severity="Moderate",
        )
        slug_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(assessment=slug_echo_assessment, configured=True),
        )
        slug_res = slug_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "botrytis.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(slug_res.status_code, 200)
        slug_json = slug_res.get_json()
        self.assertEqual(slug_json["disease"], "Botrytis Blight")
        self.assertNotIn("rose-botrytis-blight", slug_json["observed_note"])
        self.assertNotIn("rose-botrytis-blight", slug_json["ai_observations"]["visual_reasoning"])
        self.assertNotIn("rose-botrytis-blight", slug_json["severity_description"])
        self.assertNotIn("rose-botrytis-blight", slug_json["severity_explanation"])
        self.assertIn("Water-soaked brown spots on outer rose petals", slug_json["observed_note"])

        # Simulate inconclusive Gemini response that also leaked 'rose-botrytis-blight' into candidate_differential
        inc_slug_assessment = PlantVisionAssessment(
            detected_subject="rose",
            primary_plant_part="petals_or_buds",
            observed_visual_clues=["Slight brown crisp edge on aging petal tip"],
            visible_fungal_growth="none_visible",
            candidate_differential="rose-botrytis-blight",
            predicted_condition_id="inconclusive_or_other",
            visual_certainty="ambiguous",
            possible_lookalikes=["Spent bloom aging", "Sun scorch"],
            quick_checks=["Inspect inner bud folds"],
            retake_tip="Upload a crisp close-up in bright natural light.",
            preliminary_severity="Uncertain",
        )
        inc_slug_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(assessment=inc_slug_assessment, configured=True),
        )
        inc_json = inc_slug_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "edge.png")},
            content_type="multipart/form-data",
        ).get_json()
        self.assertTrue(inc_json["is_inconclusive"])
        self.assertEqual(inc_json["disease"], "Needs Closer Look")
        self.assertNotIn("rose-botrytis-blight", inc_json["observed_note"])
        self.assertNotIn("rose-botrytis-blight", inc_json["ai_observations"]["visual_reasoning"])
        self.assertNotIn("rose-botrytis-blight", inc_json["severity_description"])
        self.assertNotIn("rose-botrytis-blight", inc_json["severity_explanation"])


if __name__ == "__main__":
    unittest.main()
