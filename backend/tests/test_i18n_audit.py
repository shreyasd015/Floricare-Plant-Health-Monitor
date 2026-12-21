from __future__ import annotations

import contextlib
import gc
import json
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.app import create_app
from backend.services.chat_ai import FloriCareChatService
from backend.services.chat_db import TRANSLATION_CACHE_VERSION, ChatDatabase
from backend.services.report_translator import (
    GLUED_ASCII_IN_INDIC_RE,
    ReportTranslatorService,
)

I18N_AUDIT_JS = r"""
import { en } from './frontend/src/i18n/en.js';
import { hi } from './frontend/src/i18n/hi.js';
import { kn } from './frontend/src/i18n/kn.js';
import { mr } from './frontend/src/i18n/mr.js';

const ARGS_BY_LANG = {
  en: ['Rose', 'Black Spot', 'JPEG', 800, 600, 'RGB', 'Gemini', 2026, 2, 6, 2000],
  hi: ['गुलाब', 'काला धब्बा', 'जेपीईजी', 800, 600, 'आरजीबी', 'जेमिनी', 2026, 2, 6, 2000],
  kn: ['ಗುಲಾಬಿ', 'ಕಪ್ಪು ಚುಕ್ಕೆ', 'ಜೆಪಿಇಜಿ', 800, 600, 'ಆರ್‌ಜಿಬಿ', 'ಜೆಮಿನಿ', 2026, 2, 6, 2000],
  mr: ['गुलाब', 'काळा ठिपका', 'जेपीईजी', 800, 600, 'आरजीबी', 'जेमिनी', 2026, 2, 6, 2000],
};

const BIO_OPT_BY_LANG = {
  en: 'Trichoderma',
  hi: 'ट्राइकोडर्मा',
  kn: 'ಟ್ರೈಕೋಡರ್ಮಾ',
  mr: 'ट्रायकोडर्मा',
};

function callFnForKey(fn, key, langCode) {
  const [flower, disease, fmt, w, h, colorMode, engine, year, done, total, maxChars] = ARGS_BY_LANG[langCode];
  if (key.endsWith('copyright')) return String(fn(year));
  if (key.endsWith('lowResolution')) return String(fn(w, h));
  if (key.endsWith('catalogCountBadge') || key.endsWith('refBarText')) return String(fn(total));
  if (key.endsWith('checklistProgress')) return String(fn(done, total));
  if (key.endsWith('printImageMeta')) return String(fn(fmt, w, h));
  if (key.endsWith('uploadedMeta')) return String(fn(fmt, w, h, colorMode));
  if (key.endsWith('printEngine') || key.endsWith('engineTooltip')) return String(fn(engine));
  if (key.endsWith('symptomsLead')) return String(fn(flower, disease));
  if (key.endsWith('welcomeHeading')) return String(fn(disease, flower));
  if (key.endsWith('inputPlaceholder')) return String(fn(disease));
  if (key.endsWith('tooLongError')) return String(fn(maxChars));
  if (key.endsWith('messagesCount')) return String(fn(done));
  if (key.endsWith('planLoggedCount')) return String(fn(done));
  if (key.endsWith('progressText')) return String(fn(done, total));
  if (key.endsWith('glanceDoNowMeta') || key.endsWith('glanceBioMeta') || key.endsWith('trackingDayBadge')) return String(fn(done));
  if (key.endsWith('bioScriptTemplate')) return String(fn(flower, disease, BIO_OPT_BY_LANG[langCode]));
  if (key.endsWith('shopScriptTemplate') || key.endsWith('nurseryScriptTemplate') || key.endsWith('searchCareTitle')) return String(fn(flower, disease));
  if (key.endsWith('searchOrganicTitle')) return String(fn(flower));
  if (key.endsWith('logButton')) return String(fn(done));
  if (key.endsWith('hourBlockBadge')) return String(fn(done));
  if (
    key.endsWith('deleteSelectedBtn') ||
    key.endsWith('deleteSelectedConfirmPrompt') ||
    key.endsWith('clearFilteredOption') ||
    key.endsWith('clearMissingPhotoOption') ||
    key.endsWith('clearFilteredConfirm') ||
    key.endsWith('clearMissingPhotoConfirm') ||
    key.endsWith('clearAllConfirm') ||
    key.endsWith('showMoreBtn')
  ) return String(fn(done));
  if (key.endsWith('FLOWER_MISMATCH')) return String(fn(flower, disease));
  if (key.endsWith('deleteAria')) return String(fn(`${flower} — ${disease}`));
  if (fn.length >= 2) return String(fn(flower, disease));
  return String(fn(flower));
}

function flatten(obj, langCode, prefix = '', out = {}) {
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const k = `${prefix}[${idx}]`;
      if (item && typeof item === 'object') {
        flatten(item, langCode, k, out);
      } else {
        out[k] = { type: typeof item, value: String(item ?? '') };
      }
    });
    return out;
  }
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof val === 'function') {
      out[path] = { type: 'function', arity: val.length, value: callFnForKey(val, path, langCode) };
    } else if (Array.isArray(val) || (val && typeof val === 'object')) {
      flatten(val, langCode, path, out);
    } else {
      out[path] = { type: typeof val, value: String(val ?? '') };
    }
  }
  return out;
}

const dicts = { en, hi, kn, mr };
const result = {};
for (const [code, dict] of Object.entries(dicts)) {
  result[code] = flatten(dict, code);
}
console.log(JSON.stringify(result));
"""


class _StubPredictor:
    is_ready = False

    def load(self):
        return False


class _StubVision:
    is_configured = True

    def status(self):
        return {"ready": True, "framework": "google-genai · stub", "message": "Stub"}


class I18nAuditTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "test_i18n.db"
        self.chat_db = ChatDatabase(self.db_path)

    def tearDown(self) -> None:
        self.chat_db = None
        gc.collect()
        self.tmp.cleanup()

    def test_frontend_i18n_dictionaries_complete_and_pure_script(self):
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", I18N_AUDIT_JS],
            cwd=str(ROOT_DIR),
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        flattened = json.loads(proc.stdout)
        en_keys = set(flattened["en"].keys())

        latin_re = re.compile(r"[A-Za-z]{2,}")
        allowlist_re = re.compile(
            r"https?://\S+|\b(?:YouTube|UN|FAO|ICAR|KVK|KCC|FloriCare|ppqs\.gov\.in|icardfr\.in|iihr\.res\.in)\b"
        )

        for code in ("en", "hi", "kn", "mr"):
            keys = set(flattened[code].keys())
            missing = en_keys - keys
            extra = keys - en_keys
            self.assertEqual(
                missing,
                set(),
                f"Dictionary '{code}' is missing keys: {sorted(missing)}",
            )
            self.assertEqual(
                extra,
                set(),
                f"Dictionary '{code}' has unexpected keys: {sorted(extra)}",
            )

            for key_path, entry in flattened[code].items():
                if key_path.endswith(".id"):
                    continue
                val = entry["value"].strip()
                self.assertTrue(val, f"Empty translation for {code}.{key_path}")
                self.assertEqual(
                    entry["type"],
                    flattened["en"][key_path]["type"],
                    f"Type mismatch at {code}.{key_path}",
                )
                if code != "en":
                    cleaned_val = allowlist_re.sub("", val)
                    self.assertIsNone(
                        latin_re.search(cleaned_val),
                        f"Latin text leaked into {code}.{key_path}: {val!r}",
                    )
                    self.assertIsNone(
                        GLUED_ASCII_IN_INDIC_RE.search(val),
                        f"Corrupted glued ASCII token in {code}.{key_path}: {val!r}",
                    )

    def test_backend_leak_detector_catches_all_mixed_and_corrupted_tokens(self):
        corrupted_payload = {
            "disease": "ಪೌಡರಿ ಮಿಲ್ಡ್ಯೂ (Powdery Mildew)",
            "scientific_name": "Erysiphe cichoracearum",
            "overview_details": {
                "causal_agent": "ಬ್ಯಾಸಿಲಸ್ ಸಬ್ಟಿಲಿಸ್ (Bacillus subtilis)",
                "spread_mechanism": "ಸೋಂಕಿತ ಎಲೆ ಸುರುಳಿಯಾun:ೊಳ್ಳುವುದು",
            },
            "treatment_details": {
                "immediate_actions": ["ಎಚ್ಚರಿಕೆ ಚಿಹ್ನೆಗಳು (Red Flags)"],
            },
            "prevention_details": {
                "watering_practices": "ಬೆಳಗ್ಗೆ 18–26°C ನಲ್ಲಿ ಬೇರಿಗೆ ನೀರು ಹಾಕಿ.",
            },
            "references": [
                {
                    "title": "ಅಧಿಕೃತ ಕೃಷಿ ಮಾರ್ಗದರ್ಶಿ",
                    "source": "ಭಾರತೀಯ ಕೃಷಿ ಅನುಸಂಧಾನ ಪರಿಷತ್",
                    "url": "https://example.org/rose-guide",
                }
            ],
        }

        leaks = ReportTranslatorService.find_script_leaks(corrupted_payload)
        self.assertIn("disease", leaks)
        self.assertIn("scientific_name", leaks)
        self.assertIn("overview_details.causal_agent", leaks)
        self.assertIn("overview_details.spread_mechanism", leaks)
        self.assertIn("treatment_details.immediate_actions.0", leaks)
        # Valid Indic text with temperature & URL field must NOT trigger false alarms
        self.assertNotIn("prevention_details.watering_practices", leaks)
        self.assertNotIn("references.0.title", leaks)
        self.assertNotIn("references.0.url", leaks)

    def test_targeted_cleanup_fixes_leaks_and_cache_skips_dirty_payloads(self):
        svc = ReportTranslatorService(api_key="stub-key")
        fake_client = mock.MagicMock()
        fake_client.interactions.sdk_configuration = SimpleNamespace(
            retry_config=SimpleNamespace(strategy="default", max_retries=2, retry_connection_errors=True)
        )

        # Pass 1 leaks English parenthetical & corrupted token; Pass 2 cleans both
        first_resp = SimpleNamespace(
            output_text=json.dumps({
                "disease": "ಪೌಡರಿ ಮಿಲ್ಡ್ಯೂ (Powdery Mildew)",
                "description": "ಎಲೆಗಳ ಮೇಲೆ ಬಿಳಿ ಪುಡಿ ಕಾಣಿಸುತ್ತದೆ ಮತ್ತು ಸುರುಳಿಯಾun:ೊಳ್ಳುವುದು.",
            }, ensure_ascii=False)
        )
        cleanup_resp = SimpleNamespace(
            output_text=json.dumps({
                "disease": "ಬೂದು ರೋಗ",
                "description": "ಎಲೆಗಳ ಮೇಲೆ ಬಿಳಿ ಪುಡಿ ಕಾಣಿಸುತ್ತದೆ ಮತ್ತು ಎಲೆಗಳು ಸುರುಳಿಯಾಗುತ್ತವೆ.",
            }, ensure_ascii=False)
        )
        fake_client.interactions.create.side_effect = [first_resp, cleanup_resp]

        with mock.patch("backend.services.report_translator.genai.Client", return_value=fake_client):
            translated = svc.translate_report(
                {
                    "disease": "Powdery Mildew",
                    "description": "White powder appears on leaves and leaves curl.",
                },
                "kn",
            )

        self.assertEqual(fake_client.interactions.create.call_count, 2)
        self.assertEqual(translated["disease"], "ಬೂದು ರೋಗ")
        self.assertEqual(
            ReportTranslatorService.find_script_leaks(translated),
            {},
        )

        # When leaks remain even after cleanup, /api/disease/translate must NOT save them to SQLite cache
        dirty_translator = mock.MagicMock()
        dirty_translator.translate_report.return_value = {
            "disease": "ಬೂದು ರೋಗ (Powdery Mildew)",
            "description": "ಶುದ್ಧ ವಿವರಣೆ",
        }
        dirty_translator.find_script_leaks.side_effect = ReportTranslatorService.find_script_leaks

        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            translator_service=dirty_translator,
        )
        res = app.test_client().post(
            "/api/disease/translate",
            json={
                "report_id": "rep-dirty-1",
                "language": "kn",
                "report": {"flower": "Rose", "disease": "Powdery Mildew", "description": "White powder."},
            },
        )
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(self.chat_db.get_cached_translation("rep-dirty-1", "kn"))

    def test_cache_version_v3_purges_stale_translations_without_touching_chats_or_checklists(self):
        sess = self.chat_db.create_session(
            flower="Rose",
            disease_name="Black Spot",
            detection_context={"flower": "Rose", "disease": "Black Spot"},
        )
        self.chat_db.add_message(sess["id"], "user", "What should I do?")
        self.chat_db.set_checklist_item("rep-keep-1", "treat.immediate_actions.0", True)

        # Inject stale translation rows (both v1 and v3_pure_script_fix) and close handle explicitly
        with contextlib.closing(sqlite3.connect(str(self.db_path))) as conn:
            for stale_ver in ("v1", "v3_pure_script_fix"):
                conn.execute(
                    """
                    INSERT INTO report_translations (report_id, language, cache_version, translated_json, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        f"rep-stale-{stale_ver}",
                        "kn",
                        stale_ver,
                        json.dumps({"disease": "ಸುರುಳಿಯಾun:ೊಳ್ಳುವುದು"}, ensure_ascii=False),
                        "2026-12-01T00:00:00Z",
                    ),
                )
            conn.commit()

        reopened = ChatDatabase(self.db_path)
        for stale_ver in ("v1", "v3_pure_script_fix"):
            self.assertIsNone(
                reopened.get_cached_translation(
                    f"rep-stale-{stale_ver}",
                    "kn",
                    cache_version=TRANSLATION_CACHE_VERSION,
                )
            )
        loaded_sess = reopened.get_session(sess["id"])
        self.assertIsNotNone(loaded_sess)
        self.assertEqual(len(loaded_sess["messages"]), 1)
        self.assertEqual(
            reopened.get_checklist_progress("rep-keep-1"),
            {"treat.immediate_actions.0": True},
        )

    def test_chat_system_instruction_enforces_pure_target_script(self):
        chat_svc = FloriCareChatService()
        for lang_code, script_keyword in (
            ("kn", "ONLY Kannada script"),
            ("hi", "ONLY Devanagari script"),
            ("mr", "ONLY Devanagari script"),
        ):
            prompt = chat_svc._build_system_instruction(
                flower="Rose",
                disease_name="Black Spot",
                detection_context={},
                language=lang_code,
            )
            self.assertIn(script_keyword, prompt)
            self.assertIn("Do NOT include English words in parentheses", prompt)

    def test_disease_list_endpoint_supports_localized_catalog(self):
        stub_translator = mock.MagicMock()
        stub_translator.translate_catalog_list.return_value = {
            "flower": "ಗುಲಾಬಿ",
            "scientific_name": "ರೋಸಾ ಹೈಬ್ರಿಡಾ",
            "diseases": [
                {
                    "name": "ಕಪ್ಪು ಚುಕ್ಕೆ ರೋಗ",
                    "scientific_name": "ಡಿಪ್ಲೋಕಾರ್ಪಾನ್ ರೋಸೇ",
                    "category": "ಶಿಲೀಂಧ್ರ",
                    "severity": "ಮಧ್ಯಮ",
                    "description": "ಎಲೆಗಳ ಮೇಲೆ ಕಪ್ಪು ಚುಕ್ಕೆಗಳು ಕಾಣಿಸುತ್ತವೆ.",
                }
            ],
        }
        stub_translator.find_script_leaks.return_value = {}

        app = create_app(
            predictor=_StubPredictor(),
            vision_service=_StubVision(),
            chat_db=self.chat_db,
            translator_service=stub_translator,
        )
        client = app.test_client()

        first = client.get("/api/disease/list/rose?lang=kn")
        self.assertEqual(first.status_code, 200)
        body = first.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["language"], "kn")
        self.assertEqual(body["diseases"][0]["disease_key"], "Black Spot")
        self.assertEqual(body["diseases"][0]["name"], "ಕಪ್ಪು ಚುಕ್ಕೆ ರೋಗ")
        self.assertEqual(stub_translator.translate_catalog_list.call_count, 1)

        # Second call hits SQLite cache without invoking translator again
        second = client.get("/api/disease/list/rose?lang=kn")
        self.assertEqual(second.status_code, 200)
        self.assertEqual(stub_translator.translate_catalog_list.call_count, 1)


if __name__ == "__main__":
    unittest.main()
