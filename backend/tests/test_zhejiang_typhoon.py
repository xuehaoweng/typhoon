from backend.app.config import Settings
from backend.app.zhejiang_typhoon import ZhejiangTyphoonClient


def test_zhejiang_typhoon_detail_maps_to_storm_summary(tmp_path):
    client = ZhejiangTyphoonClient(Settings(database_url=f"sqlite:///{tmp_path}/test.db"), repository=None)  # type: ignore[arg-type]
    payload = {
        "tfid": "202609",
        "name": "巴威",
        "isactive": "1",
        "points": [
            {
                "time": "2026-07-09 05:00:00",
                "lng": "130.50",
                "lat": "17.90",
                "strong": "超强台风",
                "speed": "55",
                "pressure": "930",
            },
            {
                "time": "2026-07-09 08:00:00",
                "lng": "130.00",
                "lat": "18.30",
                "strong": "超强台风",
                "speed": "55",
                "pressure": "930",
                "movespeed": "16",
                "movedirection": "北西",
                "forecast": [
                    {
                        "tm": "中国",
                        "forecastpoints": [
                            {
                                "time": "2026-07-09 08:00:00",
                                "lng": "130.00",
                                "lat": "18.30",
                                "strong": "超强台风",
                                "speed": "55",
                                "pressure": "930",
                            },
                            {
                                "time": "2026-07-09 20:00:00",
                                "lng": "128.70",
                                "lat": "19.50",
                                "strong": "超强台风",
                                "speed": "52",
                                "pressure": "935",
                            },
                        ],
                    }
                ],
            },
        ],
    }

    storm = client._parse_detail(payload)

    assert storm.id == "202609"
    assert storm.name == "巴威"
    assert storm.is_active is True
    assert storm.current.lat == 18.3
    assert storm.current.move_dir == "北西"
    assert len(storm.track) == 2
    assert len(storm.forecast) == 1
    assert storm.forecast[0].lon == 128.7
    assert storm.current.time.tzinfo is not None
