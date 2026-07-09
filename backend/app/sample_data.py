from datetime import datetime, timedelta, timezone

from backend.app.models import CurrentStorm, ForecastPoint, StormSummary


def sample_storm() -> StormSummary:
    now = datetime.now(timezone.utc).replace(microsecond=0)
    current = CurrentStorm(
        time=now,
        lat=29.8,
        lon=123.0,
        type="TY",
        pressure=965,
        windSpeed=38,
        moveSpeed=18,
        moveDir="NW",
    )
    track = [
        ForecastPoint(time=now - timedelta(hours=12), lat=27.9, lon=125.1, type="STS", pressure=980, windSpeed=30),
        ForecastPoint(time=now - timedelta(hours=6), lat=28.8, lon=124.1, type="TY", pressure=970, windSpeed=35),
        ForecastPoint(time=now, lat=current.lat, lon=current.lon, type=current.type, pressure=965, windSpeed=38),
    ]
    forecast = [
        ForecastPoint(time=now + timedelta(hours=6), lat=30.3, lon=122.4, type="TY", pressure=965, windSpeed=38),
        ForecastPoint(time=now + timedelta(hours=14), lat=31.0, lon=121.9, type="STS", pressure=975, windSpeed=32),
        ForecastPoint(time=now + timedelta(hours=24), lat=32.2, lon=121.2, type="TS", pressure=988, windSpeed=24),
    ]
    return StormSummary(id="NP_SAMPLE", name="示例台风", isActive=True, current=current, track=track, forecast=forecast)
