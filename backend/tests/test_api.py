from fastapi.testclient import TestClient

from backend.app.qweather import QWeatherClient
from backend.app.main import app
from backend.app.sample_data import sample_storm


async def _sample_storms(self):
    return [sample_storm()], True


def test_dashboard_returns_actionable_sample_mode_payload(monkeypatch):
    monkeypatch.setattr(QWeatherClient, "active_storms", _sample_storms)
    client = TestClient(app)

    response = client.get("/api/dashboard?city=Shanghai")

    assert response.status_code == 200
    payload = response.json()
    assert payload["city"]["name"] == "Shanghai"
    assert payload["sampleMode"] is True
    assert payload["storm"]["name"]
    assert payload["impact"]["distanceKm"] > 0
    assert payload["impact"]["countdownHours"] >= 0
    assert payload["guidance"]["actions"]
    assert payload["emergencyContacts"][0]["phone"] == "119"


def test_dashboard_accepts_current_location_coordinates(monkeypatch):
    monkeypatch.setattr(QWeatherClient, "active_storms", _sample_storms)
    client = TestClient(app)

    response = client.get("/api/dashboard?lat=30.123456&lon=120.654321")

    assert response.status_code == 200
    payload = response.json()
    assert payload["city"]["key"] == "current"
    assert payload["city"]["name"] == "当前位置"
    assert payload["city"]["lat"] == 30.123456
    assert payload["city"]["lon"] == 120.654321


def test_cities_include_default_coastal_watchlist():
    client = TestClient(app)

    response = client.get("/api/cities")

    assert response.status_code == 200
    city_names = [city["name"] for city in response.json()["cities"]]
    assert "Hefei" in city_names
    assert "Shanghai" in city_names
    assert "Shenzhen" in city_names
