# ARCHITECTURE — NDIP (v2, see §11 for additions)

Related: [PRD](PRD.md) · [DESIGN](DESIGN.md) · [API_SPEC](API_SPEC.md) · [ML_SPEC](ML_SPEC.md) · [DEPLOYMENT](DEPLOYMENT.md)

## 1. Overview
Three deployable services plus a scheduler:

```
            ┌───────────────────────────────┐
            │  React app (Vite)             │
            │  Citizen portal │ Authority   │   role-based routes, one build
            └──────────────┬────────────────┘
                           │ HTTPS (JSON, cookies)
            ┌──────────────▼────────────────┐
            │  Node.js + Express API        │  only public backend
            │  auth · reports · shelters    │
            │  risks · alerts · analytics   │
            └───────┬───────────────┬───────┘
                    │               │ HTTPS + shared secret
         ┌──────────▼──────┐   ┌────▼──────────────────┐
         │ MongoDB Atlas   │   │ FastAPI ML service    │
         │ (M0)            │   │ scikit-learn models   │
         └──────────▲──────┘   └────▲──────────────────┘
                    │               │
   ┌────────────────┴───────────────┴───────────────┐
   │ Ingestion job (triggered by GitHub Actions cron)│
   │ weather/hazard APIs → features → ML/rules → DB  │
   └─────────────────────────────────────────────────┘
   External: Open-Meteo · USGS · NASA FIRMS · GDACS · NASA POWER
   Storage:  Cloudinary (images)
```

## 2. Components
| Component | Responsibility | Tech |
|---|---|---|
| **Client** | Citizen portal, authority dashboard, map, charts | React, Vite, React Router, Leaflet, Recharts (or Chart.js) |
| **API (server)** | AuthN/Z, CRUD, risk read APIs, ingestion orchestration, alert dispatch | Node 20, Express, Mongoose, Zod/Joi, JWT, Multer |
| **ML service** | Feature → probability/level for ML hazards; model metadata and feature importance | Python 3.11, FastAPI, scikit-learn, joblib, pandas |
| **Hazard adapters** | One module per hazard returning the unified risk record | Node (monitored/index hazards) or Python (ML hazards) |
| **Database** | Users, reports, shelters, risks, observations, alerts | MongoDB Atlas M0 |
| **Object storage** | Report images | Cloudinary |
| **Scheduler** | Triggers ingestion every N hours; keep-warm ping | GitHub Actions `schedule` |

## 3. Key design principles
1. **Unified hazard schema** — every hazard emits the same record; map, dashboard, and alerts only read this shape.
2. **Precompute, don't compute per request** — risk is calculated by the scheduled job and cached in MongoDB.
3. **Node is the only public backend** — ML service rejects requests lacking the shared secret.
4. **Method transparency** — each record carries `method` (`ml` | `index` | `monitored` | `rules+ml`) and `source`.
5. **Plugin hazards** — adding a hazard = new adapter + catalog entry + UI layer config; no core rewrites.

## 4. Data flow

### 4.1 Ingestion and prediction (scheduled)
1. GitHub Actions calls `POST /api/internal/ingest` with `X-Internal-Key`.
2. Server loads active regions (grid points / district centroids).
3. For each hazard adapter: fetch source data → build features → (ML hazards) call ML service → map to Low/Medium/High.
4. Upsert `hazard_risks` (one current record per hazard+region) and append to `weather_observations` / history.
5. Compare with previous level; if risen to High → enqueue alert evaluation.
6. Return a run summary (counts, failures) and store it in `ingest_runs`.

### 4.2 Citizen report
Client → `POST /api/reports` (multipart) → validate → upload image to Cloudinary → save `reports` (status `pending`, GeoJSON point) → authority sees it → verify/reject → citizen sees status.

### 4.3 Map read
Client → `GET /api/risks?hazard=flood&bbox=...` → DB (indexed) → GeoJSON → Leaflet layer. Stale records flagged by `valid_until`.

## 5. Unified risk record
```json
{
  "hazard": "flood",
  "regionId": "UP-GZB",
  "location": { "type": "Point", "coordinates": [77.43, 28.67] },
  "level": "Medium",
  "score": 0.47,
  "method": "ml",
  "source": ["open-meteo", "flood-model-v1"],
  "computedAt": "2026-12-03T06:00:00Z",
  "validUntil": "2026-12-03T18:00:00Z",
  "explain": { "rain_3d": 0.31, "river_discharge": 0.22 }
}
```

## 6. Security
| Area | Control |
|---|---|
| Auth | bcrypt/argon2 password hashing; JWT in httpOnly, Secure, SameSite cookies; short-lived access + refresh |
| AuthZ | Role middleware (`citizen`, `authority`, `admin`); ownership checks on reports |
| Input | Schema validation on every route; Mongo operator injection sanitised |
| Abuse | Rate limiting (global + stricter on auth and report creation); image type/size limits |
| Service-to-service | ML service requires `X-ML-Key`; ingest endpoint requires `X-Internal-Key` |
| Secrets | Env vars only; `.env.example` committed, `.env` never |
| Transport | HTTPS only in prod; CORS allow-list |
| Privacy | Store minimum personal data; reports show approximate location to non-authority users (design option, see DESIGN) |
| Audit | `audit_logs` for role changes, report status changes, shelter edits |
| Dependencies | `npm audit` / `pip-audit` in CI |

## 7. Reliability and failure handling
- Adapters have timeouts, retries with backoff, and a **per-source fallback** (e.g. forecast failure → keep last record, mark stale).
- A failed hazard never fails the whole ingest run; failures are logged in `ingest_runs`.
- Free-tier cold start: client shows loading state; keep-warm ping before ingestion; health endpoints on every service.

## 8. Scalability notes (honest scope)
Designed for a pilot region and demo load. Growth path if needed: move ingestion to a queue/worker, add Redis cache, move ML to a dedicated host. Not required for the academic scope.

## 9. Repo structure
```
/client/src/{pages,components,features,api,i18n}
/server/src/{routes,controllers,models,middleware,services,hazards,jobs,utils}
/ml-service/{app,training,models,data,tests}
/docs
/.github/workflows
```

## 10. Observability
Structured JSON logs, `/health` endpoints, `ingest_runs` collection, simple admin view of last run status.

## 11. v2 additions

### 11.1 New modules (all inside the existing Node API; no new services)
| Module | Responsibility | Collections |
|---|---|---|
| **geo** | State/district directory, boundaries, name matching | `states`, `districts`, `district_boundaries` |
| **floodAssessment** | Orchestrates rainfall fetch → trigger rule → ML severity call → response; logs assessments | `flood_assessments` |
| **assistance** | Aid-request tickets, status workflow, allocation | `assistance_requests` |
| **alerts** | Official alerts + automatic High-risk alerts, expiry job | `alerts`, `subscriptions` |
| **resources** | Teams/shelters/supplies/equipment, readiness, verified vs sample, allocation | `resources` |
| **monitoring** | Aggregates ingest runs, freshness, source and model status | `ingest_runs` (read) |
| **hazardCatalog** | Config + readiness labels for the Risk Assessment cards | `hazard_catalog` |

### 11.2 Flood assessment flow (on demand, authority/admin)
1. Client `POST /api/flood/assess` (district code + date + mode).
2. Server resolves the district from the directory (reject unmatched).
3. `auto`: fetch 10-day gridded rainfall from Open-Meteo (timeout/retry; failure → `RAINFALL_UNAVAILABLE`, never zeros). `manual`: validate monotonic inputs.
4. Compute the **trigger** (IMD 24 h category + tuned accumulation).
5. Call ML `POST /predict/flood-severity` (key-protected). If the ML service is down → `MODEL_UNAVAILABLE 503` (retryable).
6. Compose response (trigger, conditional severity, notes), store in `flood_assessments`, return.

### 11.3 Data-status propagation
Every risk, resource and rainfall record carries `dataStatus`. The API never returns a number for `unavailable`; the client renders a single `StatusBadge` component (see DESIGN §2.1). Sample records are excluded from verified aggregates **in the query layer**, not only in the UI.

### 11.4 Cyclone ingestion
A scheduled adapter pulls GDACS events inside the Bay of Bengal / Arabian Sea boxes, normalises intensity to the IMD classes, and for each coastal district computes distance/approach and forecast gusts to produce the unified risk record (`method: alert`).

### 11.5 Security additions
- Role checks on all new routes: assistance create = citizen+, triage/allocate/alerts/resources write = authority+, verify resource = admin.
- Ticket IDs are random (not sequential) to avoid enumeration; ownership checks on `/assistance/:ticketId`.
- Phone numbers stripped from responses for non-owner/non-authority callers; reviewer email never returned (display name/role only).
- Allocation uses an atomic update (`$inc` with a guard on available quantity) to avoid over-allocation under concurrency.
- Alert text is plain text (no HTML) and length-limited; every create/cancel audit-logged.
