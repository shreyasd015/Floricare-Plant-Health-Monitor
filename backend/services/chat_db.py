"""SQLite persistence layer for FloriCare context-aware disease chat sessions."""

from __future__ import annotations

import json
import logging
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterator

from PIL import Image

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "floricare.db"
DEFAULT_THUMBNAILS_DIR = Path(__file__).resolve().parent.parent / "data" / "thumbnails"
TRANSLATION_CACHE_VERSION = "v8_clean_observed_note"
THUMBNAIL_MAX_DIM = 320
MAX_PLANT_LABEL_LEN = 80
_SAFE_REPORT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,128}$")
_SAFE_THUMB_FILENAME_RE = re.compile(r"^[A-Za-z0-9_-]{4,128}\.jpg$")
_UNSET = object()
_db_logger = logging.getLogger("floricare.db")

_SEVERITY_RANK = {
    "healthy": 0.0,
    "routine care": 0.0,
    "low": 1.0,
    "low to moderate": 1.5,
    "moderate": 2.0,
    "medium": 2.0,
    "moderate to high": 2.5,
    "high": 3.0,
    "severe": 3.5,
    "critical": 4.0,
}


class ChatDatabaseError(RuntimeError):
    """Raised when a SQLite chat persistence operation fails."""


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class ChatDatabase:
    """Manages persistent chat sessions and message history in SQLite."""

    def __init__(
        self,
        db_path: Path | str | None = None,
        thumbnails_dir: Path | str | None = None,
    ) -> None:
        self.db_path = Path(db_path) if db_path else DEFAULT_DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        if thumbnails_dir is not None:
            self.thumbnails_dir = Path(thumbnails_dir)
        elif db_path is not None:
            self.thumbnails_dir = self.db_path.parent / "thumbnails"
        else:
            self.thumbnails_dir = DEFAULT_THUMBNAILS_DIR
        self.thumbnails_dir.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn: sqlite3.Connection | None = None
        try:
            conn = sqlite3.connect(str(self.db_path), timeout=10.0)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA foreign_keys = ON;")
            conn.execute("PRAGMA journal_mode = WAL;")
            yield conn
            conn.commit()
        except sqlite3.Error as exc:
            if conn is not None:
                conn.rollback()
            raise ChatDatabaseError(f"Database operation failed: {exc}") from exc
        finally:
            if conn is not None:
                conn.close()

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS chat_sessions (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    flower TEXT NOT NULL,
                    disease_name TEXT NOT NULL,
                    detection_context_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS chat_messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_chat_sessions_updated_at
                    ON chat_sessions (updated_at DESC);

                CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id
                    ON chat_messages (session_id, id ASC);

                CREATE TABLE IF NOT EXISTS checklist_progress (
                    report_id TEXT NOT NULL,
                    item_key TEXT NOT NULL,
                    checked INTEGER NOT NULL CHECK (checked IN (0, 1)),
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (report_id, item_key)
                );

                CREATE TABLE IF NOT EXISTS report_translations (
                    report_id TEXT NOT NULL,
                    language TEXT NOT NULL,
                    cache_version TEXT NOT NULL DEFAULT 'v5_brick25_workbench',
                    translated_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    PRIMARY KEY (report_id, language)
                );

                CREATE TABLE IF NOT EXISTS treatment_plans (
                    id TEXT PRIMARY KEY,
                    report_id TEXT NOT NULL UNIQUE,
                    flower TEXT NOT NULL,
                    disease_name TEXT NOT NULL,
                    setup_type TEXT NOT NULL DEFAULT 'polyhouse',
                    spread_level TEXT NOT NULL DEFAULT 'spreading',
                    started_at TEXT NOT NULL,
                    next_review_date TEXT NOT NULL,
                    repeat_interval_days INTEGER NOT NULL DEFAULT 7,
                    status TEXT NOT NULL DEFAULT 'active'
                );

                CREATE TABLE IF NOT EXISTS treatment_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    plan_id TEXT NOT NULL,
                    action_tier TEXT NOT NULL CHECK (action_tier IN ('cultural', 'biological', 'chemical')),
                    item_name TEXT NOT NULL,
                    frac_group TEXT,
                    performed_at TEXT NOT NULL,
                    notes TEXT NOT NULL DEFAULT '',
                    FOREIGN KEY (plan_id) REFERENCES treatment_plans(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_treatment_logs_plan_id
                    ON treatment_logs (plan_id, performed_at DESC, id DESC);

                CREATE TABLE IF NOT EXISTS scan_history (
                    report_id TEXT PRIMARY KEY,
                    flower TEXT NOT NULL,
                    condition_id TEXT NOT NULL DEFAULT '',
                    condition_name TEXT NOT NULL,
                    is_healthy INTEGER NOT NULL DEFAULT 0,
                    is_inconclusive INTEGER NOT NULL DEFAULT 0,
                    severity TEXT NOT NULL DEFAULT 'Moderate',
                    visual_certainty TEXT NOT NULL DEFAULT '',
                    observed_visual_clues_json TEXT NOT NULL DEFAULT '[]',
                    observed_summary TEXT NOT NULL DEFAULT '',
                    possible_lookalikes_json TEXT NOT NULL DEFAULT '[]',
                    quick_checks_json TEXT NOT NULL DEFAULT '[]',
                    retake_tip TEXT NOT NULL DEFAULT '',
                    full_report_json TEXT NOT NULL,
                    thumbnail_ref TEXT NOT NULL DEFAULT '',
                    checklist_total INTEGER NOT NULL DEFAULT 0,
                    plant_label TEXT,
                    is_pinned INTEGER NOT NULL DEFAULT 0,
                    image_hash TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_scan_history_created_at
                    ON scan_history (created_at DESC);

                CREATE INDEX IF NOT EXISTS idx_scan_history_flower
                    ON scan_history (LOWER(flower), created_at DESC);
                """
            )
            cols = {
                row["name"]
                for row in conn.execute("PRAGMA table_info(report_translations)").fetchall()
            }
            if "cache_version" not in cols:
                conn.execute(
                    "ALTER TABLE report_translations ADD COLUMN cache_version TEXT NOT NULL DEFAULT 'v1'"
                )

            scan_cols = {
                row["name"]
                for row in conn.execute("PRAGMA table_info(scan_history)").fetchall()
            }
            optional_scan_migrations = {
                "condition_id": "TEXT NOT NULL DEFAULT ''",
                "is_inconclusive": "INTEGER NOT NULL DEFAULT 0",
                "visual_certainty": "TEXT NOT NULL DEFAULT ''",
                "observed_visual_clues_json": "TEXT NOT NULL DEFAULT '[]'",
                "observed_summary": "TEXT NOT NULL DEFAULT ''",
                "possible_lookalikes_json": "TEXT NOT NULL DEFAULT '[]'",
                "quick_checks_json": "TEXT NOT NULL DEFAULT '[]'",
                "retake_tip": "TEXT NOT NULL DEFAULT ''",
                "thumbnail_ref": "TEXT NOT NULL DEFAULT ''",
                "checklist_total": "INTEGER NOT NULL DEFAULT 0",
                "plant_label": "TEXT",
                "is_pinned": "INTEGER NOT NULL DEFAULT 0",
                "image_hash": "TEXT",
            }
            for col_name, col_def in optional_scan_migrations.items():
                if col_name not in scan_cols:
                    conn.execute(f"ALTER TABLE scan_history ADD COLUMN {col_name} {col_def}")

            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_scan_history_hash ON scan_history (image_hash)"
            )

            # Invalidate only stale/mixed-script translation rows; preserve chats, checklists, & scans
            conn.execute(
                "DELETE FROM report_translations WHERE cache_version != ?",
                (TRANSLATION_CACHE_VERSION,),
            )

    @staticmethod
    def _deserialize_session(row: sqlite3.Row) -> dict[str, Any]:
        raw_ctx = row["detection_context_json"] or "{}"
        try:
            context_obj = json.loads(raw_ctx)
        except json.JSONDecodeError:
            context_obj = {}

        return {
            "id": row["id"],
            "title": row["title"],
            "flower": row["flower"],
            "disease_name": row["disease_name"],
            "detection_context": context_obj,
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    @staticmethod
    def _deserialize_message(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "session_id": row["session_id"],
            "role": row["role"],
            "content": row["content"],
            "created_at": row["created_at"],
        }

    def create_session(
        self,
        flower: str,
        disease_name: str,
        detection_context: dict[str, Any] | None = None,
        title: str | None = None,
    ) -> dict[str, Any]:
        session_id = str(uuid.uuid4())
        now = _utc_now_iso()
        session_title = (title or f"{flower} — {disease_name}").strip()
        ctx_json = json.dumps(detection_context or {}, ensure_ascii=False)

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO chat_sessions (
                    id, title, flower, disease_name, detection_context_json, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (session_id, session_title, flower, disease_name, ctx_json, now, now),
            )
            row = conn.execute(
                "SELECT * FROM chat_sessions WHERE id = ?", (session_id,)
            ).fetchone()

        assert row is not None
        return self._deserialize_session(row)

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            session_row = conn.execute(
                "SELECT * FROM chat_sessions WHERE id = ?", (session_id,)
            ).fetchone()
            if session_row is None:
                return None

            message_rows = conn.execute(
                """
                SELECT * FROM chat_messages
                WHERE session_id = ?
                ORDER BY id ASC
                """,
                (session_id,),
            ).fetchall()

        session = self._deserialize_session(session_row)
        session["messages"] = [self._deserialize_message(r) for r in message_rows]
        return session

    def list_sessions(
        self,
        query: str | None = None,
        flower: str | None = None,
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []

        if flower:
            clauses.append("LOWER(s.flower) = LOWER(?)")
            params.append(flower.strip())

        if query:
            pattern = f"%{query.strip()}%"
            clauses.append(
                "(s.title LIKE ? OR s.disease_name LIKE ? OR s.flower LIKE ? "
                "OR EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = s.id AND m.content LIKE ?))"
            )
            params.extend([pattern, pattern, pattern, pattern])

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        sql = f"""
            SELECT
                s.*,
                (SELECT COUNT(*) FROM chat_messages m WHERE m.session_id = s.id) AS message_count,
                (SELECT m.content FROM chat_messages m WHERE m.session_id = s.id ORDER BY m.id DESC LIMIT 1) AS last_message
            FROM chat_sessions s
            {where_sql}
            ORDER BY s.updated_at DESC, s.rowid DESC
            LIMIT ?
        """
        params.append(max(1, min(limit, 100)))

        with self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()

        results: list[dict[str, Any]] = []
        for row in rows:
            item = self._deserialize_session(row)
            item["message_count"] = int(row["message_count"] or 0)
            item["last_message"] = row["last_message"] or ""
            results.append(item)
        return results

    def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
    ) -> dict[str, Any]:
        if role not in {"user", "assistant"}:
            raise ValueError("Message role must be 'user' or 'assistant'.")

        now = _utc_now_iso()
        with self._connect() as conn:
            exists = conn.execute(
                "SELECT 1 FROM chat_sessions WHERE id = ?", (session_id,)
            ).fetchone()
            if exists is None:
                raise ChatDatabaseError(f"Chat session '{session_id}' does not exist.")

            cursor = conn.execute(
                """
                INSERT INTO chat_messages (session_id, role, content, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (session_id, role, content, now),
            )
            conn.execute(
                "UPDATE chat_sessions SET updated_at = ? WHERE id = ?",
                (now, session_id),
            )
            row = conn.execute(
                "SELECT * FROM chat_messages WHERE id = ?", (cursor.lastrowid,)
            ).fetchone()

        assert row is not None
        return self._deserialize_message(row)

    def delete_session(self, session_id: str) -> bool:
        with self._connect() as conn:
            cursor = conn.execute(
                "DELETE FROM chat_sessions WHERE id = ?", (session_id,)
            )
            return cursor.rowcount > 0

    def get_checklist_progress(self, report_id: str) -> dict[str, bool]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT item_key, checked FROM checklist_progress WHERE report_id = ?",
                (report_id,),
            ).fetchall()
        return {row["item_key"]: bool(row["checked"]) for row in rows}

    def set_checklist_item(
        self, report_id: str, item_key: str, checked: bool
    ) -> dict[str, Any]:
        now = _utc_now_iso()
        flag = 1 if checked else 0
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO checklist_progress (report_id, item_key, checked, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(report_id, item_key)
                DO UPDATE SET checked = excluded.checked, updated_at = excluded.updated_at
                """,
                (report_id, item_key, flag, now),
            )
        return {
            "report_id": report_id,
            "item_key": item_key,
            "checked": bool(flag),
            "updated_at": now,
        }

    def get_cached_translation(
        self,
        report_id: str,
        language: str,
        cache_version: str = TRANSLATION_CACHE_VERSION,
    ) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT translated_json, created_at FROM report_translations "
                "WHERE report_id = ? AND language = ? AND cache_version = ?",
                (report_id, language, cache_version),
            ).fetchone()
        if row is None:
            return None
        try:
            payload = json.loads(row["translated_json"])
        except json.JSONDecodeError:
            return None
        return {
            "translated_report": payload,
            "created_at": row["created_at"],
            "cache_version": cache_version,
        }

    def save_cached_translation(
        self,
        report_id: str,
        language: str,
        translated_report: dict[str, Any],
        cache_version: str = TRANSLATION_CACHE_VERSION,
    ) -> None:
        now = _utc_now_iso()
        serialized = json.dumps(translated_report, ensure_ascii=False)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO report_translations (report_id, language, cache_version, translated_json, created_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(report_id, language)
                DO UPDATE SET
                    cache_version = excluded.cache_version,
                    translated_json = excluded.translated_json,
                    created_at = excluded.created_at
                """,
                (report_id, language, cache_version, serialized, now),
            )

    @staticmethod
    def _deserialize_treatment_plan(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "report_id": row["report_id"],
            "flower": row["flower"],
            "disease_name": row["disease_name"],
            "setup_type": row["setup_type"],
            "spread_level": row["spread_level"],
            "started_at": row["started_at"],
            "next_review_date": row["next_review_date"],
            "repeat_interval_days": int(row["repeat_interval_days"]),
            "status": row["status"],
        }

    @staticmethod
    def _deserialize_treatment_log(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": int(row["id"]),
            "plan_id": row["plan_id"],
            "action_tier": row["action_tier"],
            "item_name": row["item_name"],
            "frac_group": row["frac_group"],
            "performed_at": row["performed_at"],
            "notes": row["notes"] or "",
        }

    def create_or_resume_treatment_plan(
        self,
        *,
        report_id: str,
        flower: str,
        disease_name: str,
        setup_type: str = "polyhouse",
        spread_level: str = "spreading",
        repeat_interval_days: int = 7,
    ) -> dict[str, Any]:
        clean_interval = max(7, min(14, int(repeat_interval_days or 7)))
        now_dt = datetime.now(timezone.utc)
        started_at = now_dt.strftime("%Y-%m-%d")
        next_review = (now_dt + timedelta(days=clean_interval)).strftime("%Y-%m-%d")
        plan_id = str(uuid.uuid4())

        with self._connect() as conn:
            existing = conn.execute(
                "SELECT * FROM treatment_plans WHERE report_id = ?", (report_id,)
            ).fetchone()
            if existing is None:
                conn.execute(
                    """
                    INSERT INTO treatment_plans (
                        id, report_id, flower, disease_name, setup_type,
                        spread_level, started_at, next_review_date,
                        repeat_interval_days, status
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
                    """,
                    (
                        plan_id,
                        report_id,
                        flower.strip(),
                        disease_name.strip(),
                        setup_type.strip(),
                        spread_level.strip(),
                        started_at,
                        next_review,
                        clean_interval,
                    ),
                )
            else:
                conn.execute(
                    """
                    UPDATE treatment_plans
                    SET setup_type = ?, spread_level = ?
                    WHERE report_id = ?
                    """,
                    (setup_type.strip(), spread_level.strip(), report_id),
                )

        bundle = self.get_treatment_plan_by_report(report_id)
        assert bundle is not None
        return bundle

    def get_treatment_plan_by_report(self, report_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            plan_row = conn.execute(
                "SELECT * FROM treatment_plans WHERE report_id = ?", (report_id,)
            ).fetchone()
            if plan_row is None:
                return None

            log_rows = conn.execute(
                """
                SELECT * FROM treatment_logs
                WHERE plan_id = ?
                ORDER BY performed_at ASC, id ASC
                """,
                (plan_row["id"],),
            ).fetchall()

            last_chem_row = conn.execute(
                """
                SELECT frac_group FROM treatment_logs
                WHERE plan_id = ? AND action_tier = 'chemical'
                  AND frac_group IS NOT NULL AND TRIM(frac_group) != ''
                ORDER BY performed_at DESC, id DESC
                LIMIT 1
                """,
                (plan_row["id"],),
            ).fetchone()

        return {
            "plan": self._deserialize_treatment_plan(plan_row),
            "logs": [self._deserialize_treatment_log(r) for r in log_rows],
            "last_chemical_frac": last_chem_row["frac_group"] if last_chem_row else None,
        }

    def get_latest_treatment_log(self, report_id: str) -> dict[str, Any] | None:
        if not report_id:
            return None
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT l.*
                FROM treatment_logs l
                JOIN treatment_plans p ON p.id = l.plan_id
                WHERE p.report_id = ?
                ORDER BY l.performed_at DESC, l.id DESC
                LIMIT 1
                """,
                (report_id,),
            ).fetchone()
        return self._deserialize_treatment_log(row) if row is not None else None

    def add_treatment_log(
        self,
        *,
        report_id: str,
        action_tier: str,
        item_name: str,
        frac_group: str | None = None,
        performed_at: str | None = None,
        notes: str = "",
    ) -> dict[str, Any]:
        tier = action_tier.strip().lower()
        if tier not in {"cultural", "biological", "chemical"}:
            raise ValueError("action_tier must be cultural, biological, or chemical.")

        clean_date = (performed_at or "").strip() or datetime.now(timezone.utc).strftime("%Y-%m-%d")
        clean_frac = (frac_group or "").strip() or None

        with self._connect() as conn:
            plan_row = conn.execute(
                "SELECT id FROM treatment_plans WHERE report_id = ?", (report_id,)
            ).fetchone()
            if plan_row is None:
                raise ChatDatabaseError(
                    f"No active treatment plan found for report '{report_id}'."
                )

            cursor = conn.execute(
                """
                INSERT INTO treatment_logs (plan_id, action_tier, item_name, frac_group, performed_at, notes)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    plan_row["id"],
                    tier,
                    item_name.strip(),
                    clean_frac,
                    clean_date,
                    (notes or "").strip(),
                ),
            )
            inserted = conn.execute(
                "SELECT * FROM treatment_logs WHERE id = ?", (cursor.lastrowid,)
            ).fetchone()

        bundle = self.get_treatment_plan_by_report(report_id)
        assert bundle is not None and inserted is not None
        return {
            "log": self._deserialize_treatment_log(inserted),
            **bundle,
        }

    def delete_treatment_log(self, log_id: int) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT l.id, p.report_id
                FROM treatment_logs l
                JOIN treatment_plans p ON p.id = l.plan_id
                WHERE l.id = ?
                """,
                (log_id,),
            ).fetchone()
            if row is None:
                return None

            report_id = row["report_id"]
            conn.execute("DELETE FROM treatment_logs WHERE id = ?", (log_id,))

        bundle = self.get_treatment_plan_by_report(report_id)
        return {
            "deleted": True,
            "report_id": report_id,
            **(bundle or {"plan": None, "logs": [], "last_chemical_frac": None}),
        }

    # --- Scan History & Follow-up Compare ---

    @staticmethod
    def _parse_json_list(raw: str | None) -> list[str]:
        if not raw:
            return []
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            return []
        if not isinstance(parsed, list):
            return []
        return [str(x).strip() for x in parsed if str(x).strip()]

    @staticmethod
    def _parse_iso_dt(value: str | None) -> datetime | None:
        if not value:
            return None
        try:
            clean = value.strip().replace("Z", "+00:00")
            dt = datetime.fromisoformat(clean)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt
        except ValueError:
            return None

    @staticmethod
    def _severity_score(severity: str | None, *, is_healthy: bool = False) -> float | None:
        if is_healthy:
            return 0.0
        clean = (severity or "").strip().lower()
        if not clean or clean in {"uncertain", "needs closer look", "inconclusive"}:
            return None
        if clean in _SEVERITY_RANK:
            return _SEVERITY_RANK[clean]
        if "moderate" in clean and "high" in clean:
            return 2.5
        if "moderate" in clean or "medium" in clean:
            return 2.0
        if "high" in clean or "severe" in clean:
            return 3.0
        if "low" in clean:
            return 1.0
        return None

    def _resolve_safe_thumb_path(self, ref: str | None) -> Path | None:
        clean = (ref or "").strip()
        if not clean or not _SAFE_THUMB_FILENAME_RE.match(clean):
            return None
        base_dir = self.thumbnails_dir.resolve()
        candidate = (base_dir / clean).resolve()
        try:
            candidate.relative_to(base_dir)
        except ValueError:
            return None
        return candidate

    def _save_thumbnail_image(self, report_id: str, pil_image: Image.Image) -> str:
        safe_stem = report_id if _SAFE_REPORT_ID_RE.match(report_id) else str(uuid.uuid4())
        filename = f"{safe_stem}.jpg"
        dest = self._resolve_safe_thumb_path(filename)
        if dest is None:
            return ""
        rgb = pil_image.convert("RGB")
        rgb.thumbnail((THUMBNAIL_MAX_DIM, THUMBNAIL_MAX_DIM), Image.Resampling.LANCZOS)
        rgb.save(dest, format="JPEG", quality=78, optimize=True)
        return filename

    def _row_has_photo(self, row: sqlite3.Row) -> bool:
        thumb_ref = (row["thumbnail_ref"] or "").strip()
        thumb_path = self._resolve_safe_thumb_path(thumb_ref)
        return bool(thumb_path is not None and thumb_path.is_file())

    def _deserialize_scan_summary(
        self,
        row: sqlite3.Row,
        *,
        checklist_done: int = 0,
        plan_status: str | None = None,
        treatment_logs_count: int = 0,
        next_review_date: str | None = None,
        is_duplicate: bool = False,
    ) -> dict[str, Any]:
        has_thumb = self._row_has_photo(row)
        report_id = row["report_id"]
        keys = set(row.keys())
        pinned_val = bool(row["is_pinned"]) if "is_pinned" in keys else False
        dup_val = bool(row["is_duplicate"]) if "is_duplicate" in keys else bool(is_duplicate)
        raw_label = (row["plant_label"] or "").strip() if "plant_label" in keys else ""
        return {
            "report_id": report_id,
            "flower": row["flower"],
            "condition_id": row["condition_id"] or "",
            "condition_name": row["condition_name"],
            "is_healthy": bool(row["is_healthy"]),
            "is_inconclusive": bool(row["is_inconclusive"]),
            "severity": row["severity"],
            "visual_certainty": row["visual_certainty"] or "",
            "observed_visual_clues": self._parse_json_list(row["observed_visual_clues_json"]),
            "observed_summary": row["observed_summary"] or "",
            "possible_lookalikes": self._parse_json_list(row["possible_lookalikes_json"]),
            "quick_checks": self._parse_json_list(row["quick_checks_json"]),
            "retake_tip": row["retake_tip"] or "",
            "thumbnail_url": f"/api/scans/{report_id}/thumbnail" if has_thumb else None,
            "has_thumbnail": has_thumb,
            "has_photo": has_thumb,
            "checklist_done": int(checklist_done),
            "checklist_total": int(row["checklist_total"] or 0),
            "treatment_plan_status": plan_status,
            "treatment_logs_count": int(treatment_logs_count),
            "next_review_date": next_review_date,
            "plant_label": raw_label,
            "is_pinned": pinned_val,
            "is_duplicate": dup_val,
            "created_at": row["created_at"],
        }

    @staticmethod
    def _escape_like(value: str) -> str:
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")

    @classmethod
    def _build_scan_filter_sql(
        cls,
        *,
        flower: str = "all",
        result_type: str = "all",
        severity: str = "all",
        q: str = "",
        date_from: str = "",
        date_to: str = "",
    ) -> tuple[str, list[Any]]:
        clauses: list[str] = []
        params: list[Any] = []

        clean_flower = (flower or "all").strip().lower()
        if clean_flower in {"rose", "gerbera"}:
            clauses.append("LOWER(s.flower) = ?")
            params.append(clean_flower)

        clean_result_type = (result_type or "all").strip().lower()
        if clean_result_type == "healthy":
            clauses.append("s.is_healthy = 1 AND s.is_inconclusive = 0")
        elif clean_result_type == "diseased":
            clauses.append("s.is_healthy = 0 AND s.is_inconclusive = 0")
        elif clean_result_type == "inconclusive":
            clauses.append("s.is_inconclusive = 1")

        clean_severity = (severity or "all").strip().lower()
        if clean_severity == "high":
            clauses.append(
                "(s.is_healthy = 0 AND s.is_inconclusive = 0 AND "
                "((LOWER(s.severity) LIKE '%high%' AND LOWER(s.severity) NOT LIKE '%moderate%') "
                "OR LOWER(s.severity) LIKE '%severe%' OR LOWER(s.severity) LIKE '%critical%'))"
            )
        elif clean_severity == "moderate":
            clauses.append(
                "(s.is_healthy = 0 AND s.is_inconclusive = 0 AND "
                "(LOWER(s.severity) LIKE '%moderate%' OR LOWER(s.severity) LIKE '%medium%'))"
            )
        elif clean_severity == "low":
            clauses.append(
                "(s.is_inconclusive = 0 AND LOWER(s.severity) LIKE '%low%' "
                "AND LOWER(s.severity) NOT LIKE '%moderate%')"
            )

        clean_q = (q or "").strip().lower()
        if clean_q:
            like_pat = f"%{cls._escape_like(clean_q)}%"
            clauses.append(
                "("
                "LOWER(COALESCE(s.condition_name, '')) LIKE ? ESCAPE '\\' OR "
                "LOWER(COALESCE(s.flower, '')) LIKE ? ESCAPE '\\' OR "
                "LOWER(COALESCE(s.plant_label, '')) LIKE ? ESCAPE '\\' OR "
                "LOWER(COALESCE(s.created_at, '')) LIKE ? ESCAPE '\\'"
                ")"
            )
            params.extend([like_pat, like_pat, like_pat, like_pat])

        clean_from = (date_from or "").strip()
        if clean_from:
            clauses.append("substr(s.created_at, 1, 10) >= ?")
            params.append(clean_from)

        clean_to = (date_to or "").strip()
        if clean_to:
            clauses.append("substr(s.created_at, 1, 10) <= ?")
            params.append(clean_to)

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        return where_sql, params

    @staticmethod
    def _scan_select_fields_sql() -> str:
        return """
            s.*,
            (
                SELECT COUNT(*) FROM checklist_progress cp
                WHERE cp.report_id = s.report_id AND cp.checked = 1
            ) AS checklist_done,
            (
                SELECT tp.status FROM treatment_plans tp
                WHERE tp.report_id = s.report_id
                LIMIT 1
            ) AS treatment_plan_status,
            (
                SELECT tp.next_review_date FROM treatment_plans tp
                WHERE tp.report_id = s.report_id
                LIMIT 1
            ) AS next_review_date,
            (
                SELECT COUNT(*) FROM treatment_logs tl
                JOIN treatment_plans tp2 ON tp2.id = tl.plan_id
                WHERE tp2.report_id = s.report_id
            ) AS treatment_logs_count,
            EXISTS (
                SELECT 1 FROM scan_history s2
                WHERE s2.image_hash IS NOT NULL
                  AND s2.image_hash != ''
                  AND s2.image_hash = s.image_hash
                  AND LOWER(s2.flower) = LOWER(s.flower)
                  AND (
                      s2.created_at < s.created_at
                      OR (s2.created_at = s.created_at AND s2.rowid < s.rowid)
                  )
            ) AS is_duplicate
        """

    def save_scan_record(
        self,
        *,
        report_payload: dict[str, Any],
        condition_id: str = "",
        pil_image: Image.Image | None = None,
        checklist_total: int = 0,
        plant_label: str = "",
        image_hash: str | None = None,
    ) -> dict[str, Any]:
        report_id = str(report_payload.get("report_id") or "").strip() or str(uuid.uuid4())
        flower = str(report_payload.get("flower") or "").strip() or "Rose"
        condition_name = str(report_payload.get("disease") or "").strip() or "Needs Closer Look"
        is_healthy = 1 if report_payload.get("is_healthy") else 0
        is_inconclusive = 1 if report_payload.get("is_inconclusive") else 0
        severity = str(
            report_payload.get("severity_label")
            or report_payload.get("severity")
            or "Moderate"
        ).strip()

        ai_obs = report_payload.get("ai_observations") or {}
        if not isinstance(ai_obs, dict):
            ai_obs = {}

        resolved_cid = (
            condition_id
            or str(ai_obs.get("predicted_condition_id") or "")
        ).strip()
        visual_certainty = str(ai_obs.get("visual_certainty") or "").strip().lower()
        clues = ai_obs.get("observed_visual_clues") or ai_obs.get("observed_symptoms") or []
        if not isinstance(clues, list):
            clues = []
        observed_summary = str(
            ai_obs.get("observed_note")
            or report_payload.get("observed_note")
            or ai_obs.get("visual_reasoning")
            or ""
        ).strip()
        lookalikes = ai_obs.get("possible_lookalikes") or []
        quick_checks = ai_obs.get("quick_checks") or []
        retake_tip = str(ai_obs.get("retake_tip") or "").strip()
        created_at = str(report_payload.get("analyzed_at") or "").strip() or _utc_now_iso()
        clean_label = (plant_label or "").strip()[:MAX_PLANT_LABEL_LEN]
        clean_hash = (image_hash or "").strip() or None

        thumb_ref = ""
        if pil_image is not None:
            try:
                thumb_ref = self._save_thumbnail_image(report_id, pil_image)
            except OSError as exc:
                _db_logger.warning("Thumbnail save skipped for %s: %s", report_id, exc)
                thumb_ref = ""

        serialized_report = json.dumps(report_payload, ensure_ascii=False)
        select_fields = self._scan_select_fields_sql()

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO scan_history (
                    report_id, flower, condition_id, condition_name,
                    is_healthy, is_inconclusive, severity, visual_certainty,
                    observed_visual_clues_json, observed_summary,
                    possible_lookalikes_json, quick_checks_json, retake_tip,
                    full_report_json, thumbnail_ref, checklist_total,
                    plant_label, image_hash, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(report_id) DO UPDATE SET
                    flower = excluded.flower,
                    condition_id = excluded.condition_id,
                    condition_name = excluded.condition_name,
                    is_healthy = excluded.is_healthy,
                    is_inconclusive = excluded.is_inconclusive,
                    severity = excluded.severity,
                    visual_certainty = excluded.visual_certainty,
                    observed_visual_clues_json = excluded.observed_visual_clues_json,
                    observed_summary = excluded.observed_summary,
                    possible_lookalikes_json = excluded.possible_lookalikes_json,
                    quick_checks_json = excluded.quick_checks_json,
                    retake_tip = excluded.retake_tip,
                    full_report_json = excluded.full_report_json,
                    thumbnail_ref = CASE
                        WHEN excluded.thumbnail_ref != '' THEN excluded.thumbnail_ref
                        ELSE scan_history.thumbnail_ref
                    END,
                    checklist_total = excluded.checklist_total,
                    plant_label = CASE
                        WHEN excluded.plant_label != '' THEN excluded.plant_label
                        ELSE COALESCE(scan_history.plant_label, '')
                    END,
                    image_hash = COALESCE(excluded.image_hash, scan_history.image_hash)
                """,
                (
                    report_id,
                    flower,
                    resolved_cid,
                    condition_name,
                    is_healthy,
                    is_inconclusive,
                    severity,
                    visual_certainty,
                    json.dumps([str(x) for x in clues], ensure_ascii=False),
                    observed_summary,
                    json.dumps([str(x) for x in lookalikes], ensure_ascii=False),
                    json.dumps([str(x) for x in quick_checks], ensure_ascii=False),
                    retake_tip,
                    serialized_report,
                    thumb_ref,
                    int(checklist_total),
                    clean_label,
                    clean_hash,
                    created_at,
                ),
            )
            row = conn.execute(
                f"SELECT {select_fields} FROM scan_history s WHERE s.report_id = ?",
                (report_id,),
            ).fetchone()

        assert row is not None
        return self._deserialize_scan_summary(
            row,
            checklist_done=int(row["checklist_done"] or 0),
            plan_status=row["treatment_plan_status"],
            treatment_logs_count=int(row["treatment_logs_count"] or 0),
            next_review_date=row["next_review_date"],
            is_duplicate=bool(row["is_duplicate"]),
        )

    def _compute_overall_scan_stats(self, conn: sqlite3.Connection) -> dict[str, Any]:
        counts_row = conn.execute(
            """
            SELECT
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN is_healthy = 1 AND is_inconclusive = 0 THEN 1 ELSE 0 END), 0) AS healthy_count,
                COALESCE(SUM(CASE WHEN is_healthy = 0 AND is_inconclusive = 0 THEN 1 ELSE 0 END), 0) AS diseased_count,
                COALESCE(SUM(CASE WHEN is_inconclusive = 1 THEN 1 ELSE 0 END), 0) AS inconclusive_count
            FROM scan_history
            """
        ).fetchone()

        top_row = conn.execute(
            """
            SELECT condition_name, COUNT(*) AS cnt
            FROM scan_history
            WHERE is_healthy = 0 AND is_inconclusive = 0
            GROUP BY LOWER(condition_name)
            ORDER BY cnt DESC, MAX(created_at) DESC
            LIMIT 1
            """
        ).fetchone()

        active_checklist_row = conn.execute(
            """
            SELECT COUNT(*) AS cnt
            FROM (
                SELECT
                    s.report_id,
                    s.checklist_total,
                    (
                        SELECT COUNT(*) FROM checklist_progress cp
                        WHERE cp.report_id = s.report_id AND cp.checked = 1
                    ) AS done_cnt
                FROM scan_history s
            ) sub
            WHERE sub.done_cnt > 0
              AND (sub.checklist_total <= 0 OR sub.done_cnt < sub.checklist_total)
            """
        ).fetchone()

        thumb_rows = conn.execute("SELECT thumbnail_ref FROM scan_history").fetchall()
        missing_photo_count = sum(1 for r in thumb_rows if not self._row_has_photo(r))

        return {
            "total": int(counts_row["total"] or 0) if counts_row else 0,
            "healthy_count": int(counts_row["healthy_count"] or 0) if counts_row else 0,
            "diseased_count": int(counts_row["diseased_count"] or 0) if counts_row else 0,
            "inconclusive_count": int(counts_row["inconclusive_count"] or 0) if counts_row else 0,
            "top_condition": str(top_row["condition_name"]) if top_row else None,
            "active_checklist_count": int(active_checklist_row["cnt"] or 0) if active_checklist_row else 0,
            "missing_photo_count": int(missing_photo_count),
        }

    def query_scans(
        self,
        *,
        flower: str = "all",
        result_type: str = "all",
        severity: str = "all",
        q: str = "",
        date_from: str = "",
        date_to: str = "",
        sort: str = "newest",
        limit: int = 50,
        offset: int = 0,
    ) -> dict[str, Any]:
        where_sql, params = self._build_scan_filter_sql(
            flower=flower,
            result_type=result_type,
            severity=severity,
            q=q,
            date_from=date_from,
            date_to=date_to,
        )

        clean_sort = (sort or "newest").strip().lower()
        if clean_sort == "oldest":
            order_sql = "ORDER BY s.created_at ASC, s.rowid ASC"
        elif clean_sort == "severity":
            order_sql = """
                ORDER BY
                    (
                        CASE
                            WHEN s.is_inconclusive = 1 THEN 1
                            WHEN s.is_healthy = 1 THEN 0
                            WHEN (LOWER(s.severity) LIKE '%high%' AND LOWER(s.severity) NOT LIKE '%moderate%')
                                 OR LOWER(s.severity) LIKE '%severe%'
                                 OR LOWER(s.severity) LIKE '%critical%' THEN 4
                            WHEN LOWER(s.severity) LIKE '%moderate%'
                                 OR LOWER(s.severity) LIKE '%medium%' THEN 3
                            WHEN LOWER(s.severity) LIKE '%low%' THEN 2
                            ELSE 1
                        END
                    ) DESC,
                    s.created_at DESC,
                    s.rowid DESC
            """
        else:
            order_sql = "ORDER BY s.created_at DESC, s.rowid DESC"

        bounded_limit = max(1, min(int(limit or 50), 250))
        bounded_offset = max(0, int(offset or 0))
        select_fields = self._scan_select_fields_sql()

        sql = f"""
            SELECT {select_fields}
            FROM scan_history s
            {where_sql}
            {order_sql}
            LIMIT ? OFFSET ?
        """
        with self._connect() as conn:
            count_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM scan_history s {where_sql}",
                params,
            ).fetchone()
            filtered_count = int(count_row["cnt"] or 0) if count_row else 0
            rows = conn.execute(sql, [*params, bounded_limit, bounded_offset]).fetchall()
            stats = self._compute_overall_scan_stats(conn)

        items = [
            self._deserialize_scan_summary(
                row,
                checklist_done=int(row["checklist_done"] or 0),
                plan_status=row["treatment_plan_status"],
                treatment_logs_count=int(row["treatment_logs_count"] or 0),
                next_review_date=row["next_review_date"],
                is_duplicate=bool(row["is_duplicate"]),
            )
            for row in rows
        ]
        return {
            "scans": items,
            "filtered_count": filtered_count,
            "stats": stats,
        }

    def list_scans(self, flower: str = "all", limit: int = 50) -> list[dict[str, Any]]:
        result = self.query_scans(flower=flower, limit=limit)
        return result["scans"]

    def get_scan(self, report_id: str) -> dict[str, Any] | None:
        clean_id = (report_id or "").strip()
        if not clean_id:
            return None
        select_fields = self._scan_select_fields_sql()
        with self._connect() as conn:
            row = conn.execute(
                f"SELECT {select_fields} FROM scan_history s WHERE s.report_id = ?",
                (clean_id,),
            ).fetchone()
        if row is None:
            return None

        try:
            report_obj = json.loads(row["full_report_json"])
        except json.JSONDecodeError:
            report_obj = None

        summary = self._deserialize_scan_summary(
            row,
            checklist_done=int(row["checklist_done"] or 0),
            plan_status=row["treatment_plan_status"],
            treatment_logs_count=int(row["treatment_logs_count"] or 0),
            next_review_date=row["next_review_date"],
            is_duplicate=bool(row["is_duplicate"]),
        )
        return {**summary, "report": report_obj}

    def update_scan_metadata(
        self,
        report_id: str,
        *,
        plant_label: Any = _UNSET,
        is_pinned: Any = _UNSET,
    ) -> dict[str, Any] | None:
        clean_id = (report_id or "").strip()
        if not clean_id:
            return None

        updates: list[str] = []
        params: list[Any] = []
        if plant_label is not _UNSET:
            clean_label = (plant_label or "").strip()[:MAX_PLANT_LABEL_LEN]
            updates.append("plant_label = ?")
            params.append(clean_label)
        if is_pinned is not _UNSET:
            updates.append("is_pinned = ?")
            params.append(1 if is_pinned else 0)

        select_fields = self._scan_select_fields_sql()
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT report_id FROM scan_history WHERE report_id = ?",
                (clean_id,),
            ).fetchone()
            if existing is None:
                return None

            if updates:
                conn.execute(
                    f"UPDATE scan_history SET {', '.join(updates)} WHERE report_id = ?",
                    [*params, clean_id],
                )

            row = conn.execute(
                f"SELECT {select_fields} FROM scan_history s WHERE s.report_id = ?",
                (clean_id,),
            ).fetchone()

        assert row is not None
        return self._deserialize_scan_summary(
            row,
            checklist_done=int(row["checklist_done"] or 0),
            plan_status=row["treatment_plan_status"],
            treatment_logs_count=int(row["treatment_logs_count"] or 0),
            next_review_date=row["next_review_date"],
            is_duplicate=bool(row["is_duplicate"]),
        )

    def _delete_scan_rows(
        self, conn: sqlite3.Connection, target_ids: list[str]
    ) -> list[str]:
        if not target_ids:
            return []
        for start in range(0, len(target_ids), 400):
            chunk = target_ids[start : start + 400]
            placeholders = ",".join("?" for _ in chunk)
            conn.execute(
                f"DELETE FROM checklist_progress WHERE report_id IN ({placeholders})",
                chunk,
            )
            conn.execute(
                f"DELETE FROM report_translations WHERE report_id IN ({placeholders})",
                chunk,
            )
            conn.execute(
                f"DELETE FROM treatment_plans WHERE report_id IN ({placeholders})",
                chunk,
            )
            conn.execute(
                f"DELETE FROM scan_history WHERE report_id IN ({placeholders})",
                chunk,
            )
        return list(target_ids)

    def _remove_orphan_thumbnails(self, thumb_refs: list[str]) -> None:
        for ref in thumb_refs:
            thumb_path = self._resolve_safe_thumb_path(ref)
            if thumb_path is not None and thumb_path.is_file():
                try:
                    thumb_path.unlink()
                except OSError as exc:
                    _db_logger.warning(
                        "Failed to remove orphan thumbnail %s: %s", ref, exc
                    )

    def get_scan_thumbnail_path(self, report_id: str) -> Path | None:
        clean_id = (report_id or "").strip()
        if not clean_id:
            return None
        with self._connect() as conn:
            row = conn.execute(
                "SELECT thumbnail_ref FROM scan_history WHERE report_id = ?", (clean_id,)
            ).fetchone()
        if row is None:
            return None
        path = self._resolve_safe_thumb_path(row["thumbnail_ref"])
        if path is not None and path.is_file():
            return path
        return None

    def delete_scan(self, report_id: str) -> bool:
        clean_id = (report_id or "").strip()
        if not clean_id:
            return False
        with self._connect() as conn:
            row = conn.execute(
                "SELECT report_id, thumbnail_ref FROM scan_history WHERE report_id = ?",
                (clean_id,),
            ).fetchone()
            if row is None:
                return False
            thumb_ref = str(row["thumbnail_ref"] or "")
            self._delete_scan_rows(conn, [clean_id])

        if thumb_ref:
            self._remove_orphan_thumbnails([thumb_ref])
        return True

    def bulk_delete_scans(
        self,
        *,
        mode: str,
        ids: list[str] | None = None,
        older_than_days: int | None = None,
        filters: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        target_rows: list[sqlite3.Row] = []
        with self._connect() as conn:
            if mode == "ids":
                clean_ids = [str(item).strip() for item in (ids or []) if str(item).strip()]
                seen: set[str] = set()
                unique_ids: list[str] = []
                for cid in clean_ids:
                    if cid not in seen:
                        seen.add(cid)
                        unique_ids.append(cid)
                for start in range(0, len(unique_ids), 400):
                    chunk = unique_ids[start : start + 400]
                    placeholders = ",".join("?" for _ in chunk)
                    rows = conn.execute(
                        f"SELECT report_id, thumbnail_ref FROM scan_history WHERE report_id IN ({placeholders})",
                        chunk,
                    ).fetchall()
                    target_rows.extend(rows)
            elif mode == "missing_photo":
                all_rows = conn.execute(
                    "SELECT report_id, thumbnail_ref FROM scan_history"
                ).fetchall()
                target_rows = [r for r in all_rows if not self._row_has_photo(r)]
            elif mode == "older_than_days":
                days = int(older_than_days or 0)
                cutoff_dt = datetime.now(timezone.utc) - timedelta(days=days)
                all_rows = conn.execute(
                    "SELECT report_id, thumbnail_ref, created_at FROM scan_history"
                ).fetchall()
                for r in all_rows:
                    parsed_dt = self._parse_iso_dt(r["created_at"])
                    if parsed_dt is not None and parsed_dt < cutoff_dt:
                        target_rows.append(r)
            elif mode == "filtered":
                flt = filters or {}
                where_sql, params = self._build_scan_filter_sql(
                    flower=flt.get("flower", "all"),
                    result_type=flt.get("result_type", "all"),
                    severity=flt.get("severity", "all"),
                    q=flt.get("q", ""),
                    date_from=flt.get("date_from", ""),
                    date_to=flt.get("date_to", ""),
                )
                target_rows = conn.execute(
                    f"SELECT report_id, thumbnail_ref FROM scan_history s {where_sql}",
                    params,
                ).fetchall()
            elif mode == "all":
                target_rows = conn.execute(
                    "SELECT report_id, thumbnail_ref FROM scan_history"
                ).fetchall()

            deleted_ids = [str(r["report_id"]) for r in target_rows]
            thumb_refs = [str(r["thumbnail_ref"] or "") for r in target_rows if r["thumbnail_ref"]]
            if deleted_ids:
                self._delete_scan_rows(conn, deleted_ids)

        if thumb_refs:
            self._remove_orphan_thumbnails(thumb_refs)

        return {
            "deleted_count": len(deleted_ids),
            "deleted_ids": deleted_ids,
        }

    def compare_scans(self, from_report_id: str, to_report_id: str) -> dict[str, Any] | None:
        from_scan = self.get_scan(from_report_id)
        to_scan = self.get_scan(to_report_id)
        if from_scan is None or to_scan is None:
            return None

        # Strip full heavy report blobs from compare payload
        from_meta = {k: v for k, v in from_scan.items() if k != "report"}
        to_meta = {k: v for k, v in to_scan.items() if k != "report"}

        dt_from = self._parse_iso_dt(from_meta["created_at"])
        dt_to = self._parse_iso_dt(to_meta["created_at"])
        chronological = True
        days_elapsed: float | None = None
        if dt_from and dt_to:
            chronological = dt_to >= dt_from
            days_elapsed = round(abs((dt_to - dt_from).total_seconds()) / 86400.0, 1)

        same_flower = from_meta["flower"].strip().lower() == to_meta["flower"].strip().lower()

        if from_meta["is_inconclusive"] or to_meta["is_inconclusive"]:
            change_type = "needs_closer_look"
            change_label = "Needs Closer Look"
        elif not same_flower:
            change_type = "different_crop"
            change_label = "Different Crop"
        elif not from_meta["is_healthy"] and to_meta["is_healthy"]:
            change_type = "now_healthy"
            change_label = "Now Healthy"
        elif from_meta["is_healthy"] and not to_meta["is_healthy"]:
            change_type = "new_issue"
            change_label = "New Issue"
        elif from_meta["is_healthy"] and to_meta["is_healthy"]:
            change_type = "unchanged"
            change_label = "Unchanged"
        else:
            from_cond = (from_meta["condition_id"] or from_meta["condition_name"]).strip().lower()
            to_cond = (to_meta["condition_id"] or to_meta["condition_name"]).strip().lower()
            if from_cond != to_cond:
                change_type = "different_condition"
                change_label = "Different Condition"
            else:
                from_score = self._severity_score(from_meta["severity"], is_healthy=from_meta["is_healthy"])
                to_score = self._severity_score(to_meta["severity"], is_healthy=to_meta["is_healthy"])
                if from_score is not None and to_score is not None:
                    if to_score < from_score:
                        change_type = "severity_lower"
                        change_label = "Severity Lower"
                    elif to_score > from_score:
                        change_type = "escalated"
                        change_label = "Escalated"
                    else:
                        change_type = "unchanged"
                        change_label = "Unchanged"
                else:
                    change_type = "unchanged"
                    change_label = "Unchanged"

        # Count logged treatment & checklist actions recorded on either scan between timestamps
        logged_actions: list[dict[str, Any]] = []
        checklist_done_count = 0
        with self._connect() as conn:
            log_rows = conn.execute(
                """
                SELECT l.*, p.report_id
                FROM treatment_logs l
                JOIN treatment_plans p ON p.id = l.plan_id
                WHERE p.report_id IN (?, ?)
                ORDER BY l.performed_at DESC, l.id DESC
                """,
                (from_meta["report_id"], to_meta["report_id"]),
            ).fetchall()

            start_date_str = (
                min(dt_from, dt_to).strftime("%Y-%m-%d")
                if (dt_from and dt_to)
                else None
            )
            end_date_str = (
                max(dt_from, dt_to).strftime("%Y-%m-%d")
                if (dt_from and dt_to)
                else None
            )

            seen_log_ids: set[int] = set()
            for r in log_rows:
                log_id = int(r["id"])
                if log_id in seen_log_ids:
                    continue
                perf = (r["performed_at"] or "").strip()
                if start_date_str and end_date_str and perf:
                    if not (start_date_str <= perf <= end_date_str):
                        continue
                seen_log_ids.add(log_id)
                logged_actions.append(
                    {
                        **self._deserialize_treatment_log(r),
                        "report_id": r["report_id"],
                    }
                )

            cp_rows = conn.execute(
                """
                SELECT report_id, updated_at FROM checklist_progress
                WHERE report_id IN (?, ?) AND checked = 1
                """,
                (from_meta["report_id"], to_meta["report_id"]),
            ).fetchall()
            for cp in cp_rows:
                cp_dt = self._parse_iso_dt(cp["updated_at"])
                if dt_from and dt_to and cp_dt:
                    lo = min(dt_from, dt_to) - timedelta(minutes=1)
                    hi = max(dt_from, dt_to) + timedelta(minutes=1)
                    if not (lo <= cp_dt <= hi):
                        continue
                checklist_done_count += 1

        return {
            "from_scan": from_meta,
            "to_scan": to_meta,
            "days_elapsed": days_elapsed,
            "chronological": chronological,
            "same_flower": same_flower,
            "change_type": change_type,
            "change_label": change_label,
            "clues_before": from_meta["observed_visual_clues"],
            "clues_after": to_meta["observed_visual_clues"],
            "actions_between": {
                "treatment_logs_count": len(logged_actions),
                "checklist_done_count": checklist_done_count,
                "logged_actions": logged_actions[:12],
            },
        }
