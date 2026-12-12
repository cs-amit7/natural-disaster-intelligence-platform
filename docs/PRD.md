# PRD — Natural Disaster Intelligence Platform (NDIP)

| Field | Value |
|---|---|
| Status | Draft v2 |
| Owner | Project team |
| Last updated | 2026-12-12 |
| Changes in v2 | Risk Assessment and Flood Assessment pages, district directory, assistance requests, official alerts, resource management, data-status labels, monitoring tab; flood module reframed (rainfall trigger + conditional severity); cyclone promoted to P2; heavy rainfall, thunderstorm/lightning and tsunami alerts added |
| Related | [ARCHITECTURE](ARCHITECTURE.md) · [DESIGN](DESIGN.md) · [API_SPEC](API_SPEC.md) · [HAZARD_CATALOG](HAZARD_CATALOG.md) · [ML_SPEC](ML_SPEC.md) · [TASKS](TASKS.md) · [DECISION_LOG](DECISION_LOG.md) |

## 1. Problem
Disaster information in India is fragmented: weather and hazard data sit with different agencies, citizens have no easy way to report incidents or ask for help, and authorities lack one place that combines hazard indicators, citizen reports, aid requests, resources, and alerts.

## 2. Vision
One platform where **hazard risk is assessed and monitored, shown on a map, enriched by citizen reports, and acted on by authorities** — and where every number says honestly whether it is verified, live, sample, or unavailable.

## 3. Goals
- G1: Show Low / Medium / High risk per area for multiple hazards using one unified risk schema.
- G2: Let citizens report incidents, request emergency assistance, and raise SOS, and track the status of each.
- G3: Give authorities a dashboard to triage reports and aid requests, allocate resources, publish official alerts, and monitor data health.
- G4: Provide a district-level Risk Assessment view across states/UTs, starting with a pilot region.
- G5: Run entirely on free-tier infrastructure.
- G6: Be explainable and honest about method (rule, ML, index, monitored, alert-only) and data status (verified, live, sample, unavailable) — suitable for academic evaluation and an IEEE paper.

## 4. Non-goals
- Predicting earthquakes (not possible; we monitor and map seismic zones).
- Producing our own cyclone track or storm-surge forecasts (we aggregate official/aggregated alerts and compute coastal exposure).
- Replacing official IMD / NDMA / INCOIS warnings — we aggregate and add context and always show the source.
- Native mobile apps, paid SMS gateway, multi-country support, Kubernetes / microservice sprawl.
- Custom ML for every hazard (only flood severity, heatwave early-warning, and stretch landslide get trained models).
- Automated rescue dispatch guarantees. The platform supports decisions; humans decide.

## 5. Personas
| Persona | Needs |
|---|---|
| **Visitor** (no login) | See risk overview, map, public alerts, safety guides, verified community reports |
| **Citizen** | Everything above + submit observations, request emergency assistance, SOS, track own tickets, subscribe to alerts |
| **Authority (official)** | Triage incidents and assistance requests, allocate resources, publish alerts, run flood assessments, monitor system health |
| **Admin** | Manage users and roles, district directory, hazard thresholds, mark resource records as verified, audit logs |

## 6. Scope by phase
| Phase | Hazards | Platform features |
|---|---|---|
| **P0 Foundation** | — | Monorepo, auth + roles, DB, CI, client shell with role guards and base map (built through build-phase 6) |
| **P1 Core** | Flood (rainfall trigger + conditional severity), Heatwave (rules + ML), Heavy rainfall (rule) | District directory, Risk Assessment page, Flood Assessment page, weather ingestion, risk map, citizen reporting + SOS, public verified feed, shelters, authority dashboard v1 (overview + incidents), data-status badges |
| **P2 Expansion** | Cyclone (alerts + coastal exposure), Cold wave, Drought (SPI), Earthquake (monitor), Forest fire (monitor) | Assistance requests, official alert management + subscriptions, resource management + allocation, report workflow, Monitoring tab, analytics, preparedness guides |
| **P3 Stretch** | Landslide, Thunderstorm/lightning, Tsunami alerts (alert-only), Air quality | Nearest-shelter routing, volunteer registration, Hindi UI, PWA/offline basics |

## 7. Functional requirements
Priority: **M** must · **S** should · **C** could. IDs from v1 are kept; new groups start at FR-060.

### 7.1 Prediction and risk
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-001 | Fetch weather (temp, rainfall, humidity, wind, pressure) for configured regions on a schedule | M | P1 |
| FR-002 | Fetch river discharge / flood indicators where available | M | P1 |
| FR-003 | **Flood module in two parts:** (a) rainfall trigger check, (b) conditional severity classifier (Flood vs Severe Flood) with a relative score — see [ML_SPEC §13](ML_SPEC.md) | M | P1 |
| FR-004 | Heatwave risk from IMD-style criteria + ML early warning, shown as Low/Medium/High | M | P1 |
| FR-005 | Every risk record uses the unified schema (hazard, location, level, score, method, source, dataStatus, valid_until) | M | P1 |
| FR-006 | Each risk shows method and data source | M | P1 |
| FR-007 | Cold wave, drought (SPI), earthquake monitor, forest-fire monitor as hazard plugins | M | P2 |
| FR-008 | Landslide, thunderstorm/lightning, tsunami alerts (alert-only), air quality | C | P3 |
| FR-009 | Feature-importance view for each ML hazard | S | P2 |
| FR-010 | Heavy-rainfall rule using IMD 24-hour categories; feeds the flood trigger | M | P1 |
| FR-011 | Cyclone: ingest active systems/alerts for Bay of Bengal and Arabian Sea, classify intensity, compute exposure for coastal districts, link to the official bulletin | M | P2 |
| FR-012 | Flood Assessment page for officials (see §7.6) | M | P1 |

### 7.2 Map
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-020 | Interactive map (Leaflet + OpenStreetMap) with risk-coloured areas | M | P1 |
| FR-021 | Layer toggles per hazard, shelters/resources, verified reports, live weather markers | M | P1 |
| FR-022 | Click an area for a multi-hazard summary | S | P2 |
| FR-023 | Nearest shelter and route | C | P3 |
| FR-024 | Cyclone track/position layer, earthquake and fire event layers | M | P2 |

### 7.3 Citizen reporting
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-030 | Register / login (email + password) | M | P0 |
| FR-031 | Submit observation: incident type, observed severity, state/district, GPS or map pin, address/landmark, description, optional image | M | P1 |
| FR-032 | Emergency SOS with auto-location, flagged high priority | M | P1 |
| FR-033 | Citizen can view status of own reports | M | P1 |
| FR-034 | Report lifecycle: pending → verified → in_progress → resolved / rejected | M | P2 |
| FR-035 | Spam control (rate limit, image size/type limits) | M | P1 |
| FR-036 | Reporting hub with quick actions: Submit observation, Request assistance, SOS, My requests, Public alerts, Safety guide | M | P1 |
| FR-037 | Public feed of **verified** community reports with hazard filter (rounded location) | M | P1 |

### 7.4 Authority dashboard
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-040 | List all reports with filters (status, hazard, SOS/critical only) | M | P1 |
| FR-041 | Risk predictions and weather analytics | M | P1 |
| FR-042 | Dashboard overview KPIs: active alerts, pending triage, pending assistance requests, verified incidents, high/severe risk records | M | P1 |
| FR-043 | Verify / resolve / reject reports with notes; reviewer shown by name/role only | M | P2 |
| FR-044 | Rescue task tracking | S | P2 |
| FR-045 | Historical analytics | S | P2 |
| FR-046 | Role-based access: citizen / authority / admin; restricted pages show an "Official access required" explanation | M | P0 |

### 7.5 Alerts and guidance
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-050 | Subscribe to alerts by area + hazard (email + in-app) | S | P2 |
| FR-051 | Auto-alert when a risk rises to High (dedupe, rate limit) | S | P2 |
| FR-052 | Preparedness guide per hazard, labelled as reference content (not AI-generated) | S | P2 |
| FR-053 | Hindi + English UI; PWA basics | C | P3 |

### 7.6 Risk Assessment, geography, Flood Assessment
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-060 | Risk Assessment landing page: overview cards, state/district selector, per-hazard readiness cards, risk indicators, summary + preparedness guidance | M | P1 |
| FR-061 | District directory: states/UTs → districts with codes, centroid, boundary-ready flag, coastal flag; one source of truth used by every dropdown | M | P1 |
| FR-062 | District boundaries (simplified polygons) on the map where available; clearly mark districts without boundaries | S | P1 |
| FR-063 | Flood Assessment (authority/admin): choose district + date; fetch 10-day rainfall automatically (with source, freshness, coverage) or enter 1/3/5/7/10-day values manually with monotonic validation (1d ≤ 3d ≤ 5d ≤ 7d ≤ 10d) | M | P1 |
| FR-064 | Flood Assessment result: trigger status, conditional severity class, score vs cutoff, plain-language explanation, "relative score — not a probability" notice, inputs used. If trigger = none the headline is "No rainfall trigger detected" and severity is shown only as a conditional "if a flood occurs" note | M | P1 |
| FR-065 | Clear error state when the ML service is unavailable (retryable) | M | P1 |

### 7.7 Emergency assistance requests
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-070 | Citizen submits request: category (food/drinking water, medical, evacuation, shelter, rescue, other), people count, contact phone, location (GPS/state/district/landmark), description | M | P2 |
| FR-071 | System generates a unique ticket ID `AST-YYYYMMDD-XXXXXX` | M | P2 |
| FR-072 | Status workflow: pending_review → approved/rejected → in_progress → fulfilled, with status history and notes | M | P2 |
| FR-073 | Authorities see a queue, update status, add notes | M | P2 |
| FR-074 | Authorities allocate a resource to a request (quantity, note); allocation is recorded and reduces available quantity | M | P2 |
| FR-075 | Citizens see their tickets and history under "My Requests" | M | P2 |
| FR-076 | Contact phone visible only to authorities and the requester | M | P2 |

### 7.8 Official alerts
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-080 | Authority composes an alert: hazard, level (advisory/watch/warning), regions, title, message, valid-from/until, optional source link | M | P2 |
| FR-081 | Publish, edit, cancel; alerts auto-expire | M | P2 |
| FR-082 | Public Alerts page and banner show active official alerts; automatic High-risk alerts are visibly marked as automatic | M | P2 |
| FR-083 | Subscribed users are notified (email/in-app) | S | P2 |
| FR-084 | Every create/cancel is audit logged | M | P2 |

### 7.9 Resource management
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-090 | Resource types: rescue team, shelter, supplies, equipment; each with location, capacity/quantities, status | M | P2 |
| FR-091 | Status values: Available / Standby / Deployed / Unavailable; authorities update readiness | M | P2 |
| FR-092 | **Verified operational records** and **Sample demonstration data** are stored and displayed separately; sample data never counts in verified totals | M | P2 |
| FR-093 | Filters: search, state, district, category, availability; coverage stats (states/districts with verified records, units available/deployed) | M | P2 |
| FR-094 | Only admins can mark a record verified | M | P2 |
| FR-095 | Shelters (P1) are migrated into the resource model in P2 | M | P2 |

### 7.10 Transparency and data status
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-100 | Every data card/row/layer shows a data-status badge: Verified, Live, Sample, Data unavailable, Planned, Monitoring only, Stale, Uncalibrated score | M | P1 |
| FR-101 | Missing data is shown as "Data unavailable", never as zero | M | P1 |
| FR-102 | Persistent notice banner: decision-support prototype, not a guaranteed prediction or official warning | M | P1 |
| FR-103 | Configurable emergency-numbers banner (verify numbers before release) | M | P1 |
| FR-104 | Per-hazard readiness card states what exists (model, rule, feed, planned) without overstating | M | P1 |

### 7.11 Monitoring
| ID | Requirement | Pri | Phase |
|---|---|---|---|
| FR-110 | Dashboard Monitoring tab: last ingest run, per-hazard freshness/staleness, source status, model versions | S | P2 |
| FR-111 | Admin view of ingest failures | S | P2 |

## 8. Non-functional requirements
| ID | Requirement |
|---|---|
| NFR-01 | Runs on free tiers only; cold starts handled with loading states |
| NFR-02 | Map and dashboard load in reasonable time on a mobile connection; risk data served from DB cache, never computed per page view |
| NFR-03 | Passwords hashed, JWT in httpOnly cookies, input validation, rate limiting, CORS allow-list |
| NFR-04 | ML service not reachable without a shared secret |
| NFR-05 | Every risk shows data source, method, timestamp; stale data flagged |
| NFR-06 | Code tested per [TESTING](TESTING.md); CI on every push |
| NFR-07 | Image uploads limited by type and size; stored in object storage |
| NFR-08 | Accessible UI (colour never the only indicator; keyboard navigable) |
| NFR-09 | Data-status labelling is consistent across all pages (single badge component) |
| NFR-10 | Personal data minimised: phone numbers only to authorities/owner; reviewer email never displayed; screenshots and demos use fake data |

## 9. Success metrics
- Pilot region produces risk records on schedule (ingestion uptime target set after the first month).
- Flood severity classifier beats its baseline on a leakage-safe split (see [ML_SPEC §13](ML_SPEC.md)); numeric targets are set **after** baselines are measured.
- End-to-end demos work: (1) citizen report → authority verifies → citizen sees status; (2) assistance request → approval → resource allocated → fulfilled; (3) official alert published → visible on Public Alerts.
- All Must requirements for each phase pass the test cases in [TESTING](TESTING.md).

## 10. Assumptions
- A **pilot region** is chosen before data work (ADR-014 still open; candidates: Uttar Pradesh / Delhi-NCR, Assam).
- Open-Meteo free API is acceptable for a non-commercial academic project.
- A flood-event dataset with severity labels (INDOFLOODS-type) is accessible; **verify licence and citation requirements before use**.
- District boundary data can be obtained under a licence that allows our use; India's borders must be depicted correctly.

## 11. Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Event-only flood data (no non-flood days) | Can't train an occurrence model | Conditional severity + rule trigger; occurrence model deferred (ADR-020) |
| Local rainfall ≈ 0 during a real flood (upstream rain, dam releases) | Misleading trigger/severity | Show limits in UI copy; never headline severity without trigger; document in paper |
| District name mismatches between datasets | "Could not be matched" errors | Single directory with codes + aliases; log unmatched names; QA in data pipeline |
| Boundary data licence / correct depiction | Legal and credibility risk | Check licence; use compliant source; mark districts without boundaries |
| Free-tier sleep / quota | Slow first load, missed cron | Scheduled ingestion + keep-warm, DB-cached results |
| Fake reports / requests | Authority overload | Auth required, verification workflow, rate limits |
| Sample data mistaken for real | Misleading users | Separate tabs, badges, never mixed in totals |
| Scope creep | Unfinished project | Phase gates; P1 fully done before P2 |
| Predictions read as official warnings | Harm | Banner + disclaimers + source labels everywhere |

## 12. Open questions
1. Final pilot region (ADR-014).
2. Email provider for alerts (ADR-012).
3. Which district boundary source/licence (ADR-021).
4. Whether verified resource data will come from real authority input or stay demonstration-only for the project.
