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
    GeminiVisionService,
    PlantVisionAssessment,
    VisionRateLimitError,
    VisionServiceError,
    VisionTimeoutError,
    VisionUnavailableError,
)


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
        catalog_disease_names: list[str],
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
        rose_names = [d["name"] for d in rose_list.get_json()["diseases"]]
        self.assertIn("Black Spot", rose_names)
        self.assertNotIn("Phytophthora Crown and Root Rot", rose_names)

        gerbera_list = client.get("/api/disease/list/gerbera")
        self.assertEqual(gerbera_list.status_code, 200)
        gerbera_names = [d["name"] for d in gerbera_list.get_json()["diseases"]]
        self.assertIn("Phytophthora Crown and Root Rot", gerbera_names)
        self.assertNotIn("Black Spot", gerbera_names)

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
            is_plant=True,
            is_clear_enough=True,
            image_quality_note="",
            detected_flower="Gerbera",
            matches_selected_flower=True,
            disease_name="Botrytis Blight",
            observed_symptoms=["Fuzzy grayish-brown mold around flower calyx and petals"],
            possible_causes=["High humidity in polyhouse"],
            preliminary_severity="Moderate",
            visual_reasoning="Visible gray-brown sporulating fuzz on the gerbera bud.",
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
        self.assertEqual(data["flower"], "Gerbera")
        self.assertEqual(data["disease"], "Botrytis Blight")
        self.assertIsNone(data["confidence"])
        self.assertIn("Preliminary AI visual assessment", data["preliminary_disclaimer"])
        self.assertEqual(data["ai_observations"]["preliminary_severity"], "Moderate")
        self.assertTrue(len(data["treatment"]) > 0)
        self.assertTrue(len(data["references"]) > 0)

    def test_gemini_vision_edge_cases(self):
        non_plant_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    is_plant=False,
                    is_clear_enough=True,
                    image_quality_note="Shows a laptop keyboard",
                    detected_flower="Other Plant",
                    matches_selected_flower=False,
                    disease_name="Uncertain",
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

        blurry_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    is_plant=True,
                    is_clear_enough=False,
                    image_quality_note="Image is out of focus",
                    detected_flower="Unknown",
                    matches_selected_flower=True,
                    disease_name="Uncertain",
                    preliminary_severity="Uncertain",
                )
            ),
        )
        res_blur = blurry_app.test_client().post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_make_image_bytes("PNG"), "blur.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res_blur.status_code, 200)
        self.assertFalse(res_blur.get_json()["success"])
        self.assertEqual(res_blur.get_json()["error_code"], "LOW_CONFIDENCE")

        mismatch_app = create_app(
            predictor=StubPredictor(raise_unloaded=True),
            vision_service=StubVisionService(
                assessment=PlantVisionAssessment(
                    is_plant=True,
                    is_clear_enough=True,
                    detected_flower="Rose",
                    matches_selected_flower=False,
                    disease_name="Black Spot",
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
        self.assertIsNone(gen_cfg.temperature)
        self.assertIsNone(gen_cfg.top_p)
        self.assertIsNone(gen_cfg.top_k)

        large_img = Image.new("RGB", (4000, 3000), color=(20, 90, 40))
        jpeg_bytes, encoded_size = service._encode_rgb_jpeg(large_img)
        self.assertLessEqual(max(encoded_size), 1024)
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


if __name__ == "__main__":
    unittest.main()
