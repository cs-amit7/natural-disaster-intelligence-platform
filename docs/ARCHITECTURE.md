# ARCHITECTURE — NDIP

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
