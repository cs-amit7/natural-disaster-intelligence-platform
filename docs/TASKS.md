# TASKS — NDIP (v2)

How to use: one build phase at a time → give the agent the task IDs + linked docs → review → run the checks yourself → commit. Don't start a phase until the previous phase's **gate** passes. You build this yourself; the agent is your pair programmer.

Legend: `[x]` done · `[~]` built, awaiting your checks/commit · `[ ]` todo · Size: S (≤ 1 h) · M (≤ half day) · L (≤ 1 day)

## Build phases (one prompt + one commit each)
| Build phase | Tasks | Status |
|---|---|---|
| 0 | T0.1 scaffold | done |
| 1 | T0.2, T0.5 server foundation | done |
| 2 | T0.3 models + seed | done |
| 3 | T0.4 auth + roles | done |
| 4 | T0.8 ML service base | done |
| 5 | T0.9 CI | done |
| 6 | T0.6, T0.7 client foundation | built — run checks, commit |
| 6B | T0.10 first deploy | next |
| 7 | T1.30 district directory + pilot seed + `/geo` API | |
| 8 | T1.10–T1.14, T1.31 ingestion, heavy-rainfall rule, heatwave rules, risk APIs | |
| 9 | T1.1–T1.7, T1.32 pilot region, data, flood severity model (offline work) | |
| 10 | T1.8, T1.9 heatwave hybrid + ML endpoints (`flood-severity`, `heatwave`) | |
| 11 | T1.35, T1.34, T1.18, T1.20 status badges, Risk Assessment page, map, risk detail | |
| 12 | T1.15, T1.16, T1.36, T1.19 citizen reporting, SOS, public feed | |
| 13 | T1.17, T1.21–T1.25 shelters + dashboard v1 | |
| 14 | T1.33 Flood Assessment page | |
| 15 | T1.26–T1.29 P1 quality gate | |
| P2 phases | T2.x (see below) | |

## Phase 0 — Foundation
**Gate:** repo runs locally, CI green, app deployed.
- [x] **T0.1 (S)** Monorepo skeleton, `.gitignore`, `AGENTS.md`, `.env.example`s.
- [x] **T0.2 (M)** Server base: config validation, logger, error handler, `/health`.
- [x] **T0.3 (M)** Mongoose models + indexes + seed.
- [x] **T0.4 (M)** Auth: register/login/logout/refresh/me, JWT cookies, roles.
- [x] **T0.5 (S)** Rate limiting, CORS allow-list, helmet.
- [~] **T0.6 (M)** Client base: Vite + React Router, layout, auth context, API client, role guards, "Official access required" page.
- [~] **T0.7 (S)** Leaflet base map + legend.
- [x] **T0.8 (S)** ML service base: FastAPI, `/health`, `X-ML-Key`, error shape.
- [x] **T0.9 (M)** CI: lint + test (+ audits) for server, client, ml-service.
- [ ] **T0.10 (M)** First deploy of all services + DB + env vars (see DEPLOYMENT).

## Phase 1 — Core (flood trigger + severity, heatwave, heavy rainfall)
**Gate:** all Must P1 requirements in PRD pass the test cases; demo flow works on deployed URLs.

### 1A Geography and pilot
- [ ] **T1.1 (S)** Decide pilot region (ADR-014); document candidate comparison (label availability, rainfall coverage, boundary availability).
- [ ] **T1.30 (L)** District directory: `states`, `districts` (code, aliases, centroid, `coastal`, `boundaryReady`), seed from an open directory source, boundary files for the pilot first, `/api/geo/*` (API_SPEC §8A), name-matching helper with an "unmatched names" log. Replaces the placeholder seed regions.

### 1B Data and ML (offline work; you drive, Claude reviews)
- [ ] **T1.2 (M)** Historical gridded rainfall fetch (Open-Meteo / NASA POWER) for pilot districts → `data/raw`.
- [ ] **T1.3 (M)** Obtain flood-event dataset with severity labels (e.g. INDOFLOODS — verify licence/citation); document source and rules in `data/README.md`.
- [ ] **T1.4 (M)** `build_dataset.py`: match events to directory district codes, build 1/3/5/7/10-day cumulative rainfall + month, enforce monotonic windows, log unmatched; leakage test (TC-M01).
- [ ] **T1.5 (M)** Baselines (month-prior, logistic regression) + metrics script (macro-F1, balanced accuracy, Severe PR-AUC).
- [ ] **T1.32 (M)** Train flood **severity** classifier (RF/GB), chronological + group-aware split, choose cutoff on validation, save model + `metadata.json`; fill ML_SPEC §13.7.
- [ ] **T1.7 (S)** Calibration check; keep `calibrated:false` unless justified.
- [ ] **T1.8 (M)** Heatwave: normals, IMD-style rule engine, ML early-warning model, combiner = max(rule, ML).
- [ ] **T1.9 (M)** ML endpoints: `/predict/flood-severity` (API_SPEC §10.1), `/predict/heatwave`, `/models`, importance; tests. (Phase-4 base returns `MODEL_NOT_LOADED` until models exist.)

### 1C Ingestion and risk APIs
- [ ] **T1.10 (M)** Open-Meteo adapter (forecast + flood API) with timeout/retry/fallback.
- [ ] **T1.11 (M)** Hazard adapter interface + registry + `hazard_catalog` seed (readiness labels).
- [ ] **T1.31 (M)** Heavy-rainfall rule adapter (IMD 24 h categories) + flood **trigger** computation; tune multi-day thresholds from history.
- [ ] **T1.12 (M)** Ingestion job + `POST /internal/ingest` + `ingest_runs`; flood + heatwave adapters; `dataStatus` on every record.
- [ ] **T1.13 (S)** GitHub Actions schedule + keep-warm.
- [ ] **T1.14 (M)** Risk read APIs: `/risks`, `/risks/summary`, `/weather/latest`, `/hazards`, `/models/:hazard/explain`.

### 1D Frontend core
- [ ] **T1.35 (S)** `StatusBadge` component + notice banner + configurable emergency-numbers banner (DESIGN §2.1).
- [ ] **T1.34 (L)** **Risk Assessment page** (DESIGN §4.5): overview cards from `/geo/summary`, state/district selector, hazard readiness cards, indicators, guidance; "Data unavailable" states.
- [ ] **T1.18 (L)** Map page: hazard selector, risk layer, boundaries, shelters, verified reports, weather markers, legend, stale indicator.
- [ ] **T1.20 (M)** Risk detail page: trend, method/source badges, feature importance.

### 1E Citizen
- [ ] **T1.15 (M)** Reports API with severity/state/district; Cloudinary upload; ownership rules; public endpoint (rounded location).
- [ ] **T1.16 (M)** SOS flow.
- [ ] **T1.36 (M)** Public verified-reports feed + hazard filter.
- [ ] **T1.19 (L)** Citizen Reporting hub page (DESIGN §4.11) + report form + My requests (reports).

### 1F Authority v1
- [ ] **T1.17 (M)** Shelters API + seed (migrated into resources in P2).
- [ ] **T1.21 (M)** Dashboard shell with tabs + Overview KPIs.
- [ ] **T1.22 (M)** Incident Management tab: filters (status, hazard, SOS/critical), verify/resolve/reject, reviewer by name/role.
- [ ] **T1.23 (M)** Shelter management UI.
- [ ] **T1.24 (M)** Weather/prediction analytics charts.
- [ ] **T1.25 (S)** Admin: set roles (audit logged).
- [ ] **T1.33 (L)** **Flood Assessment page** + `POST /flood/assess` (API_SPEC §8B): auto/manual rainfall, monotonic validation, trigger gate, conditional severity, ML-down error state.

### 1G Quality
- [ ] **T1.26 (M)** Unit + integration tests to the agreed coverage.
- [ ] **T1.27 (M)** E2E happy path (citizen reports → authority verifies → citizen sees status).
- [ ] **T1.28 (S)** Security pass (TESTING §8).
- [ ] **T1.29 (S)** README + docs updated; Decision Log current.

## Phase 2 — Expansion (cyclone, cold wave, drought, earthquake, fire + operations)
**Gate:** each hazard shows method/source/status; assistance, alerts and resources work end to end.
### Hazards
- [ ] **T2.13 (M)** Cyclone adapter: GDACS ingestion, IMD class normalisation, coastal exposure per district (HAZARD_CATALOG §9).
- [ ] **T2.14 (M)** Cyclone map layer + district exposure card + link to official bulletin.
- [ ] **T2.1 (M)** Cold wave adapter (reuse heatwave pipeline).
- [ ] **T2.2 (M)** Drought SPI adapter; validate on known dry/wet periods.
- [ ] **T2.3 (M)** USGS earthquake adapter + seismic-zone layer + "cannot be predicted" notice.
- [ ] **T2.4 (M)** NASA FIRMS adapter (confidence filter).
- [ ] **T2.5 (M)** Layers/legends for new hazards; multi-hazard area summary (FR-022).
### Operations
- [ ] **T2.6 (M)** Report lifecycle with valid transitions, history, audit logs.
- [ ] **T2.15 (L)** **Assistance requests**: model, API (API_SPEC §8C), citizen form + My Requests, authority queue tab, ticket IDs, status workflow.
- [ ] **T2.17 (L)** **Resources**: model, API (§8E), verified vs sample separation, management tab, allocation (atomic), migrate shelters into resources.
- [ ] **T2.16 (L)** **Official alerts**: model, API (§8D), Alert Management tab, Public Alerts page + banner, expiry job.
- [ ] **T2.8 (M)** Subscriptions + automatic High-risk alerts (dedupe, rate limit) + email provider (ADR-012).
- [ ] **T2.18 (M)** Monitoring tab (`/monitoring/overview`) + admin ingest-failure view.
- [ ] **T2.7 (M)** Rescue task tracking (links to allocations).
- [ ] **T2.10 (M)** Preparedness guides per hazard (static content, labelled reference).
- [ ] **T2.11 (M)** Historical analytics.
- [ ] **T2.12 (S)** Update ML_SPEC / HAZARD_CATALOG / TESTING with results.

## Phase 3 — Stretch
- [ ] **T3.1 (L)** Landslide (dataset, baseline vs RF, hilly districts only).
- [ ] **T3.7 (M)** Thunderstorm/lightning rule layer (HAZARD_CATALOG §10A).
- [ ] **T3.8 (S)** Tsunami alert-only display (§10B).
- [ ] **T3.3 (M)** Nearest shelter + route.
- [ ] **T3.4 (M)** Volunteer registration.
- [ ] **T3.5 (M)** Hindi i18n + PWA basics.
- [ ] **T3.6 (S)** Air-quality layer.
- (T3.2 cyclone moved to **T2.13/T2.14**.)

## Academic / documentation track (parallel)
- [ ] **TA.1** Keep `results-log.md` (metrics, screenshots with fake data only).
- [ ] **TA.2** Export architecture + ER/DFD diagrams from ARCHITECTURE/DESIGN.
- [ ] **TA.3** Draft IEEE paper sections from ML_SPEC §13 + results log (state the conditional-severity framing and limitations plainly).
