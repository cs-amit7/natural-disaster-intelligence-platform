# API_SPEC — NDIP (v2)

Related: [ARCHITECTURE](ARCHITECTURE.md) · [DESIGN](DESIGN.md) · [ML_SPEC](ML_SPEC.md)

> Source of truth for frontend ↔ backend contracts. Update this file **before** changing an endpoint. Consider generating OpenAPI from it later.

## 1. Conventions
- Base path: `/api`, JSON, UTF-8. Dates are ISO-8601 UTC.
- Auth: httpOnly cookie `access_token` (JWT). Roles: `citizen`, `authority`, `admin`.
- Locations: GeoJSON `Point` with `[longitude, latitude]`.
- Pagination: `?page=1&limit=20` → `{ data, page, limit, total }`.
- Success: `{ "data": ... }`. Error:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```
- Error codes (v2 adds `MODEL_UNAVAILABLE` 503, `RAINFALL_UNAVAILABLE` 502, `DISTRICT_NOT_MATCHED` 422, `BOUNDARY_UNAVAILABLE` 404, `INVALID_TRANSITION` 400, `INSUFFICIENT_QUANTITY` 409): `VALIDATION_ERROR` 400 · `UNAUTHENTICATED` 401 · `FORBIDDEN` 403 · `NOT_FOUND` 404 · `RATE_LIMITED` 429 · `UPSTREAM_ERROR` 502 · `INTERNAL` 500.
- Rate limits (suggested): auth 10/min/IP, report create 5/min/user, others 100/min/IP.

## 2. Auth
| Method | Path | Auth | Body | Result |
|---|---|---|---|---|
| POST | `/auth/register` | public | `{name,email,password}` | 201 user (role=citizen) |
| POST | `/auth/login` | public | `{email,password}` | sets cookies, returns user |
| POST | `/auth/logout` | user | — | clears cookies |
| POST | `/auth/refresh` | cookie | — | rotates access token |
| GET | `/auth/me` | user | — | current user |

## 3. Risks and weather
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/risks` | public | Query: `hazard`, `regionId`, `level`, `bbox=minLng,minLat,maxLng,maxLat`. Returns list of unified risk records |
| GET | `/risks/:hazard/:regionId` | public | Current record + `?history=7d` trend |
| GET | `/risks/summary` | public | Per region multi-hazard summary |
| GET | `/weather/latest` | public | Latest observation per region (for markers) |
| GET | `/weather/:regionId` | authority | Time series, `from`, `to` |
| GET | `/hazards` | public | Hazard catalog (id, label, method, phase, enabled) |
| GET | `/models/:hazard/explain` | public | Feature importance + model version (ML hazards) |

Risk record example → see [ARCHITECTURE §5](ARCHITECTURE.md).

## 4. Reports
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/reports` | citizen+ | multipart: `type, severity, description, lat, lng, stateCode, districtCode, address(optional), priority(optional), image(optional)`. Image ≤ 5 MB, jpeg/png/webp |
| GET | `/reports/mine` | user | Own reports |
| GET | `/reports` | authority+ | Filters: `status,type,priority,regionId,from,to,bbox` + pagination |
| GET | `/reports/public` | public | Verified only, location rounded |
| GET | `/reports/:id` | owner / authority+ | Full detail + `statusHistory` |
| PATCH | `/reports/:id/status` | authority+ | `{status, note}`; valid transitions only; writes audit log |
| POST | `/reports/:id/assign` | authority+ | `{team, note}` creates/updates rescue task (P2) |

Valid status transitions: `pending → verified | rejected`, `verified → in_progress`, `in_progress → resolved`.

Report `type` enum: `flood`, `heatwave`, `coldwave`, `drought`, `earthquake`, `fire`, `landslide`, `cyclone`, `other`.

## 5. Shelters
| Method | Path | Auth |
|---|---|---|
| GET | `/shelters` (`bbox`, `near=lng,lat&radius`) | public |
| POST | `/shelters` | authority+ |
| PATCH | `/shelters/:id` | authority+ |
| DELETE | `/shelters/:id` | admin |

## 6. Alerts and subscriptions (P2)
| Method | Path | Auth |
|---|---|---|
| GET | `/alerts` | public (recent) |
| POST | `/subscriptions` | user `{regionId, hazards[], channels[]}` |
| GET | `/subscriptions/mine` | user |
| DELETE | `/subscriptions/:id` | owner |

## 7. Analytics (authority)
| Method | Path | Notes |
|---|---|---|
| GET | `/analytics/overview` | KPIs: open reports, SOS count, High risks, shelters occupancy |
| GET | `/analytics/reports` | counts by type/status/time |
| GET | `/analytics/risks` | risk level distribution over time |

## 8. Admin
| Method | Path | Notes |
|---|---|---|
| GET | `/admin/users` | list |
| PATCH | `/admin/users/:id/role` | audit logged |
| GET | `/admin/ingest-runs` | latest runs |
| GET | `/admin/audit-logs` | filters |

## 8A. Geography (public)
| Method | Path | Notes |
|---|---|---|
| GET | `/geo/states` | `[{code,name,type}]` |
| GET | `/geo/districts?stateCode=` | `[{code,name,stateCode,coastal,boundaryReady}]` |
| GET | `/geo/districts/:code` | District detail incl. centroid, aliases |
| GET | `/geo/districts/:code/boundary` | Simplified GeoJSON; `404 BOUNDARY_UNAVAILABLE` when `boundaryReady=false`; cacheable |
| GET | `/geo/summary` | `{states, districts, boundaryReady, hazardsActive}` for the Risk Assessment cards |

## 8B. Flood Assessment (authority+)
`POST /flood/assess`
```json
{ "districtCode": "…", "date": "2026-12-01", "mode": "auto" }
```
Manual mode adds `"rainfall": { "d1": 18.7, "d3": 19, "d5": 20.5, "d7": 34, "d10": 35.7 }` (mm).
Validation: all values ≥ 0 and `d1 ≤ d3 ≤ d5 ≤ d7 ≤ d10`, else `422 VALIDATION_ERROR` naming the violated pair. Unknown district → `404`. Date must not be in the future (beyond the supported forecast window).

Response `200`:
```json
{
  "data": {
    "district": { "code": "…", "name": "…", "stateName": "…" },
    "date": "2026-12-01",
    "rainfall": { "d1": 0.0, "d3": 0.0, "d5": 0.0, "d7": 0.0, "d10": 0.3,
                  "source": "open-meteo", "freshness": "near-real-time", "coverage": "complete" },
    "trigger": { "level": "none", "basis": "24h rainfall below IMD 'heavy' category" },
    "severity": { "class": "Flood", "score": 0.80, "cutoff": 0.50, "calibrated": false,
                  "modelVersion": "flood-sev-2026.12.1",
                  "note": "Applies only if a flood occurs. Relative score, not a probability." },
    "warnings": []
  }
}
```
Errors: `MODEL_UNAVAILABLE 503` (`retryable: true`), `RAINFALL_UNAVAILABLE 502` (auto mode, source failed — never zero-filled), `DISTRICT_NOT_MATCHED 422`.
`GET /flood/assessments` — authority+: history with filters `districtCode, from, to`.

## 8C. Emergency assistance requests
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/assistance` | citizen+ | `{category, description, peopleCount, contactPhone, lat, lng, stateCode, districtCode, address?}` → returns `ticketId` |
| GET | `/assistance/mine` | user | own tickets with history |
| GET | `/assistance` | authority+ | filters `status, category, stateCode, districtCode, from, to` + pagination |
| GET | `/assistance/:ticketId` | owner / authority+ | detail incl. allocations |
| PATCH | `/assistance/:ticketId/status` | authority+ | `{status, note}`; audit logged |
| POST | `/assistance/:ticketId/allocate` | authority+ | `{resourceId, qty, note}`; fails `409 INSUFFICIENT_QUANTITY` if not enough available; updates resource quantities/status atomically |

Categories: `food_water`, `medical`, `evacuation`, `shelter`, `rescue`, `other`.
Transitions: `pending_review → approved | rejected`, `approved → in_progress`, `in_progress → fulfilled`. Anything else → `400 INVALID_TRANSITION`.
`ticketId` format: `AST-YYYYMMDD-XXXXXX` (6 random uppercase hex/alphanumerics, unique-checked). `contactPhone` is omitted from responses to non-owner, non-authority users.

## 8D. Official alerts
Extends §6 (`GET /alerts` returns both `origin: official` and `origin: auto`).
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/alerts` | public | Active alerts; filters `hazard, stateCode, districtCode, origin` |
| GET | `/alerts/:id` | public | detail |
| POST | `/alerts` | authority+ | `{title, message, hazard, level, regionScope, validFrom, validUntil, sourceUrl?}`; `validUntil` required |
| PATCH | `/alerts/:id` | authority+ | edit while active |
| POST | `/alerts/:id/cancel` | authority+ | `{reason}`; audit logged |

## 8E. Resources
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/resources` | authority+ (public summary only for `/summary`) | filters `type, status, stateCode, districtCode, dataStatus=verified|sample, q` + pagination |
| GET | `/resources/summary` | authority+ | `{coverage:{states,districts}, verified:{records,available,deployed,standby,unavailable}, sample:{records}}` — **sample never included in verified numbers** |
| POST | `/resources` | authority+ | created as `dataStatus: sample` unless an admin creates it with `verified` |
| PATCH | `/resources/:id` | authority+ | status, quantities, assignment |
| POST | `/resources/:id/verify` | admin | sets `dataStatus: verified`, `verifiedBy/At`; audit logged |
| DELETE | `/resources/:id` | admin | |

## 8F. Monitoring (authority+)
`GET /monitoring/overview` → `{ lastIngest:{startedAt,finishedAt,ok,failures[]}, hazards:[{id, lastComputedAt, stale, dataStatus}], sources:[{name, ok, lastSuccessAt}], models:[{id, version, trainedAt}] }`.
Dashboard overview (`GET /analytics/overview`) additionally returns `pendingAssistance`, `activeAlerts`, `highSevereRisks`.

## 9. Internal
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/internal/ingest` | header `X-Internal-Key` | Optional body `{hazards:[...], regionIds:[...]}`; returns run summary |
| GET | `/health` | public | `{status, uptime, version}` |

## 10. ML service contract (Node → FastAPI)
Auth header: `X-ML-Key`. Base: `ML_SERVICE_URL`.

`POST /predict/{hazard}` — `hazard ∈ flood | heatwave | landslide`

Request:
```json
{
  "regionId": "UP-GZB",
  "asOf": "2026-12-03T06:00:00Z",
  "features": { "rain_1d": 12.4, "rain_3d": 40.1, "rain_7d": 88.0,
                "humidity": 82, "river_discharge": 310.5, "month": 12 }
}
```
Response:
```json
{
  "hazard": "flood",
  "probability": 0.47,
  "level": "Medium",
  "modelVersion": "flood-rf-2026.12.1",
  "featureContributions": { "rain_3d": 0.31, "river_discharge": 0.22 },
  "warnings": []
}
```
Other endpoints: `GET /models` (versions, training date, metrics), `GET /models/{hazard}/importance`, `GET /health`.
Missing/invalid features → 422 with field list; Node must then mark the risk as stale, not guess.

## 10.1 Flood severity (conditional classifier)
`POST /predict/flood-severity` (header `X-ML-Key`)

Request:
```json
{ "districtCode": "…", "asOf": "2026-12-01",
  "features": { "rain_1d": 18.7, "rain_3d": 19, "rain_5d": 20.5, "rain_7d": 34, "rain_10d": 35.7, "month": 12 } }
```
Validation: required numeric fields ≥ 0, `month` 1–12, monotonic `rain_1d ≤ rain_3d ≤ rain_5d ≤ rain_7d ≤ rain_10d` → else `422` listing the violated pair.

Response:
```json
{ "hazard": "flood-severity", "severityClass": "Severe Flood", "score": 0.80, "cutoff": 0.50,
  "calibrated": false, "modelVersion": "flood-sev-2026.12.1",
  "featureContributions": { "rain_7d": 0.21, "month": 0.18 }, "warnings": [] }
```
`score` is a **relative class score, not a probability**. Model missing/not loaded → `503 MODEL_NOT_LOADED` (Node maps this to `MODEL_UNAVAILABLE` for clients). The earlier occurrence-style `/predict/flood` stays reserved but is **not implemented** in P1 (see [ML_SPEC §13](ML_SPEC.md)).

Node-side flood assessment orchestration: fetch/validate rainfall → compute trigger (rule) → call `/predict/flood-severity` → compose the response in §8B.

