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
