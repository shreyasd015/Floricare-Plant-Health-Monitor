"""SQLite persistence layer for FloriCare context-aware disease chat sessions."""

from __future__ import annotations

import json
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "floricare.db"
TRANSLATION_CACHE_VERSION = "v3_pure_script_fix"


class ChatDatabaseError(RuntimeError):
    """Raised when a SQLite chat persistence operation fails."""


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class ChatDatabase:
    """Manages persistent chat sessions and message history in SQLite."""

    def __init__(self, db_path: Path | str | None = None) -> None:
        self.db_path = Path(db_path) if db_path else DEFAULT_DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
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
                    cache_version TEXT NOT NULL DEFAULT 'v3_pure_script_fix',
                    translated_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    PRIMARY KEY (report_id, language)
                );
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
            # Invalidate only stale/mixed-script translation rows; preserve chats & checklists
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
