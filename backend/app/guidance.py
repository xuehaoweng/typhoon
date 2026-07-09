from backend.app.models import Guidance, Impact, RiskLevel


def risk_level(distance_km: float, closest_distance_km: float, countdown_hours: int, wind_speed: int | None) -> RiskLevel:
    wind = wind_speed or 0
    if closest_distance_km <= 150 or (closest_distance_km <= 300 and countdown_hours <= 12 and wind >= 25):
        return "high"
    if closest_distance_km <= 300 or (closest_distance_km <= 600 and countdown_hours <= 24):
        return "warning"
    if distance_km <= 600:
        return "watch"
    return "low"


def guidance_for(impact: Impact) -> Guidance:
    if impact.level == "high":
        return Guidance(
            headline="立即准备",
            actions=["加固门窗", "备水、电筒、充电宝", "远离河道和低洼处", "盯紧官方预警"],
        )
    if impact.level == "warning":
        return Guidance(
            headline="进入防御",
            actions=["收阳台", "备电源、常用药", "确认家人集合点", "少出门"],
        )
    if impact.level == "watch":
        return Guidance(headline="持续观察", actions=["每 3 小时看一次路径", "应急包放手边", "留意停课停航"])
    return Guidance(headline="保持关注", actions=["保存急救电话", "确认附近避险点", "留意路径变化"])
