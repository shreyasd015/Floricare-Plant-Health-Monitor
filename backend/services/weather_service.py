"""Open-Meteo live geocoding and spray-window agricultural weather service."""

from __future__ import annotations

import json
import logging
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from typing import Any

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
CACHE_TTL_SECONDS = 900  # 15 minutes
HTTP_TIMEOUT_SECONDS = 8.0
ATTRIBUTION_WEATHER = "Weather data by Open-Meteo.com (CC BY 4.0)"
ATTRIBUTION_GEOCODE = "Location search by GeoNames via Open-Meteo"

# Transparent spray-window thresholds (metric units returned by Open-Meteo)
MAX_FAV_WIND_KMH = 12.0
AVOID_WIND_KMH = 18.0
MAX_FAV_GUST_KMH = 20.0
AVOID_GUST_KMH = 28.0
MAX_FAV_TEMP_C = 29.0
AVOID_TEMP_C = 33.0
MIN_FAV_TEMP_C = 10.0
AVOID_PRECIP_MM = 0.3
AVOID_PRECIP_PROB = 50.0
CAUTION_PRECIP_PROB = 25.0
HIGH_HUMIDITY_PCT = 82.0

logger = logging.getLogger("floricare.weather")


class WeatherServiceError(RuntimeError):
    """Raised when live weather or geocoding data is temporarily unavailable."""


def _safe_float(value: Any, default: float = 0.0) -> float:
    if value is None:
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _optional_float(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def evaluate_spray_slot(
    *,
    time_iso: str,
    temp_c: float | None,
    humidity_pct: float | None,
    precip_mm: float | None,
    precip_prob_pct: float | None,
    wind_kmh: float | None,
    gust_kmh: float | None,
) -> dict[str, Any]:
    """Deterministically label a single forecast hour as favourable, caution, or avoid."""
    t_val = _safe_float(temp_c, 22.0)
    h_val = _safe_float(humidity_pct, 60.0)
    p_mm = _safe_float(precip_mm, 0.0)
    p_prob = _optional_float(precip_prob_pct)
    w_val = _safe_float(wind_kmh, 0.0)
    g_val = _optional_float(gust_kmh)

    avoid_reasons: list[str] = []
    caution_reasons: list[str] = []

    if p_mm >= AVOID_PRECIP_MM or (p_prob is not None and p_prob >= AVOID_PRECIP_PROB):
        avoid_reasons.append("rain_risk")
    elif p_mm > 0.0 or (p_prob is not None and p_prob >= CAUTION_PRECIP_PROB):
        caution_reasons.append("rain_chance")

    if w_val >= AVOID_WIND_KMH or (g_val is not None and g_val >= AVOID_GUST_KMH):
        avoid_reasons.append("strong_wind")
    elif w_val >= MAX_FAV_WIND_KMH or (g_val is not None and g_val >= MAX_FAV_GUST_KMH):
        caution_reasons.append("moderate_wind")

    if t_val >= AVOID_TEMP_C:
        avoid_reasons.append("high_heat")
    elif t_val >= MAX_FAV_TEMP_C:
        caution_reasons.append("warm_sun")
    elif t_val < MIN_FAV_TEMP_C:
        caution_reasons.append("too_cool")

    if h_val >= HIGH_HUMIDITY_PCT:
        caution_reasons.append("high_humidity")

    if avoid_reasons:
        rating = "avoid"
        reasons = avoid_reasons + [r for r in caution_reasons if r not in avoid_reasons]
    elif caution_reasons:
        rating = "caution"
        reasons = caution_reasons
    else:
        rating = "favourable"
        reasons = ["calm_cool_dry"]

    return {
        "time": time_iso,
        "rating": rating,
        "reasons": reasons[:3],
        "temperature_c": round(t_val, 1) if temp_c is not None else None,
        "humidity_pct": round(h_val) if humidity_pct is not None else None,
        "precip_mm": round(p_mm, 2) if precip_mm is not None else None,
        "precip_prob_pct": round(p_prob) if p_prob is not None else None,
        "wind_kmh": round(w_val, 1) if wind_kmh is not None else None,
        "gust_kmh": round(g_val, 1) if g_val is not None else None,
    }


def _find_best_spray_window(slots: list[dict[str, Any]]) -> dict[str, Any] | None:
    """Locate the earliest continuous 2-3h Favourable daylight window (or 1h fallback)."""
    best_span: list[dict[str, Any]] | None = None
    run: list[dict[str, Any]] = []

    for idx, slot in enumerate(slots):
        if slot.get("rating") == "favourable":
            if run and slots[idx - 1].get("rating") == "favourable":
                prev_dt = _parse_local_hour(run[-1]["time"])
                curr_dt = _parse_local_hour(slot["time"])
                if prev_dt and curr_dt and int((curr_dt - prev_dt).total_seconds()) == 3600:
                    run.append(slot)
                else:
                    if len(run) >= 2:
                        best_span = run[:3]
                        break
                    run = [slot]
            else:
                run = [slot]
            if len(run) >= 3:
                best_span = run[:3]
                break
        else:
            if len(run) >= 2:
                best_span = run[:3]
                break
            run = []

    if best_span is None and len(run) >= 2:
        best_span = run[:3]
    if best_span is None:
        single = next((s for s in slots if s.get("rating") == "favourable"), None)
        if single:
            best_span = [single]

    if not best_span:
        return None

    return {
        "start_time": best_span[0]["time"],
        "end_time": best_span[-1]["time"],
        "hours_count": len(best_span),
        "avg_temp_c": round(
            sum(s["temperature_c"] for s in best_span if s["temperature_c"] is not None)
            / max(1, sum(1 for s in best_span if s["temperature_c"] is not None)),
            1,
        )
        if any(s["temperature_c"] is not None for s in best_span)
        else None,
        "max_wind_kmh": max(
            (s["wind_kmh"] for s in best_span if s["wind_kmh"] is not None),
            default=None,
        ),
    }


def _parse_local_hour(iso_str: str) -> datetime | None:
    try:
        return datetime.fromisoformat(iso_str)
    except ValueError:
        return None


def _default_http_get_json(url: str, timeout: float = HTTP_TIMEOUT_SECONDS) -> dict[str, Any]:
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "FloriCare/1.0 (+agricultural-research-helper)",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            parsed = json.loads(raw)
            if not isinstance(parsed, dict):
                raise WeatherServiceError("Weather provider returned unexpected data format.")
            return parsed
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        logger.warning("Open-Meteo request failed (%s)", type(exc).__name__)
        raise WeatherServiceError(
            "Live local weather is currently unavailable. Check your internet connection and try again."
        ) from exc


class OpenMeteoWeatherService:
    """Thread-safe Open-Meteo geocoding & spray-window evaluator with 15-min TTL cache."""

    def __init__(
        self,
        http_get_json=None,
        ttl_seconds: int = CACHE_TTL_SECONDS,
        timeout_seconds: float = HTTP_TIMEOUT_SECONDS,
    ) -> None:
        self._http_get_json = http_get_json or _default_http_get_json
        self._ttl_seconds = max(0, int(ttl_seconds))
        self._timeout_seconds = float(timeout_seconds)
        self._lock = threading.Lock()
        self._forecast_cache: dict[tuple[float, float], tuple[float, dict[str, Any]]] = {}
        self._geocode_cache: dict[tuple[str, int], tuple[float, list[dict[str, Any]]]] = {}

    def geocode_city(self, query: str, count: int = 5) -> dict[str, Any]:
        clean = (query or "").strip()
        if len(clean) < 2:
            raise ValueError("Enter at least 2 characters to search for a town or city.")
        limit = max(1, min(10, int(count or 5)))
        cache_key = (clean.lower(), limit)
        now = time.monotonic()

        with self._lock:
            hit = self._geocode_cache.get(cache_key)
            if hit and (now - hit[0]) < self._ttl_seconds:
                return {
                    "success": True,
                    "query": clean,
                    "results": hit[1],
                    "cached": True,
                    "attribution": ATTRIBUTION_GEOCODE,
                }

        params = urllib.parse.urlencode(
            {
                "name": clean,
                "count": str(limit),
                "language": "en",
                "format": "json",
            }
        )
        payload = self._http_get_json(
            f"{GEOCODING_URL}?{params}",
            timeout=self._timeout_seconds,
        )
        raw_results = payload.get("results") or []
        cleaned_results: list[dict[str, Any]] = []
        for item in raw_results:
            if not isinstance(item, dict):
                continue
            lat = _optional_float(item.get("latitude"))
            lon = _optional_float(item.get("longitude"))
            if lat is None or lon is None:
                continue
            cleaned_results.append(
                {
                    "id": item.get("id"),
                    "name": str(item.get("name") or "").strip(),
                    "admin1": str(item.get("admin1") or "").strip(),
                    "country": str(item.get("country") or "").strip(),
                    "latitude": round(lat, 4),
                    "longitude": round(lon, 4),
                    "timezone": str(item.get("timezone") or "auto"),
                }
            )

        with self._lock:
            self._geocode_cache[cache_key] = (now, cleaned_results)

        return {
            "success": True,
            "query": clean,
            "results": cleaned_results,
            "cached": False,
            "attribution": ATTRIBUTION_GEOCODE,
        }

    def get_spray_window(self, latitude: float, longitude: float) -> dict[str, Any]:
        lat = float(latitude)
        lon = float(longitude)
        if not (-90.0 <= lat <= 90.0) or not (-180.0 <= lon <= 180.0):
            raise ValueError("Latitude and longitude must be valid geographic coordinates.")

        cache_key = (round(lat, 2), round(lon, 2))
        now = time.monotonic()

        with self._lock:
            hit = self._forecast_cache.get(cache_key)
            if hit and (now - hit[0]) < self._ttl_seconds:
                return {**hit[1], "cached": True}

        params = urllib.parse.urlencode(
            {
                "latitude": f"{lat:.4f}",
                "longitude": f"{lon:.4f}",
                "timezone": "auto",
                "forecast_days": "2",
                "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m",
                "hourly": (
                    "temperature_2m,relative_humidity_2m,precipitation,"
                    "precipitation_probability,wind_speed_10m,wind_gusts_10m"
                ),
            }
        )
        raw = self._http_get_json(
            f"{FORECAST_URL}?{params}",
            timeout=self._timeout_seconds,
        )
        result = self.parse_forecast_payload(raw, latitude=lat, longitude=lon)
        with self._lock:
            self._forecast_cache[cache_key] = (now, result)
        return {**result, "cached": False}

    @staticmethod
    def parse_forecast_payload(
        raw: dict[str, Any], *, latitude: float, longitude: float
    ) -> dict[str, Any]:
        hourly = raw.get("hourly") if isinstance(raw.get("hourly"), dict) else {}
        times = hourly.get("time") or []
        temps = hourly.get("temperature_2m") or []
        hums = hourly.get("relative_humidity_2m") or []
        precips = hourly.get("precipitation") or []
        precip_probs = hourly.get("precipitation_probability") or []
        winds = hourly.get("wind_speed_10m") or []
        gusts = hourly.get("wind_gusts_10m") or []

        def _at(arr: list[Any], idx: int) -> Any:
            return arr[idx] if idx < len(arr) else None

        current_block = raw.get("current") if isinstance(raw.get("current"), dict) else {}
        current_time_str = str(current_block.get("time") or "").strip()
        current_dt = _parse_local_hour(current_time_str) if current_time_str else None

        daytime_slots: list[dict[str, Any]] = []
        all_upcoming_humidity: list[float] = []

        for idx, time_iso in enumerate(times):
            iso_str = str(time_iso or "").strip()
            slot_dt = _parse_local_hour(iso_str)
            if slot_dt is None:
                continue
            if current_dt is not None and slot_dt < current_dt.replace(minute=0, second=0, microsecond=0):
                continue

            hum_val = _optional_float(_at(hums, idx))
            if hum_val is not None and len(all_upcoming_humidity) < 24:
                all_upcoming_humidity.append(hum_val)

            # Focus actionable outdoor/polyhouse spray slots on daylight/early evening (06:00-20:00)
            if not (6 <= slot_dt.hour <= 20):
                continue

            evaluated = evaluate_spray_slot(
                time_iso=iso_str,
                temp_c=_at(temps, idx),
                humidity_pct=hum_val,
                precip_mm=_at(precips, idx),
                precip_prob_pct=_at(precip_probs, idx),
                wind_kmh=_at(winds, idx),
                gust_kmh=_at(gusts, idx),
            )
            daytime_slots.append(evaluated)
            if len(daytime_slots) >= 14:
                break

        best_window = _find_best_spray_window(daytime_slots)
        high_humidity_hours = sum(1 for h in all_upcoming_humidity if h >= HIGH_HUMIDITY_PCT)
        peak_humidity = round(max(all_upcoming_humidity)) if all_upcoming_humidity else None
        humidity_alert = high_humidity_hours >= 3 or (peak_humidity is not None and peak_humidity >= 85)

        cur_temp = _optional_float(current_block.get("temperature_2m"))
        cur_hum = _optional_float(current_block.get("relative_humidity_2m"))
        cur_wind = _optional_float(current_block.get("wind_speed_10m"))
        cur_precip = _optional_float(current_block.get("precipitation"))

        if cur_temp is None and daytime_slots:
            cur_temp = daytime_slots[0].get("temperature_c")
        if cur_hum is None and daytime_slots:
            cur_hum = daytime_slots[0].get("humidity_pct")
        if cur_wind is None and daytime_slots:
            cur_wind = daytime_slots[0].get("wind_kmh")
        if cur_precip is None and daytime_slots:
            cur_precip = daytime_slots[0].get("precip_mm")

        return {
            "success": True,
            "latitude": round(float(raw.get("latitude", latitude)), 4),
            "longitude": round(float(raw.get("longitude", longitude)), 4),
            "timezone": str(raw.get("timezone") or "auto"),
            "current": {
                "time": current_time_str or (daytime_slots[0]["time"] if daytime_slots else ""),
                "temperature_c": round(cur_temp, 1) if cur_temp is not None else None,
                "humidity_pct": round(cur_hum) if cur_hum is not None else None,
                "wind_kmh": round(cur_wind, 1) if cur_wind is not None else None,
                "precip_mm": round(cur_precip, 2) if cur_precip is not None else None,
            },
            "best_window": best_window,
            "slots": daytime_slots[:12],
            "humidity_alert": {
                "active": bool(humidity_alert),
                "peak_humidity_pct": peak_humidity,
                "high_humidity_hours": high_humidity_hours,
                "threshold_pct": int(HIGH_HUMIDITY_PCT),
            },
            "thresholds": {
                "fav_max_temp_c": MAX_FAV_TEMP_C,
                "avoid_temp_c": AVOID_TEMP_C,
                "fav_max_wind_kmh": MAX_FAV_WIND_KMH,
                "avoid_wind_kmh": AVOID_WIND_KMH,
                "avoid_precip_mm": AVOID_PRECIP_MM,
                "avoid_precip_prob_pct": int(AVOID_PRECIP_PROB),
                "high_humidity_pct": int(HIGH_HUMIDITY_PCT),
            },
            "attributions": {
                "weather": ATTRIBUTION_WEATHER,
                "geocode": ATTRIBUTION_GEOCODE,
            },
        }
