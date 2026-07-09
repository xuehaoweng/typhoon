from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Query

from backend.app.config import get_settings
from backend.app.geodesy import closest_approach, haversine_km
from backend.app.guidance import guidance_for, risk_level
from backend.app.models import City, CityWave, Dashboard, EmergencyContact, Impact, NewsItem
from backend.app.news import build_news
from backend.app.qweather import QWeatherClient
from backend.app.repository import Repository

app = FastAPI(title="Typhoon Tracking System")

WATCH_CITIES = [
    City(key="Hefei", name="Hefei", lat=31.8206, lon=117.2272),
    City(key="Shanghai", name="Shanghai", lat=31.2304, lon=121.4737),
    City(key="Wenzhou", name="温州", lat=27.9949, lon=120.6994),
    City(key="Shenzhen", name="Shenzhen", lat=22.5431, lon=114.0579),
    City(key="Guangzhou", name="Guangzhou", lat=23.1291, lon=113.2644),
    City(key="Xiamen", name="Xiamen", lat=24.4798, lon=118.0894),
    City(key="Fuzhou", name="Fuzhou", lat=26.0745, lon=119.2965),
    City(key="Ningbo", name="Ningbo", lat=29.8683, lon=121.5440),
    City(key="Xuancheng", name="宣城", lat=30.9407, lon=118.7587),
    City(key="Langxi", name="郎溪", lat=31.13, lon=119.19),
]

CITY_ALIASES = {
    "合肥": "Hefei",
    "上海": "Shanghai",
    "温州": "Wenzhou",
    "深圳": "Shenzhen",
    "广州": "Guangzhou",
    "厦门": "Xiamen",
    "福州": "Fuzhou",
    "宁波": "Ningbo",
    "宣城": "Xuancheng",
    "郎溪": "Langxi",
}

CONTACTS = [
    EmergencyContact(label="火警/救援", phone="119"),
    EmergencyContact(label="急救", phone="120"),
    EmergencyContact(label="报警", phone="110"),
    EmergencyContact(label="海上遇险", phone="12395"),
]


def _client() -> QWeatherClient:
    settings = get_settings()
    return QWeatherClient(settings, Repository(settings.database_url))


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/cities")
def cities() -> dict[str, list[City]]:
    return {"cities": WATCH_CITIES}


@app.get("/api/storms")
async def storms() -> dict[str, object]:
    storm_list, sample_mode = await _client().active_storms()
    return {"sampleMode": sample_mode, "storms": storm_list}


@app.get("/api/news", response_model=list[NewsItem], response_model_by_alias=True)
async def news() -> list[NewsItem]:
    settings = get_settings()
    repository = Repository(settings.database_url)
    storm_list, sample_mode = await QWeatherClient(settings, repository).active_storms()
    return await build_news(storm_list[0], sample_mode, repository)


@app.get("/api/dashboard", response_model=Dashboard, response_model_by_alias=True)
async def dashboard(
    city: str = "Hefei",
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
) -> Dashboard:
    home = _home_location(city, lat, lon)

    settings = get_settings()
    repository = Repository(settings.database_url)
    storm_list, sample_mode = await QWeatherClient(settings, repository).active_storms()
    storm = storm_list[0]
    now = datetime.now(timezone.utc)
    closest = closest_approach(home, storm.current, storm.forecast, now)
    current_distance = haversine_km(home, storm.current)
    level = risk_level(current_distance, closest.distance_km, closest.countdown_hours, storm.current.wind_speed)
    impact = Impact(
        distanceKm=current_distance,
        closestDistanceKm=closest.distance_km,
        countdownHours=closest.countdown_hours,
        closestTime=closest.time,
        level=level,
    )
    return Dashboard(
        sampleMode=sample_mode,
        updatedAt=now,
        city=home,
        storm=storm,
        impact=impact,
        guidance=guidance_for(impact),
        cityWaves=_city_waves(storm, now),
        news=await build_news(storm, sample_mode, repository),
        emergencyContacts=CONTACTS,
    )


def _home_location(city: str, lat: float | None, lon: float | None) -> City:
    if lat is not None or lon is not None:
        if lat is None or lon is None:
            raise HTTPException(status_code=422, detail="lat and lon must be provided together")
        return City(key="current", name="当前位置", lat=lat, lon=lon)

    normalized_city = CITY_ALIASES.get(city, city)
    home = next((item for item in WATCH_CITIES if item.key.lower() == normalized_city.lower() or item.name == normalized_city), None)
    if home is None:
        raise HTTPException(status_code=404, detail="City is not in the watch list")
    return home


def _city_waves(storm, now: datetime) -> list[CityWave]:
    waves: list[CityWave] = []
    for city in WATCH_CITIES:
        closest = closest_approach(city, storm.current, storm.forecast, now)
        distance = haversine_km(city, storm.current)
        level = risk_level(distance, closest.distance_km, closest.countdown_hours, storm.current.wind_speed)
        waves.append(CityWave(city=city.name, level=level, distanceKm=distance, countdownHours=closest.countdown_hours))
    priority = {"high": 0, "warning": 1, "watch": 2, "low": 3}
    return sorted(waves, key=lambda item: (priority[item.level], item.countdown_hours, item.distance_km))
