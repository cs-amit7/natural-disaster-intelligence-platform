# TASKS — NDIP

How to use: one task at a time → give the agent the task ID + linked docs → review → test → commit. Tick boxes as you finish. Don't start a phase until the previous phase's **gate** passes.

Legend: `[ ]` todo · `[~]` in progress · `[x]` done · Size: S (≤ 1 h) · M (≤ half day) · L (≤ 1 day)

## Phase 0 — Foundation
**Gate:** repo runs locally, CI green, empty app deployed.

- [ ] **T0.1 (S)** Create monorepo skeleton (`client`, `server`, `ml-service`, `docs`, `.github`), root `.gitignore`, `AGENTS.md`, `.env.example` files.
- [ ] **T0.2 (M)** Server base: Express app, config loader, error handler, `/health`, request logging, Zod/Joi validation helper.
- [ ] **T0.3 (M)** MongoDB connection + Mongoose models (`users`, `regions`, `shelters`, `reports`, `hazard_risks`, `weather_observations`, `ingest_runs`, `audit_logs`) per DESIGN §6, with indexes.
- [ ] **T0.4 (M)** Auth: register/login/logout/refresh/me, bcrypt, JWT cookies, role middleware. Tests.
- [ ] **T0.5 (S)** Rate limiting, CORS allow-list, helmet.
- [ ] **T0.6 (M)** Client base: Vite + React Router, layout, auth context, API client, protected routes by role.
- [ ] **T0.7 (S)** Leaflet base map page with OSM tiles.
- [ ] **T0.8 (S)** ML service base: FastAPI app, `/health`, `X-ML-Key` check, config.
- [ ] **T0.9 (M)** CI: lint + test for server, client, ml-service on PR (GitHub Actions).
- [ ] **T0.10 (M)** First deploy of all three services + DB + env vars (see DEPLOYMENT).

## Phase 1 — Core (flood + heatwave)
**Gate:** all Must P1 requirements in PRD pass test cases; demo flow works on deployed URLs.

### 1A Data and ML
- [ ] **T1.1 (S)** Decide pilot region + define `regions` seed data (ADR-014).
- [ ] **T1.2 (M)** Historical data fetch script (Open-Meteo / NASA POWER) → `data/raw`.
- [ ] **T1.3 (M)** Collect flood event labels; document matching rules in `data/README.md`.
- [ ] **T1.4 (M)** `build_dataset.py`: features + horizon labels, no leakage; unit test that features at `t` use only data ≤ `t`.
- [ ] **T1.5 (M)** Baselines (rainfall threshold, logistic regression) + metrics script.
- [ ] **T1.6 (M)** Train flood Random Forest, time-based split, save model + `metadata.json`; fill table in ML_SPEC §7.
- [ ] **T1.7 (S)** Calibration check + threshold selection on validation.
- [ ] **T1.8 (M)** Heatwave: normals computation, rule engine, ML early-warning model, hybrid combiner.
- [ ] **T1.9 (M)** `/predict/flood`, `/predict/heatwave`, `/models`, importance endpoints + tests.

### 1B Ingestion and risk API
- [ ] **T1.10 (M)** Open-Meteo adapter (forecast + flood API) with timeout/retry/fallback.
- [ ] **T1.11 (M)** Hazard adapter interface + registry; flood and heatwave adapters.
- [ ] **T1.12 (M)** Ingestion job + `POST /internal/ingest` + `ingest_runs` logging.
- [ ] **T1.13 (S)** GitHub Actions scheduled workflow calling ingest (+ keep-warm).
- [ ] **T1.14 (M)** Risk read APIs: `/risks`, `/risks/summary`, `/weather/latest`, `/hazards`, `/models/:hazard/explain`.

### 1C Citizen and map
- [ ] **T1.15 (M)** Reports API: create (with Cloudinary upload), mine, public, detail. Validation + limits.
- [ ] **T1.16 (M)** SOS flow (priority flag, auto-location).
- [ ] **T1.17 (M)** Shelters API + seed data.
- [ ] **T1.18 (L)** Map page: hazard selector, risk layer, shelters, public reports, weather markers, legend, stale indicator.
- [ ] **T1.19 (M)** Citizen pages: register/login, report form (map pin + GPS + photo), my reports.
- [ ] **T1.20 (M)** Risk detail page: trend chart, method/source badges, feature importance.

### 1D Authority dashboard v1
- [ ] **T1.21 (M)** Dashboard overview (KPIs, active High risks).
- [ ] **T1.22 (M)** Reports table + filters + detail panel.
- [ ] **T1.23 (M)** Shelter management UI (CRUD).
- [ ] **T1.24 (M)** Weather/prediction analytics charts.
- [ ] **T1.25 (S)** Admin: set roles (audit logged).

### 1E Quality
- [ ] **T1.26 (M)** Unit + integration tests to coverage agreed in TESTING.
- [ ] **T1.27 (M)** E2E happy path (citizen reports → authority sees it).
- [ ] **T1.28 (S)** Security pass (checklist in TESTING §8).
- [ ] **T1.29 (S)** README + docs updated; Decision Log current.

## Phase 2 — Expansion (cold wave, drought, earthquake, fire)
**Gate:** each new hazard shows on map with method/source; report workflow + alerts working.

- [ ] **T2.1 (M)** Cold wave adapter (reuse heatwave pipeline) + catalog entry + tests.
- [ ] **T2.2 (M)** Drought SPI adapter (gamma fit, windows) + validation against known dry/wet periods.
- [ ] **T2.3 (M)** USGS earthquake adapter + seismic-zone static layer + "cannot be predicted" disclaimer.
- [ ] **T2.4 (M)** NASA FIRMS adapter (confidence filter, clustering) + tests.
- [ ] **T2.5 (M)** Map layers + legends for new hazards; multi-hazard area summary (FR-022).
- [ ] **T2.6 (M)** Report lifecycle with valid transitions, status history, audit logs (FR-034, FR-043).
- [ ] **T2.7 (M)** Rescue task tracking (assign team, status, notes).
- [ ] **T2.8 (M)** Subscriptions + alert evaluation (rise-to-High, dedupe) + email via chosen provider.
- [ ] **T2.9 (S)** In-app alerts feed.
- [ ] **T2.10 (M)** Preparedness guides per hazard (static content).
- [ ] **T2.11 (M)** Historical analytics for authority.
- [ ] **T2.12 (S)** Update ML_SPEC/HAZARD_CATALOG/TESTING with new hazard results.

## Phase 3 — Stretch
**Gate:** optional; ship only if P2 is stable.

- [ ] **T3.1 (L)** Landslide: dataset, baseline vs RF, adapter (hilly districts only).
- [ ] **T3.2 (M)** Cyclone alert ingestion (GDACS/IMD) + map layer.
- [ ] **T3.3 (M)** Nearest shelter + route.
- [ ] **T3.4 (M)** Volunteer registration.
- [ ] **T3.5 (M)** Hindi i18n + PWA basics.
- [ ] **T3.6 (S)** Air-quality layer (optional).

## Academic / documentation track (parallel)
- [ ] **TA.1** Keep a results log (metrics, screenshots) as features land.
- [ ] **TA.2** Export architecture + ER/DFD diagrams from ARCHITECTURE/DESIGN.
- [ ] **TA.3** Draft IEEE paper sections from ML_SPEC + results log.
