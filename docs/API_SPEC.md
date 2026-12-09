# API_SPEC — NDIP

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
- Error codes: `VALIDATION_ERROR` 400 · `UNAUTHENTICATED` 401 · `FORBIDDEN` 403 · `NOT_FOUND` 404 · `CONFLICT` 409 · `RATE_LIMITED` 429 · `UPSTREAM_ERROR` 502 · `INTERNAL` 500.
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
| POST | `/reports` | citizen+ | multipart: `type, description, lat, lng, priority(optional), image(optional)`. Image ≤ 5 MB, jpeg/png/webp |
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
