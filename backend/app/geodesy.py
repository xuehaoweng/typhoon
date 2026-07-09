from datetime import datetime, timezone
from math import asin, cos, radians, sin, sqrt

from backend.app.models import ClosestApproach, Coordinate, ForecastPoint


def haversine_km(origin: Coordinate, target: Coordinate) -> float:
    radius_km = 6371.0
    lat1 = radians(origin.lat)
    lat2 = radians(target.lat)
    delta_lat = radians(target.lat - origin.lat)
    delta_lon = radians(target.lon - origin.lon)

    a = sin(delta_lat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(delta_lon / 2) ** 2
    central_angle = 2 * asin(sqrt(a))
    return round(radius_km * central_angle, 1)


def closest_approach(
    home: Coordinate,
    current: Coordinate,
    forecast: list[ForecastPoint],
    now: datetime | None = None,
) -> ClosestApproach:
    reference = now or datetime.now(timezone.utc)
    current_point = ForecastPoint(
        time=reference,
        lat=current.lat,
        lon=current.lon,
        type="NOW",
        pressure=None,
        windSpeed=None,
    )
    candidates = [current_point, *forecast]
    best = min(candidates, key=lambda point: haversine_km(home, point))
    countdown = max(0, round((best.time - reference).total_seconds() / 3600))
    return ClosestApproach(distanceKm=haversine_km(home, best), countdownHours=countdown, time=best.time)
