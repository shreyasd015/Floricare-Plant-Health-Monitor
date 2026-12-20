"""Non-destructive unit & integration tests for FloriCare AI chat & SQLite persistence."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import httpx
from google.genai import errors as genai_errors
from google.genai._gaos.lib import compat_errors as gaos_errors

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_models.predictor import ModelNotLoadedError, PlantDiseasePredictor
from backend.app import create_app
from backend.services.ai_vision import (
    GeminiVisionService,
    VisionInvalidRequestError,
    VisionNetworkError,
    VisionNotConfiguredError,
    VisionRateLimitError,
    VisionTimeoutError,
)
from backend.services.chat_ai import FloriCareChatService
from backend.services.chat_db import ChatDatabase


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


class _RecordingChatService(FloriCareChatService):
    def __init__(self, reply: str = "- Remove spotted leaves.\n- Water at the base.", raise_err: Exception | None = None):
        super().__init__(api_key="stub-key", model_name="gemini-3.5-flash-lite")
        self._reply = reply
        self._raise_err = raise_err
        self.calls: list[dict] = []

    def generate_reply(
        self,
        flower: str,
        disease_name: str,
        detection_context,
        history_messages,
        user_message: str,
        language: str = "en",
    ) -> str:
        self.calls.append(
            {
                "flower": flower,
                "disease_name": disease_name,
                "detection_context": detection_context,
                "history_messages": list(history_messages),
                "user_message": user_message,
            }
        )
        if self._raise_err:
            raise self._raise_err
        return self._reply


class ChatApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self._tmpdir.name) / "test_floricare.db"
        self.chat_db = ChatDatabase(db_path=self.db_path)

    def tearDown(self) -> None:
        self._tmpdir.cleanup()

    def test_session_creation_persistence_and_history_context(self):
        chat_ai = _RecordingChatService(reply="- Prune affected leaves carefully.")
        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            chat_service=chat_ai,
        )
        client = app.test_client()

        res1 = client.post(
            "/api/chat/message",
            json={
                "flower": "rose",
                "disease_name": "Botrytis Blight",
                "detection_context": {
                    "flower": "Rose",
                    "disease": "Botrytis Blight",
                    "severity": "Moderate",
                },
                "message": "hii",
            },
        )
        self.assertEqual(res1.status_code, 200)
        data1 = res1.get_json()
        self.assertTrue(data1["success"])
        self.assertEqual(data1["title"], "Rose — Botrytis Blight")
        session_id = data1["session_id"]

        # Turn 2 must receive Turn 1 history loaded from SQLite
        res2 = client.post(
            "/api/chat/message",
            json={
                "session_id": session_id,
                "flower": "rose",
                "disease_name": "Botrytis Blight",
                "message": "Should I remove moldy buds in my outdoor pots?",
            },
        )
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(len(chat_ai.calls), 2)
        turn2_history = chat_ai.calls[1]["history_messages"]
        self.assertEqual(len(turn2_history), 2)
        self.assertEqual(turn2_history[0]["role"], "user")
        self.assertEqual(turn2_history[0]["content"], "hii")
        self.assertEqual(turn2_history[1]["role"], "assistant")

        # Simulate server restart by opening a fresh ChatDatabase handle on same file
        reloaded_db = ChatDatabase(db_path=self.db_path)
        reloaded_session = reloaded_db.get_session(session_id)
        self.assertIsNotNone(reloaded_session)
        self.assertEqual(len(reloaded_session["messages"]), 4)

        get_res = client.get(f"/api/chat/sessions/{session_id}")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(len(get_res.get_json()["session"]["messages"]), 4)

    def test_search_filtering_and_cascade_deletion(self):
        s_rose = self.chat_db.create_session(
            flower="Rose",
            disease_name="Black Spot",
            detection_context={"disease": "Black Spot"},
        )
        self.chat_db.add_message(s_rose["id"], "user", "Yellow halos on leaves")
        self.chat_db.add_message(s_rose["id"], "assistant", "Remove fallen litter.")

        s_gerb = self.chat_db.create_session(
            flower="Gerbera",
            disease_name="Botrytis Blight",
            detection_context={"disease": "Botrytis Blight"},
        )
        self.chat_db.add_message(s_gerb["id"], "user", "Gray fuzz on polyhouse buds")

        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            chat_service=_RecordingChatService(),
        )
        client = app.test_client()

        all_res = client.get("/api/chat/sessions").get_json()
        self.assertEqual(all_res["count"], 2)

        q_res = client.get("/api/chat/sessions?q=polyhouse").get_json()
        self.assertEqual(q_res["count"], 1)
        self.assertEqual(q_res["sessions"][0]["id"], s_gerb["id"])

        flower_res = client.get("/api/chat/sessions?flower=rose").get_json()
        self.assertEqual(flower_res["count"], 1)
        self.assertEqual(flower_res["sessions"][0]["id"], s_rose["id"])

        del_res = client.delete(f"/api/chat/sessions/{s_rose['id']}")
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(client.get(f"/api/chat/sessions/{s_rose['id']}").status_code, 404)
        self.assertEqual(client.get("/api/chat/sessions").get_json()["count"], 1)

    def test_chat_service_interactions_context_and_fast_failures(self):
        service = FloriCareChatService(api_key="stub-key")
        fake_client = mock.MagicMock()
        retry_cfg = SimpleNamespace(
            strategy="attempt-count-backoff",
            max_retries=1,
            retry_connection_errors=True,
        )
        fake_client.interactions.sdk_configuration = SimpleNamespace(retry_config=retry_cfg)
        fake_client.interactions.create.return_value = SimpleNamespace(
            output_text="- Switch to morning root-zone watering."
        )

        with mock.patch("backend.services.chat_ai.genai.Client", return_value=fake_client):
            reply = service.generate_reply(
                flower="Rose",
                disease_name="Black Spot",
                detection_context={"ai_observations": {"visual_reasoning": "Dark fringed spots"}},
                history_messages=[
                    {"role": "user", "content": "I grow roses in clay pots."},
                    {"role": "assistant", "content": "Good drainage helps."},
                ],
                user_message="What should I do next?",
            )

        self.assertIn("morning root-zone watering", reply)
        self.assertEqual(retry_cfg.strategy, "none")
        self.assertEqual(retry_cfg.max_retries, 0)
        self.assertFalse(retry_cfg.retry_connection_errors)

        call_kwargs = fake_client.interactions.create.call_args.kwargs
        self.assertEqual(call_kwargs["model"], "gemini-3.5-flash-lite")
        self.assertFalse(call_kwargs["store"])
        self.assertEqual(call_kwargs["generation_config"], {"thinking_level": "minimal"})
        self.assertEqual(call_kwargs["timeout"], 25.0)
        self.assertIn("Diplocarpon rosae", call_kwargs["system_instruction"])
        self.assertIn("Dark fringed spots", call_kwargs["system_instruction"])
        self.assertEqual(
            call_kwargs["input"],
            [
                {
                    "type": "user_input",
                    "content": [{"type": "text", "text": "I grow roses in clay pots."}],
                },
                {
                    "type": "model_output",
                    "content": [{"type": "text", "text": "Good drainage helps."}],
                },
                {
                    "type": "user_input",
                    "content": [{"type": "text", "text": "What should I do next?"}],
                },
            ],
        )
        self.assertEqual(call_kwargs["input"][-1]["type"], "user_input")

        fake_req = httpx.Request("POST", "https://generativelanguage.googleapis.com/v1beta/interactions")
        fake_resp_400 = httpx.Response(400, request=fake_req)
        fake_client.interactions.create.side_effect = gaos_errors.BadRequestError(
            "Invalid step list", response=fake_resp_400, body={"error": {"code": "invalid_request"}}
        )
        with self.assertRaises(VisionInvalidRequestError):
            service.generate_reply("Rose", "Black Spot", {}, [], "Help")

        fake_resp_429 = httpx.Response(429, request=fake_req)
        fake_client.interactions.create.side_effect = gaos_errors.RateLimitError(
            "Quota hit", response=fake_resp_429, body={"error": {"message": "Rate limit"}}
        )
        with self.assertRaises(VisionRateLimitError):
            service.generate_reply("Rose", "Black Spot", {}, [], "Help")

        fake_client.interactions.create.side_effect = gaos_errors.APITimeoutError(request=fake_req)
        with self.assertRaises(VisionTimeoutError):
            service.generate_reply("Rose", "Black Spot", {}, [], "Help")

        fake_client.interactions.create.side_effect = gaos_errors.APIConnectionError(request=fake_req)
        with self.assertRaises(VisionNetworkError):
            service.generate_reply("Rose", "Black Spot", {}, [], "Help")

        fake_client.interactions.create.side_effect = genai_errors.APIError(
            429, {"error": {"message": "Rate limit"}}
        )
        with self.assertRaises(VisionRateLimitError):
            service.generate_reply("Rose", "Black Spot", {}, [], "Help")

    def test_chat_validation_and_error_responses_leave_db_clean(self):
        app_rate = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            chat_service=_RecordingChatService(
                raise_err=VisionRateLimitError("Rate limit reached")
            ),
        )
        client = app_rate.test_client()

        bad_empty = client.post(
            "/api/chat/message",
            json={"flower": "rose", "disease_name": "Black Spot", "message": "   "},
        )
        self.assertEqual(bad_empty.status_code, 400)
        self.assertEqual(bad_empty.get_json()["error_code"], "INVALID_MESSAGE")

        too_long = client.post(
            "/api/chat/message",
            json={"flower": "rose", "disease_name": "Black Spot", "message": "a" * 2001},
        )
        self.assertEqual(too_long.status_code, 400)
        self.assertEqual(too_long.get_json()["error_code"], "MESSAGE_TOO_LONG")

        rate_res = client.post(
            "/api/chat/message",
            json={"flower": "rose", "disease_name": "Black Spot", "message": "How to treat?"},
        )
        self.assertEqual(rate_res.status_code, 429)
        self.assertEqual(rate_res.get_json()["error_code"], "rate_limited")
        self.assertEqual(rate_res.get_json()["error_category"], "rate_limited")

        app_invalid = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            chat_service=_RecordingChatService(
                raise_err=VisionInvalidRequestError("Bad request format")
            ),
        )
        invalid_res = app_invalid.test_client().post(
            "/api/chat/message",
            json={"flower": "rose", "disease_name": "Black Spot", "message": "hii"},
        )
        self.assertEqual(invalid_res.status_code, 400)
        self.assertEqual(invalid_res.get_json()["error_category"], "invalid_request")

        app_missing = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            chat_service=_RecordingChatService(
                raise_err=VisionNotConfiguredError("Missing GEMINI_API_KEY")
            ),
        )
        missing_res = app_missing.test_client().post(
            "/api/chat/message",
            json={"flower": "rose", "disease_name": "Black Spot", "message": "hii"},
        )
        self.assertEqual(missing_res.status_code, 503)
        self.assertEqual(missing_res.get_json()["error_category"], "missing_key")

        # Ensure failed AI calls did not leave an orphan session in SQLite
        self.assertEqual(len(self.chat_db.list_sessions()), 0)


if __name__ == "__main__":
    unittest.main()
