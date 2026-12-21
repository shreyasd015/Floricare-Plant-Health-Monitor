"""Unit tests for Brick 4: SQLite scan history, follow-up compare, and Open-Meteo spray-window weather."""

from __future__ import annotations

import gc
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_models.predictor import ModelNotLoadedError, PlantDiseasePredictor  # noqa: E402
from backend.app import create_app  # noqa: E402
from backend.services.ai_vision import (  # noqa: E402
    GeminiVisionService,
    PlantVisionAssessment,
)
from backend.services.chat_db import ChatDatabase  # noqa: E402
from backend.services.weather_service import (  # noqa: E402
    ATTRIBUTION_GEOCODE,
    ATTRIBUTION_WEATHER,
    OpenMeteoWeatherService,
    WeatherServiceError,
    evaluate_spray_slot,
)


def _png_bytes(color=(35, 110, 50), size=(640, 480)) -> io.BytesIO:
    buf = io.BytesIO()
    Image.new("RGB", size, color=color).save(buf, format="PNG")
    buf.seek(0)
    return buf


class _UnloadedPredictor(PlantDiseasePredictor):
    def load(self) -> None:
        self._loaded = False

    def predict(self, pil_image, flower=None):
        raise ModelNotLoadedError("No local weights.")


class _SequenceVisionService(GeminiVisionService):
    def __init__(self, assessments: list[PlantVisionAssessment]):
        super().__init__(api_key="stub-key", model_name="gemini-3.5-flash-lite")
        self._assessments = list(assessments)

    @property
    def is_configured(self) -> bool:
        return True

    def analyze_plant_image(
        self,
        pil_image,
        selected_flower: str,
        catalog_disease_names=None,
        catalog_entries=None,
        request_start=None,
    ) -> PlantVisionAssessment:
        assert self._assessments, "Ran out of stubbed vision assessments"
        return self._assessments.pop(0)


class Brick4ApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        root = Path(self.tmpdir.name)
        self.db = ChatDatabase(
            db_path=root / "test_brick4.db",
            thumbnails_dir=root / "thumbs",
        )

    def tearDown(self) -> None:
        self.db = None
        gc.collect()
        self.tmpdir.cleanup()

    def test_scan_history_save_list_filter_reopen_thumbnail_and_delete(self):
        assessments = [
            PlantVisionAssessment(
                detected_subject="rose",
                primary_plant_part="leaves",
                observed_visual_clues=["Dark feathery spots on lower rose foliage"],
                visible_fungal_growth="none_visible",
                visual_observation_summary="Circular dark feathery lesions on lower rose leaves.",
                predicted_condition_id="rose-black-spot",
                visual_certainty="clear",
                preliminary_severity="Moderate",
            ),
            PlantVisionAssessment(
                detected_subject="gerbera",
                primary_plant_part="leaves",
                observed_visual_clues=["Firm clean bright green gerbera foliage"],
                visible_fungal_growth="none_visible",
                visual_observation_summary="Healthy clean green gerbera foliage and petals.",
                predicted_condition_id="gerbera-healthy",
                visual_certainty="clear",
                preliminary_severity="Low",
            ),
            PlantVisionAssessment(
                detected_subject="rose",
                primary_plant_part="petals_or_buds",
                observed_visual_clues=["Slight dry outer petal browning on older bloom"],
                visible_fungal_growth="none_visible",
                visual_observation_summary="Dry outer petal margins without distinct mold or rot.",
                predicted_condition_id="inconclusive_or_other",
                visual_certainty="inconclusive",
                possible_lookalikes=["Spent bloom aging", "Sun scorch"],
                quick_checks=["Peel outer petals to inspect inner bud base"],
                retake_tip="Upload a close-up in bright natural light.",
                preliminary_severity="Uncertain",
            ),
        ]
        app = create_app(
            predictor=_UnloadedPredictor(),
            vision_service=_SequenceVisionService(assessments),
            chat_db=self.db,
        )
        client = app.test_client()

        r1 = client.post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_png_bytes((20, 80, 30)), "rose_bs.png")},
            content_type="multipart/form-data",
        ).get_json()
        r2 = client.post(
            "/api/disease/predict",
            data={"flower": "gerbera", "image": (_png_bytes((40, 140, 60)), "gerb_ok.png")},
            content_type="multipart/form-data",
        ).get_json()
        r3 = client.post(
            "/api/disease/predict",
            data={"flower": "rose", "image": (_png_bytes((120, 90, 70)), "rose_unc.png")},
            content_type="multipart/form-data",
        ).get_json()

        self.assertTrue(r1["success"])
        self.assertTrue(r2["is_healthy"])
        self.assertTrue(r3["is_inconclusive"])

        # Tick a checklist item on scan 1 & verify list summary aggregates done/total cleanly
        client.post(
            f"/api/checklist/{r1['report_id']}",
            json={"item_key": "treat.immediate_actions.0", "checked": True},
        )

        all_list = client.get("/api/scans").get_json()
        self.assertEqual(len(all_list["scans"]), 3)

        rose_list = client.get("/api/scans?flower=rose").get_json()["scans"]
        self.assertEqual(len(rose_list), 2)
        self.assertTrue(all(item["flower"] == "Rose" for item in rose_list))

        gerb_list = client.get("/api/scans?flower=gerbera").get_json()["scans"]
        self.assertEqual(len(gerb_list), 1)
        self.assertTrue(gerb_list[0]["is_healthy"])

        r1_row = next(s for s in rose_list if s["report_id"] == r1["report_id"])
        self.assertEqual(r1_row["checklist_done"], 1)
        self.assertGreater(r1_row["checklist_total"], 0)
        self.assertTrue(r1_row["has_thumbnail"])

        # Thumbnail endpoint serves valid JPEG resized <= 320px
        thumb_resp = client.get(r1_row["thumbnail_url"])
        self.assertEqual(thumb_resp.status_code, 200)
        self.assertEqual(thumb_resp.mimetype, "image/jpeg")
        thumb_img = Image.open(io.BytesIO(thumb_resp.data))
        self.assertLessEqual(max(thumb_img.size), 320)
        thumb_resp.close()

        # Reopen all 3 scan modes (diseased, healthy, inconclusive) without calling Vision again
        reopened_bs = client.get(f"/api/scans/{r1['report_id']}").get_json()["scan"]
        self.assertEqual(reopened_bs["report"]["disease"], "Black Spot")
        self.assertNotIn("rose-black-spot", reopened_bs["report"]["observed_note"])

        reopened_ok = client.get(f"/api/scans/{r2['report_id']}").get_json()["scan"]
        self.assertTrue(reopened_ok["report"]["is_healthy"])

        reopened_inc = client.get(f"/api/scans/{r3['report_id']}").get_json()["scan"]
        self.assertTrue(reopened_inc["report"]["is_inconclusive"])
        self.assertEqual(
            reopened_inc["report"]["ai_observations"]["retake_tip"],
            "Upload a close-up in bright natural light.",
        )

        # Path traversal safety on internal resolver
        self.assertIsNone(self.db._resolve_safe_thumb_path("../escape.jpg"))
        self.assertIsNone(self.db._resolve_safe_thumb_path("foo/bar.jpg"))

        # Delete scan removes DB record and orphan thumbnail file cleanly
        thumb_disk = self.db.thumbnails_dir / f"{r1['report_id']}.jpg"
        self.assertTrue(thumb_disk.is_file())
        del_resp = client.delete(f"/api/scans/{r1['report_id']}")
        self.assertEqual(del_resp.status_code, 200)
        self.assertFalse(thumb_disk.exists())
        self.assertEqual(client.get(f"/api/scans/{r1['report_id']}").status_code, 404)

    def test_compare_scans_qualitative_outcomes_and_actions_between(self):
        base_report_early = {
            "report_id": "scan-early-bs",
            "analyzed_at": "2026-12-10T09:00:00Z",
            "flower": "Rose",
            "disease": "Black Spot",
            "is_healthy": False,
            "is_inconclusive": False,
            "severity": "High",
            "severity_label": "High",
            "ai_observations": {
                "predicted_condition_id": "rose-black-spot",
                "visual_certainty": "clear",
                "observed_visual_clues": ["Heavy black spotting across lower leaves"],
                "observed_note": "Heavy black spotting on lower leaves.",
            },
        }
        report_later_lower = {
            "report_id": "scan-later-lower",
            "analyzed_at": "2026-12-15T09:00:00Z",
            "flower": "Rose",
            "disease": "Black Spot",
            "is_healthy": False,
            "is_inconclusive": False,
            "severity": "Low",
            "severity_label": "Low",
            "ai_observations": {
                "predicted_condition_id": "rose-black-spot",
                "visual_certainty": "clear",
                "observed_visual_clues": ["Clean new upper shoots with faint old spots"],
                "observed_note": "Clean upper shoots observed.",
            },
        }
        report_later_healthy = {
            "report_id": "scan-later-healthy",
            "analyzed_at": "2026-12-20T09:00:00Z",
            "flower": "Rose",
            "disease": "Healthy",
            "is_healthy": True,
            "is_inconclusive": False,
            "severity": "Healthy",
            "severity_label": "Healthy",
            "ai_observations": {
                "predicted_condition_id": "rose-healthy",
                "visual_certainty": "clear",
                "observed_visual_clues": ["Fresh clean green foliage"],
                "observed_note": "Fresh clean green foliage.",
            },
        }
        report_gerbera = {
            "report_id": "scan-gerbera-pm",
            "analyzed_at": "2026-12-16T10:00:00Z",
            "flower": "Gerbera",
            "disease": "Powdery Mildew",
            "is_healthy": False,
            "is_inconclusive": False,
            "severity": "Moderate",
            "severity_label": "Moderate",
            "ai_observations": {
                "predicted_condition_id": "gerbera-powdery-mildew",
                "visual_certainty": "clear",
                "observed_visual_clues": ["White powder on gerbera leaves"],
                "observed_note": "White powder on gerbera leaves.",
            },
        }

        self.db.save_scan_record(report_payload=base_report_early, condition_id="rose-black-spot")
        self.db.save_scan_record(report_payload=report_later_lower, condition_id="rose-black-spot")
        self.db.save_scan_record(report_payload=report_later_healthy, condition_id="rose-healthy")
        self.db.save_scan_record(report_payload=report_gerbera, condition_id="gerbera-powdery-mildew")

        # Record a treatment action between 2026-12-10 and 2026-12-15
        self.db.create_or_resume_treatment_plan(
            report_id="scan-early-bs", flower="Rose", disease_name="Black Spot"
        )
        self.db.add_treatment_log(
            report_id="scan-early-bs",
            action_tier="cultural",
            item_name="Removed infected lower leaves",
            performed_at="2026-12-12",
        )
        self.db.set_checklist_item("scan-early-bs", "treat.immediate_actions.0", True)

        app = create_app(
            predictor=_UnloadedPredictor(),
            vision_service=_SequenceVisionService([]),
            chat_db=self.db,
        )
        client = app.test_client()

        cmp_lower = client.get(
            "/api/scans/compare?from=scan-early-bs&to=scan-later-lower"
        ).get_json()["comparison"]
        self.assertEqual(cmp_lower["days_elapsed"], 5.0)
        self.assertTrue(cmp_lower["same_flower"])
        self.assertEqual(cmp_lower["change_type"], "severity_lower")
        self.assertEqual(cmp_lower["change_label"], "Severity Lower")
        self.assertEqual(cmp_lower["actions_between"]["treatment_logs_count"], 1)
        self.assertEqual(len(cmp_lower["clues_before"]), 1)
        self.assertEqual(len(cmp_lower["clues_after"]), 1)

        cmp_healthy = client.get(
            "/api/scans/compare?from=scan-early-bs&to=scan-later-healthy"
        ).get_json()["comparison"]
        self.assertEqual(cmp_healthy["change_type"], "now_healthy")

        cmp_cross = client.get(
            "/api/scans/compare?from=scan-early-bs&to=scan-gerbera-pm"
        ).get_json()["comparison"]
        self.assertFalse(cmp_cross["same_flower"])
        self.assertEqual(cmp_cross["change_type"], "different_crop")

    def test_weather_service_slots_cache_optional_fields_and_offline_fallback(self):
        # Slot evaluator direct unit tests
        calm = evaluate_spray_slot(
            time_iso="2026-12-22T07:00",
            temp_c=21.5,
            humidity_pct=65,
            precip_mm=0.0,
            precip_prob_pct=5,
            wind_kmh=6.2,
            gust_kmh=10.0,
        )
        self.assertEqual(calm["rating"], "favourable")

        rainy = evaluate_spray_slot(
            time_iso="2026-12-22T11:00",
            temp_c=24.0,
            humidity_pct=88,
            precip_mm=1.2,
            precip_prob_pct=75,
            wind_kmh=9.0,
            gust_kmh=None,  # Optional field missing handled cleanly
        )
        self.assertEqual(rainy["rating"], "avoid")
        self.assertIn("rain_risk", rainy["reasons"])

        windy = evaluate_spray_slot(
            time_iso="2026-12-22T15:00",
            temp_c=25.0,
            humidity_pct=60,
            precip_mm=0.0,
            precip_prob_pct=None,  # Optional field missing handled cleanly
            wind_kmh=21.0,
            gust_kmh=30.0,
        )
        self.assertEqual(windy["rating"], "avoid")
        self.assertIn("strong_wind", windy["reasons"])

        call_counts = {"geo": 0, "forecast": 0}

        def _fake_http_get(url: str, timeout: float = 8.0):
            if "geocoding-api.open-meteo.com" in url:
                call_counts["geo"] += 1
                return {
                    "results": [
                        {
                            "id": 1259229,
                            "name": "Pune",
                            "admin1": "Maharashtra",
                            "country": "India",
                            "latitude": 18.5196,
                            "longitude": 73.8554,
                            "timezone": "Asia/Kolkata",
                        }
                    ]
                }
            call_counts["forecast"] += 1
            return {
                "latitude": 18.52,
                "longitude": 73.86,
                "timezone": "Asia/Kolkata",
                "current": {
                    "time": "2026-12-22T06:00",
                    "temperature_2m": 20.4,
                    "relative_humidity_2m": 86,
                    "precipitation": 0.0,
                    "wind_speed_10m": 5.5,
                },
                "hourly": {
                    "time": [
                        "2026-12-22T07:00",
                        "2026-12-22T08:00",
                        "2026-12-22T09:00",
                        "2026-12-22T14:00",
                        "2026-12-22T15:00",
                    ],
                    "temperature_2m": [20.5, 22.0, 24.0, 34.2, 26.0],
                    "relative_humidity_2m": [70, 68, 65, 86, 88],
                    "precipitation": [0.0, 0.0, 0.0, 0.8, 0.0],
                    "wind_speed_10m": [5.0, 6.0, 8.0, 20.0, 9.0],
                    # Note precipitation_probability and wind_gusts_10m intentionally omitted
                },
            }

        weather_svc = OpenMeteoWeatherService(http_get_json=_fake_http_get, ttl_seconds=900)
        app = create_app(
            predictor=_UnloadedPredictor(),
            vision_service=_SequenceVisionService([]),
            chat_db=self.db,
            weather_service=weather_svc,
        )
        client = app.test_client()

        geo1 = client.get("/api/weather/geocode?q=Pune").get_json()
        self.assertTrue(geo1["success"])
        self.assertEqual(geo1["results"][0]["name"], "Pune")
        self.assertEqual(geo1["attribution"], ATTRIBUTION_GEOCODE)

        geo2 = client.get("/api/weather/geocode?q=pune").get_json()
        self.assertTrue(geo2["cached"])
        self.assertEqual(call_counts["geo"], 1)

        fc1 = client.get("/api/weather/spray-window?lat=18.5196&lon=73.8554").get_json()
        self.assertTrue(fc1["success"])
        self.assertFalse(fc1["cached"])
        self.assertIsNotNone(fc1["best_window"])
        self.assertEqual(fc1["best_window"]["hours_count"], 3)
        self.assertEqual(fc1["best_window"]["start_time"], "2026-12-22T07:00")
        self.assertTrue(fc1["humidity_alert"]["active"])
        self.assertEqual(fc1["attributions"]["weather"], ATTRIBUTION_WEATHER)
        self.assertEqual(fc1["slots"][3]["rating"], "avoid")

        fc2 = client.get("/api/weather/spray-window?lat=18.521&lon=73.859").get_json()
        self.assertTrue(fc2["cached"])
        self.assertEqual(call_counts["forecast"], 1)

        # Offline / network failure returns clean 503 JSON without crashing
        def _offline_get(url: str, timeout: float = 8.0):
            raise WeatherServiceError("Network unreachable")

        offline_app = create_app(
            predictor=_UnloadedPredictor(),
            vision_service=_SequenceVisionService([]),
            chat_db=self.db,
            weather_service=OpenMeteoWeatherService(http_get_json=_offline_get),
        )
        off_resp = offline_app.test_client().get("/api/weather/spray-window?lat=18.52&lon=73.86")
        self.assertEqual(off_resp.status_code, 503)
        off_json = off_resp.get_json()
        self.assertTrue(off_json["unavailable"])
        self.assertEqual(off_json["error_code"], "WEATHER_UNAVAILABLE")


if __name__ == "__main__":
    unittest.main()
