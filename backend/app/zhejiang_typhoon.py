from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import httpx

from backend.app.config import Settings
from backend.app.models import CurrentStorm, ForecastPoint, StormSummary
from backend.app.repository import Repository


ZHEJIANG_API_BASE = "https://typhoon.slt.zj.gov.cn/Api"
CHINA_FORECAST_AGENCY = "中国"
SHANGHAI_TZ = ZoneInfo("Asia/Shanghai")


class ZhejiangTyphoonClient:
    def __init__(self, settings: Settings, repository: Repository) -> None:
        self.settings = settings
        self.repository = repository

    async def active_storms(self) -> list[StormSummary]:
        active = await self._get("TyhoonActivity")
        summaries: list[StormSummary] = []
        for storm in active[:3]:
            tfid = storm.get("tfid")
            if not tfid:
                continue
            detail = await self._get(f"TyphoonInfo/{tfid}")
            summaries.append(self._parse_detail(detail))
        return summaries

    async def _get(self, endpoint: str) -> Any:
        cache_key = f"zhejiang:{endpoint}"
        cached = self.repository.get_cache(cache_key)
        if cached is not None:
            return cached
        url = f"{ZHEJIANG_API_BASE}/{endpoint}"
        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            response = await client.get(url)
            response.raise_for_status()
            payload = response.json()
        self.repository.set_cache(cache_key, payload, ttl_minutes=10)
        return payload

    def _parse_detail(self, payload: dict[str, Any]) -> StormSummary:
        points = payload.get("points") or []
        if not points:
            raise ValueError("Zhejiang typhoon detail does not include points")

        current_item = points[-1]
        current = _current_point(current_item)
        forecast = _china_forecast(current_item)
        track = [_forecast_point(item) for item in points]

        return StormSummary(
            id=str(payload.get("tfid") or ""),
            name=str(payload.get("name") or payload.get("enname") or "未命名"),
            isActive=str(payload.get("isactive")) == "1",
            current=current,
            track=track,
            forecast=forecast,
        )


def _china_forecast(current_item: dict[str, Any]) -> list[ForecastPoint]:
    forecasts = current_item.get("forecast") or []
    agency_forecast = next((item for item in forecasts if item.get("tm") == CHINA_FORECAST_AGENCY), None)
    if agency_forecast is None and forecasts:
        agency_forecast = forecasts[0]
    points = (agency_forecast or {}).get("forecastpoints") or []
    parsed = [_forecast_point(item) for item in points]
    return parsed[1:] if len(parsed) > 1 else parsed


def _current_point(item: dict[str, Any]) -> CurrentStorm:
    point = _forecast_point(item)
    return CurrentStorm(
        time=point.time,
        lat=point.lat,
        lon=point.lon,
        type=point.type,
        pressure=point.pressure,
        windSpeed=point.wind_speed,
        moveSpeed=_int_or_none(item.get("movespeed")),
        moveDir=_clean_str(item.get("movedirection")),
    )


def _forecast_point(item: dict[str, Any]) -> ForecastPoint:
    return ForecastPoint(
        time=_parse_local_time(str(item["time"])),
        lat=float(item["lat"]),
        lon=float(item["lng"]),
        type=_clean_str(item.get("strong")) or "未知",
        pressure=_int_or_none(item.get("pressure")),
        windSpeed=_int_or_none(item.get("speed")),
        moveSpeed=_int_or_none(item.get("movespeed")),
        moveDir=_clean_str(item.get("movedirection")),
    )


def _parse_local_time(value: str) -> datetime:
    return datetime.fromisoformat(value).replace(tzinfo=SHANGHAI_TZ)


def _int_or_none(value: Any) -> int | None:
    if value is None:
        return None
    cleaned = str(value).strip()
    if not cleaned:
        return None
    return int(float(cleaned))


def _clean_str(value: Any) -> str | None:
    if value is None:
        return None
    cleaned = str(value).strip()
    return cleaned or None
