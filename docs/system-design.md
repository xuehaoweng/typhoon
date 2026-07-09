# Typhoon Tracking System Design

## Source Constraints
QWeather Tropical Cyclone API provides:
- `GET /v7/tropical/storm-list?basin=NP&year=YYYY` for recent storm IDs and active status.
- `GET /v7/tropical/storm-track?stormid=...` for current position, intensity, wind radii, and historical track.
- `GET /v7/tropical/storm-forecast?stormid=...` for predicted position, type, pressure, wind speed, and movement.

QWeather authentication supports API KEY through `X-QW-Api-Key` or `key=`. The docs recommend JWT, and QWeather API Host is part of the modern configuration model. This app keeps auth in the backend and reads `QWEATHER_API_HOST` plus `QWEATHER_API_KEY` from environment variables.

Sources:
- https://dev.qweather.com/docs/api/tropical-cyclone/
- https://dev.qweather.com/docs/api/tropical-cyclone/storm-list/
- https://dev.qweather.com/docs/api/tropical-cyclone/storm-track/
- https://dev.qweather.com/docs/api/tropical-cyclone/storm-forecast/
- https://dev.qweather.com/docs/configuration/authentication/
- https://dev.qweather.com/docs/configuration/api-host/
- https://lbs.amap.com/api/javascript-api-v2/summary
- https://lbs.amap.com/api/javascript-api-v2/guide/abc/load
- https://lbs.amap.com/api/javascript-api-v2/guide/abc/amap-react
- https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode

## User Model
Primary user: a resident who wants an action-oriented answer, not a meteorological dashboard.

Primary jobs:
- "台风在哪": latest center location on a map-like panel and coordinate summary.
- "多强": type, max wind speed, center pressure, wind radii.
- "离我家多远": haversine distance from home city coordinate to current/forecast points.
- "还有多久": closest forecast approach time and countdown.
- "我现在该干嘛": severity-based checklist.

## Architecture
The app is a single repository with separated frontend and backend:

```text
frontend/ React SPA
  -> calls /api/dashboard?city=...
backend/ FastAPI
  -> reads QWeather, computes impact, stores cache in SQLite
data/typhoon.db
```

Backend exposes a stable app-specific API so the frontend never depends on QWeather's raw response shape.

## Backend Components
- `config.py`: environment settings and sample-mode toggle.
- `models.py`: Pydantic response contracts.
- `geodesy.py`: distance and closest-approach calculations.
- `guidance.py`: risk-level and emergency checklist rules.
- `qweather.py`: upstream API client with API KEY header auth.
- `repository.py`: SQLite schema and JSON cache reads/writes.
- `news.py`: derives local news/update cards from active storm data and cached manual items.
- `main.py`: FastAPI routes.

Routes:
- `GET /api/health`
- `GET /api/cities`
- `GET /api/storms`
- `GET /api/dashboard?city=Shanghai`
- `POST /api/home-city`

## SQLite Data
Tables:
- `cache(key text primary key, payload text not null, updated_at text not null, expires_at text not null)`
- `home_city(id integer primary key check(id = 1), city_key text not null, updated_at text not null)`
- `news(id text primary key, title text not null, body text not null, source text not null, published_at text not null, url text)`

SQLite is used for runtime persistence and upstream cache, not as the source of truth for QWeather.

## Risk Algorithm
Inputs:
- Home coordinate.
- Current storm center.
- Forecast points.
- Wind radii if present.

Outputs:
- `distanceKm`: distance from home to current center.
- `closestApproach`: minimum distance across current + forecast points.
- `countdownHours`: hours until closest forecast point.
- `level`: `low`, `watch`, `warning`, `high`.
- `actions`: checklist tuned to distance, storm type, wind speed, and time remaining.

Initial thresholds:
- High: distance <= 150 km or <= 12 hours and windSpeed >= 25 m/s.
- Warning: distance <= 300 km or <= 24 hours.
- Watch: distance <= 600 km or active storm exists.
- Low: no active storm near watched city.

## Frontend Design
Aesthetic direction: operational command center, high-contrast but restrained. The screen should feel like a tool a family can use under pressure.

Signature move: a "distance ring" that makes the home-to-storm gap visually dominant, paired with a countdown strip that changes tone by risk level.

Main layout:
- Left: AMap storm map/track panel with home marker, current center marker, historical path, forecast path, and distance circle. If AMap env vars are absent or loading fails, show the offline situation map.
- Right top: answer cards for location, strength, distance, countdown.
- Right middle: "现在该干嘛" guidance checklist.
- Bottom: live typhoon news, city wave board, emergency contacts.

Responsive behavior:
- Desktop: two-column command layout.
- Mobile: stacked priority order: countdown, distance, action checklist, storm details, news/contacts.

## Security
- Do not write real QWeather API keys into committed files.
- Do not write real AMap keys or security codes into committed files.
- `.env.example` documents required variables.
- Backend proxies QWeather; frontend never sees upstream credentials.
- Sample mode is explicit in the API response so users know when data is not live.
- AMap JS API key is necessarily used by the browser. The current local-dev path uses `VITE_AMAP_KEY` and `VITE_AMAP_SECURITY_CODE`; production should follow AMap's proxy `serviceHost` recommendation for the security code.

## Verification Checklist
- Spec covers objective, stack, commands, structure, style, tests, boundaries, and success criteria.
- QWeather endpoints in design match official docs.
- API key is backend-only.
- QWeather API Host missing state is handled by sample mode.
- AMap missing or failed-load state is handled by offline map fallback.
- Frontend and backend directories are separated.
- SQLite persistence is included.
