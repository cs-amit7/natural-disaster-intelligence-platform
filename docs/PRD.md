# PRD — Natural Disaster Intelligence Platform (NDIP)

| Field | Value |
|---|---|
| Status | Draft v1 (approved scope: phased hazards) |
| Owner | Project team |
| Last updated | 2026-12-03 |
| Related | [ARCHITECTURE](ARCHITECTURE.md) · [DESIGN](DESIGN.md) · [HAZARD_CATALOG](HAZARD_CATALOG.md) · [ML_SPEC](ML_SPEC.md) · [TASKS](TASKS.md) · [DECISION_LOG](DECISION_LOG.md) |

## 1. Problem
Disaster information in India is fragmented: weather and hazard data sit with different agencies, citizens have no easy way to report incidents or see local risk, and authorities lack one place that combines forecasts, citizen reports, shelters, and rescue status.

## 2. Vision
One platform where **hazard risk is predicted or monitored, shown on a map, enriched by citizen reports, and acted on by authorities**.

## 3. Goals
- G1: Show Low / Medium / High risk per area for multiple hazards using one unified risk schema.
- G2: Let citizens report incidents (with photo and location) and request emergency help.
- G3: Give authorities a dashboard to verify reports, view predictions and analytics, and track rescue status.
- G4: Run entirely on free-tier infrastructure.
- G5: Be explainable and honest about method (ML vs index-based vs monitored) — suitable for academic evaluation and an IEEE paper.

## 4. Non-goals
- Predicting earthquakes (not scientifically possible; we monitor and map seismic zones only).
- Replacing official IMD / NDMA warnings (we **aggregate and add**, and always show the data source).
- Native mobile apps, SMS gateway (paid), multi-country support, Kubernetes / microservice sprawl.
- Custom ML for every hazard (only flood, heatwave, and stretch landslide get trained models).

## 5. Personas
| Persona | Needs |
|---|---|
| **Citizen** | See risk near me, report an incident, request help, find shelters, get alerts, read safety guidance |
| **Authority (district officer / responder)** | See all reports, verify/triage, view predictions and analytics, manage shelters, update rescue status |
| **Admin** | Manage users and roles, shelters, hazard thresholds, view audit logs |
| **Viewer / evaluator** | Public read-only map and risk view (no login) |

## 6. Scope by phase
| Phase | Hazards | Platform features |
|---|---|---|
| **P0 Foundation** | — | Monorepo, auth + roles, DB, CI, base map, deploy skeleton |
| **P1 Core** | Flood (ML), Heatwave (rules + ML) | Weather ingestion, prediction service, risk map, citizen reporting, authority dashboard v1, shelters |
| **P2 Expansion** | Cold wave, Drought (SPI), Earthquake (monitor), Forest fire (monitor) | Alerts + subscriptions, report verification workflow, rescue tracking, preparedness guides, analytics |
| **P3 Stretch** | Landslide (ML), Cyclone (alert ingestion) | Nearest-shelter routing, volunteer registration, Hindi UI, PWA/offline basics |

## 7. Functional requirements
Priority: **M** = must, **S** = should, **C** = could.

### 7.1 Prediction and risk (core)
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-001 | System fetches weather (temp, rainfall, humidity, wind, pressure) for configured regions on a schedule | M | P1 |
| FR-002 | System fetches river discharge / flood indicators where available | M | P1 |
| FR-003 | System predicts flood risk and outputs probability + Low/Medium/High | M | P1 |
| FR-004 | System computes heatwave risk (IMD criteria + ML) and outputs Low/Medium/High | M | P1 |
| FR-005 | Every risk record uses the unified schema (hazard, location, level, score, method, source, valid_until) | M | P1 |
| FR-006 | Each risk shows method (ML / index / monitored) and data source | M | P1 |
| FR-007 | Cold wave, drought (SPI), earthquake, forest-fire modules added as hazard plugins | M | P2 |
| FR-008 | Landslide (ML) and cyclone (alert ingestion) modules | C | P3 |
| FR-009 | Model feature-importance view for each ML hazard | S | P2 |

### 7.2 Map
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-020 | Interactive map (Leaflet + OpenStreetMap) with risk-coloured zones | M | P1 |
| FR-021 | Layer toggles per hazard, shelters, citizen reports, live weather markers | M | P1 |
| FR-022 | Click an area to see multi-hazard summary | S | P2 |
| FR-023 | Nearest shelter and route | C | P3 |

### 7.3 Citizen reporting
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-030 | Register / login (email + password) | M | P1 |
| FR-031 | Submit incident: type, description, location (GPS or map pin), optional image | M | P1 |
| FR-032 | Emergency request (SOS) with auto-location, flagged high priority | M | P1 |
| FR-033 | Citizen can view status of own reports | M | P1 |
| FR-034 | Report lifecycle: pending → verified → in-progress → resolved / rejected | M | P2 |
| FR-035 | Basic spam control (rate limit, image size/type limits) | M | P1 |

### 7.4 Authority dashboard
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-040 | View all reports with filters (type, status, area, date) | M | P1 |
| FR-041 | View current risk predictions and weather analytics (charts) | M | P1 |
| FR-042 | Manage shelters (CRUD, capacity, contact) | M | P1 |
| FR-043 | Verify / reject reports; assign rescue status | M | P2 |
| FR-044 | Rescue task tracking (assigned team, status, notes) | S | P2 |
| FR-045 | Historical analytics (events and trends) | S | P2 |
| FR-046 | Role-based access: citizen / authority / admin | M | P1 |

### 7.5 Alerts and guidance
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-050 | Users subscribe to alerts by area + hazard; alerts via email and in-app | S | P2 |
| FR-051 | Alert triggered when risk rises to High (deduplicated, rate-limited) | S | P2 |
| FR-052 | Preparedness guide per hazard (do/don't, emergency contacts) | S | P2 |
| FR-053 | Hindi + English UI; PWA basics | C | P3 |

## 8. Non-functional requirements
| ID | Requirement |
|---|---|
| NFR-01 | Runs on free tiers only (see [DEPLOYMENT](DEPLOYMENT.md)); cold starts tolerated, handled with loading states |
| NFR-02 | Map and dashboard load in a reasonable time on a typical mobile connection; risk data served from DB cache, never computed per page view |
| NFR-03 | Passwords hashed (bcrypt/argon2), JWT in httpOnly cookies, input validation, rate limiting, CORS locked to known origins |
| NFR-04 | ML service not publicly reachable without a shared secret |
| NFR-05 | Every risk shows data source, method, and timestamp; stale data (> configured TTL) is visibly flagged |
| NFR-06 | Code is tested per [TESTING](TESTING.md); CI runs on every PR |
| NFR-07 | Image uploads limited by type and size; stored in object storage, not DB |
| NFR-08 | Accessible UI (colour not the only risk indicator; keyboard navigable) |

## 9. Success metrics
- Pilot region produces risk records on schedule with ≥ the agreed uptime of the ingestion job (target set after first month).
- ML models beat a documented baseline on a time-based test split (see [ML_SPEC](ML_SPEC.md)); numeric targets are set **after** the baseline is measured, not before.
- End-to-end demo: citizen report → authority verifies → status visible to citizen.
- All Must requirements for P1 pass the test cases in [TESTING](TESTING.md).

## 10. Assumptions
- A **pilot region** is chosen (proposed: selected districts of Uttar Pradesh / Delhi-NCR; confirm in [DECISION_LOG](DECISION_LOG.md) ADR-014).
- Open-Meteo free API is acceptable for a non-commercial academic project.
- Real labelled flood/heatwave history is obtainable for the pilot; where it isn't, any synthetic or proxy labels are **declared** in docs and paper.

## 11. Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Thin labelled data for floods | Weak model | Pilot region, proxy labels declared, baseline comparison, report PR-AUC/recall not accuracy |
| Free-tier sleep / quota | Slow first load, missed cron | GitHub Actions scheduled ingestion + keep-warm, DB-cached results |
| Data source outage / schema change | Stale risk | Source adapters with fallback, staleness flag |
| Scope creep (too many hazards) | Unfinished project | Phase gates; P1 must be fully done before P2 |
| Fake reports | Authority overload | Verification workflow, rate limits, auth required |
| Presenting predictions as official warnings | Misleading users | Disclaimer + source labels on every risk |

## 12. Open questions
1. Final pilot region (ADR-014).
2. Email provider for alerts on free tier (ADR-012).
3. Which authority roles are needed beyond one "authority" role (district vs state)?
