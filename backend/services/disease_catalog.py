"""Structured disease knowledge lookup isolated per supported flower."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any


DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "diseases.json"


def _normalize_key(value: str) -> str:
    cleaned = re.sub(r"[_-]+", " ", value.strip().lower())
    return re.sub(r"\s+", " ", cleaned)


def build_condition_enum_and_lookup(
    catalog_entries: list[dict[str, Any]] | None,
) -> tuple[list[str], dict[str, dict[str, Any]]]:
    """Single source of truth building Vision prompt enum IDs and exact per-flower lookup keys."""
    ordered_ids: list[str] = []
    seen: set[str] = set()
    lookup: dict[str, dict[str, Any]] = {}
    healthy_entry: dict[str, Any] | None = None

    for entry in catalog_entries or []:
        if not isinstance(entry, dict):
            continue
        cid = str(entry.get("id") or "").strip()
        if not cid:
            continue
        if cid not in seen:
            seen.add(cid)
            ordered_ids.append(cid)

        cid_lower = cid.lower()
        lookup[cid_lower] = entry
        norm_cid = _normalize_key(cid)
        if norm_cid:
            lookup[norm_cid] = entry

        if (entry.get("category") or "").strip().lower() == "healthy":
            healthy_entry = entry

    if healthy_entry is not None:
        lookup.setdefault("healthy", healthy_entry)

    for required_id in ("healthy", "inconclusive_or_other"):
        if required_id not in seen:
            seen.add(required_id)
            ordered_ids.append(required_id)

    return ordered_ids, lookup


class DiseaseCatalog:
    """Loads and serves Rose and Gerbera pathology profiles without cross-mixing."""

    def __init__(self, data_path: Path | str | None = None) -> None:
        self.data_path = Path(data_path) if data_path else DATA_PATH
        self._payload = self._load_data()
        self._flowers: dict[str, Any] = self._payload.get("flowers", {})

    def _load_data(self) -> dict[str, Any]:
        with self.data_path.open("r", encoding="utf-8") as fp:
            return json.load(fp)

    def supported_flowers(self) -> list[str]:
        return list(self._flowers.keys())

    def get_official_indian_portals(self) -> list[dict[str, Any]]:
        portals = self._payload.get("official_indian_portals") or []
        return [dict(item) for item in portals if isinstance(item, dict)]

    def get_flower_metadata(self, flower_name: str) -> dict[str, Any] | None:
        key = _normalize_key(flower_name)
        return self._flowers.get(key)

    def list_diseases(self, flower_name: str) -> list[dict[str, Any]] | None:
        flower_entry = self.get_flower_metadata(flower_name)
        if not flower_entry:
            return None
        return list(flower_entry.get("diseases", []))

    def get_disease(
        self, disease_name: str, flower_name: str | None = None
    ) -> tuple[str, dict[str, Any]] | None:
        target = _normalize_key(disease_name)
        if not target:
            return None

        if flower_name:
            flower_key = _normalize_key(flower_name)
            flower_entry = self._flowers.get(flower_key)
            if not flower_entry:
                return None
            match = self._find_in_flower(flower_entry, target)
            return (flower_entry["flower_name"], match) if match else None

        for flower_entry in self._flowers.values():
            match = self._find_in_flower(flower_entry, target)
            if match:
                return flower_entry["flower_name"], match

        return None

    def build_condition_lookup(
        self, flower_name: str
    ) -> tuple[list[str], dict[str, dict[str, Any]]]:
        """Return (allowed_condition_enum, lookup_dict) directly from diseases.json."""
        diseases = self.list_diseases(flower_name) or []
        return build_condition_enum_and_lookup(diseases)

    def get_by_condition_id(
        self, condition_id: str, flower_name: str
    ) -> tuple[str, dict[str, Any]] | None:
        """Strictly resolve an exact condition ID (or 'healthy') within one flower only."""
        raw_target = (condition_id or "").strip().lower()
        normalized = _normalize_key(raw_target)
        if (
            not raw_target
            or raw_target == "inconclusive_or_other"
            or normalized == "inconclusive or other"
        ):
            return None

        flower_entry = self.get_flower_metadata(flower_name)
        if not flower_entry:
            return None

        diseases = flower_entry.get("diseases", [])
        _, by_id_lookup = build_condition_enum_and_lookup(diseases)
        matched = by_id_lookup.get(raw_target) or by_id_lookup.get(normalized)
        if matched is not None:
            return flower_entry["flower_name"], matched

        # Safe fallback ONLY for exact normalized name/scientific_name/alias match (never index 0 or fuzzy match)
        alias_match = self._find_in_flower(flower_entry, normalized)
        return (flower_entry["flower_name"], alias_match) if alias_match else None

    @staticmethod
    def _find_in_flower(
        flower_entry: dict[str, Any], normalized_target: str
    ) -> dict[str, Any] | None:
        for disease in flower_entry.get("diseases", []):
            candidates = [
                disease.get("id", ""),
                disease.get("name", ""),
                disease.get("scientific_name", ""),
                *disease.get("aliases", []),
            ]
            for candidate in candidates:
                if candidate and _normalize_key(str(candidate)) == normalized_target:
                    return disease
        return None
