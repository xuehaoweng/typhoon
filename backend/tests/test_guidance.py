from backend.app.guidance import risk_level


def test_distant_city_is_not_high_risk_only_because_countdown_is_short():
    level = risk_level(distance_km=1200, closest_distance_km=1100, countdown_hours=6, wind_speed=38)

    assert level == "low"
