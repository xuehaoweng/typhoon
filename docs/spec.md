# Spec: Typhoon Tracking System

## Objective
Build a web application for coastal residents to answer four urgent questions: where is the typhoon, how strong is it, how far is it from home, and how long until the closest impact. The app also provides live typhoon news, city wave/countdown signals, emergency guidance, and first-aid phone numbers.

## Tech Stack
- Frontend: React 19, TypeScript, Vite, CSS modules/global CSS.
- Backend: Python 3.12, FastAPI, SQLite, httpx.
- Tests: pytest for backend; Vitest + React Testing Library for frontend.
- Weather source: QWeather Tropical Cyclone API v7.
- Map source: AMap JavaScript API 2.0 through `@amap/amap-jsapi-loader`.

## Commands
- Backend setup: `uv sync --all-extras`
- Backend dev: `uv run uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000`
- Backend test: `uv run pytest backend/tests -q`
- Frontend setup: `npm install`
- Frontend dev: `VITE_API_TARGET=http://127.0.0.1:8000 npm run dev -- --host 0.0.0.0 --port 5173`
- Frontend test: `npm test -- --run`
- Frontend build: `npm run build`

## Project Structure
- `backend/app/` -> FastAPI application, QWeather integration, SQLite cache, risk calculations.
- `backend/tests/` -> backend unit and API tests.
- `frontend/src/` -> React UI, API client, reusable domain types.
- `docs/` -> spec, system design, implementation plan.
- `data/` -> local SQLite database at runtime; ignored by git.

## Code Style
Backend code uses typed Pydantic models and small pure calculation functions:

```python
def haversine_km(origin: Coordinate, target: Coordinate) -> float:
    radius_km = 6371.0
    # convert degrees to radians, then apply haversine
    return round(radius_km * central_angle, 1)
```

Frontend code uses typed props and derived display data outside JSX when it clarifies intent:

```tsx
const severityLabel = storm.risk.level === "high" ? "立即准备" : "持续观察";
return <strong>{severityLabel}</strong>;
```

## Testing Strategy
- Pure risk math is covered by unit tests because it drives "离我家多远，还有多久".
- FastAPI endpoints are covered with TestClient and mocked QWeather responses.
- Frontend tests cover the primary decision panel, countdown, emergency calls, and empty states.
- Manual QA checks mobile and desktop layouts after implementation.

## Boundaries
- Always: keep QWeather credentials server-side; cache upstream responses; show data update time and source attribution.
- Always: provide useful demo/fallback data when credentials or API Host are missing, clearly labeled as sample data.
- Always: keep real AMap credentials out of committed files; show offline typhoon situation map when AMap is not configured.
- Ask first: adding paid map SDKs, adding authentication, changing database engine, storing precise user home addresses remotely.
- Never: commit real API keys, expose API keys to frontend, present risk guidance as official evacuation orders.

## Success Criteria
- User can set/select a home city and see nearest active typhoon distance in kilometers.
- User can see storm strength, pressure, wind speed, movement, track, and forecast points.
- User can see estimated closest approach time and a countdown.
- User can see city wave status for watched cities.
- User can read live-news style typhoon updates from stored/upstream-derived items.
- User can access emergency checklist and first-aid/emergency phone numbers.
- User can view a real AMap map with home marker, typhoon marker, track, forecast path, and distance circle when AMap env vars are configured.
- Backend persists cached storm, city, and news data in SQLite.
- Frontend and backend are separate directories in one repository.

## Open Questions
- QWeather API Host was not provided; implementation uses `QWEATHER_API_HOST` and falls back to sample data until configured.
- The supplied credential appears to be API KEY style. JWT support is documented but requires a private key that was not provided.
- AMap JS API production hardening should use a backend/proxy `serviceHost` instead of front-end `securityJsCode` injection.
