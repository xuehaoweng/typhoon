from datetime import datetime, timedelta, timezone

import pytest

from backend.app.geodesy import closest_approach, haversine_km
from backend.app.models import Coordinate, ForecastPoint


def test_haversine_km_between_shanghai_and_hangzhou_is_about_162km():
    shanghai = Coordinate(lat=31.2304, lon=121.4737)
    hangzhou = Coordinate(lat=30.2741, lon=120.1551)

    assert haversine_km(shanghai, hangzhou) == pytest.approx(164.9, abs=0.2)


def test_closest_approach_uses_forecast_points_and_future_countdown():
    now = datetime(2026, 7, 9, 8, 0, tzinfo=timezone.utc)
    home = Coordinate(lat=31.2304, lon=121.4737)
    current = Coordinate(lat=25.0, lon=126.0)
    forecast = [
        ForecastPoint(time=now + timedelta(hours=6), lat=29.0, lon=124.0, type="STS", pressure=980, wind_speed=30),
        ForecastPoint(time=now + timedelta(hours=18), lat=31.0, lon=122.0, type="TY", pressure=965, wind_speed=38),
    ]

    result = closest_approach(home, current, forecast, now)

    assert result.distance_km == pytest.approx(56.3, abs=0.2)
    assert result.countdown_hours == 18
    assert result.time == forecast[1].time
