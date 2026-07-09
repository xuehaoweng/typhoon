from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


RiskLevel = Literal["low", "watch", "warning", "high"]


class Coordinate(BaseModel):
    lat: float
    lon: float


class City(Coordinate):
    key: str
    name: str


class ForecastPoint(Coordinate):
    time: datetime
    type: str
    pressure: int | None = None
    wind_speed: int | None = Field(default=None, alias="windSpeed")
    move_speed: int | None = Field(default=None, alias="moveSpeed")
    move_dir: str | None = Field(default=None, alias="moveDir")

    model_config = {"populate_by_name": True}


class CurrentStorm(ForecastPoint):
    pass


class ClosestApproach(BaseModel):
    distance_km: float = Field(alias="distanceKm")
    countdown_hours: int = Field(alias="countdownHours")
    time: datetime

    model_config = {"populate_by_name": True}


class StormSummary(BaseModel):
    id: str
    name: str
    is_active: bool = Field(alias="isActive")
    current: CurrentStorm
    track: list[ForecastPoint]
    forecast: list[ForecastPoint]

    model_config = {"populate_by_name": True}


class Impact(BaseModel):
    distance_km: float = Field(alias="distanceKm")
    closest_distance_km: float = Field(alias="closestDistanceKm")
    countdown_hours: int = Field(alias="countdownHours")
    closest_time: datetime = Field(alias="closestTime")
    level: RiskLevel

    model_config = {"populate_by_name": True}


class Guidance(BaseModel):
    headline: str
    actions: list[str]


class CityWave(BaseModel):
    city: str
    level: RiskLevel
    distance_km: float = Field(alias="distanceKm")
    countdown_hours: int = Field(alias="countdownHours")

    model_config = {"populate_by_name": True}


class NewsItem(BaseModel):
    id: str
    title: str
    body: str
    source: str
    published_at: datetime = Field(alias="publishedAt")
    url: str | None = None

    model_config = {"populate_by_name": True}


class EmergencyContact(BaseModel):
    label: str
    phone: str


class Dashboard(BaseModel):
    sample_mode: bool = Field(alias="sampleMode")
    updated_at: datetime = Field(alias="updatedAt")
    city: City
    storm: StormSummary
    impact: Impact
    guidance: Guidance
    city_waves: list[CityWave] = Field(alias="cityWaves")
    news: list[NewsItem]
    emergency_contacts: list[EmergencyContact] = Field(alias="emergencyContacts")

    model_config = {"populate_by_name": True}
