from datetime import datetime
from typing import Any

import httpx

from backend.app.config import Settings
from backend.app.models import CurrentStorm, ForecastPoint, StormSummary
from backend.app.repository import Repository
from backend.app.sample_data import sample_storm
from backend.app.zhejiang_typhoon import ZhejiangTyphoonClient


class QWeatherClient:
    def __init__(self, settings: Settings, repository: Repository) -> None:
        self.settings = settings
        self.repository = repository

    @property
    def sample_mode(self) -> bool:
        return self.settings.qweather_base_url is None

    async def active_storms(self) -> tuple[list[StormSummary], bool]:
        if self.sample_mode:
            return await self._fallback_active_storms()
        try:
            storms = await self._live_active_storms()
            if storms:
                return storms, False
        except (httpx.HTTPError, KeyError, ValueError):
            pass
        return await self._fallback_active_storms()

    async def _fallback_active_storms(self) -> tuple[list[StormSummary], bool]:
        try:
            storms = await ZhejiangTyphoonClient(self.settings, self.repository).active_storms()
            if storms:
                return storms, False
        except (httpx.HTTPError, KeyError, ValueError, TypeError):
            pass
        return [sample_storm()], True

    async def _live_active_storms(self) -> list[StormSummary]:
        year = datetime.now().year
        raw_list = await self._get("storm-list", {"basin": "NP", "year": str(year)})
        active = [storm for storm in raw_list.get("storm", []) if storm.get("isActive") == "1"]
        summaries: list[StormSummary] = []
        for storm in active[:3]:
            track = await self._get("storm-track", {"stormid": storm["id"]})
            forecast = await self._get("storm-forecast", {"stormid": storm["id"]})
            summaries.append(self._parse_storm(storm, track, forecast))
        return summaries

    async def _get(self, endpoint: str, params: dict[str, str]) -> dict[str, Any]:
        cache_key = f"qweather:{endpoint}:{params}"
        cached = self.repository.get_cache(cache_key)
        if cached:
            return cached
        assert self.settings.qweather_base_url is not None
        url = f"{self.settings.qweather_base_url}/v7/tropical/{endpoint}"
        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            response = await client.get(url, params=params, headers={"X-QW-Api-Key": self.settings.qweather_api_key})
            response.raise_for_status()
            payload = response.json()
        self.repository.set_cache(cache_key, payload, ttl_minutes=15)
        return payload

    def _parse_storm(self, storm: dict[str, Any], track: dict[str, Any], forecast: dict[str, Any]) -> StormSummary:
        now = track.get("now") or {}
        current = CurrentStorm(
            time=datetime.fromisoformat(now.get("pubTime", track["updateTime"])),
            lat=float(now["lat"]),
            lon=float(now["lon"]),
            type=now.get("type", ""),
            pressure=_int_or_none(now.get("pressure")),
            windSpeed=_int_or_none(now.get("windSpeed")),
            moveSpeed=_int_or_none(now.get("moveSpeed")),
            moveDir=now.get("moveDir") or None,
        )
        return StormSummary(
            id=storm["id"],
            name=storm.get("name") or "未命名",
            isActive=storm.get("isActive") == "1",
            current=current,
            track=[_point(item, "time") for item in track.get("track", [])],
            forecast=[_point(item, "fxTime") for item in forecast.get("forecast", [])],
        )


def _point(item: dict[str, Any], time_key: str) -> ForecastPoint:
    return ForecastPoint(
        time=datetime.fromisoformat(item[time_key]),
        lat=float(item["lat"]),
        lon=float(item["lon"]),
        type=item.get("type", ""),
        pressure=_int_or_none(item.get("pressure")),
        windSpeed=_int_or_none(item.get("windSpeed")),
        moveSpeed=_int_or_none(item.get("moveSpeed")),
        moveDir=item.get("moveDir") or None,
    )


def _int_or_none(value: Any) -> int | None:
    if value in (None, ""):
        return None
    return int(float(value))
