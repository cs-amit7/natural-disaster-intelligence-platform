# DESIGN — NDIP (v2)

Related: [PRD](PRD.md) · [ARCHITECTURE](ARCHITECTURE.md) · [API_SPEC](API_SPEC.md)

## 1. Design principles
- Clarity in an emergency: few taps to report, big SOS button.
- Never rely on colour alone; risk shows **label + icon + colour**.
- Always show source, method, and "as of" time.
- Mobile-first for citizens; desktop-first for authorities.

## 2. Risk visual language
| Level | Colour (suggested) | Icon | Meaning |
|---|---|---|---|
| Low | Green `#2E7D32` | ✔ | No significant concern |
| Medium | Amber `#F9A825` | ⚠ | Be aware, prepare |
| High | Red `#C62828` | ⛔ | Take action / follow official advice |
| Unknown / stale | Grey `#757575` | ? | Data missing or older than TTL |

### 2.1 Data-status badges (system status, separate from risk colours)
Every card, table row and map layer that shows data carries a status badge so users can tell real from placeholder at a glance. Use neutral/blue/teal tones — never the Low/Medium/High risk colours.

| Badge | Meaning |
|---|---|
| Verified | From a verified source or an authority-verified record |
| Live | Computed from a current feed or rule |
| Sample / Demonstration | Placeholder data for demos; never counted in verified totals |
| Data unavailable | Source missing, failing, or district not matched |
| Planned — no model yet | Hazard on the roadmap, not implemented |
| Monitoring only | Feed shown, no prediction |
| Stale | Older than its TTL |
| Uncalibrated score | Relative model score, not a probability |

Rules:
- Sample data lives in its own tab/counter and is never mixed into verified totals.
- Missing data renders as "Data unavailable" — never `0`.
- A single `StatusBadge` component is used everywhere (NFR-09).
- A persistent notice banner states this is a decision-support prototype, not a guaranteed prediction or official warning; an emergency-numbers banner is configurable (verify the numbers before release).

## 3. Information architecture
```
Public (no login)
 ├─ Risk Assessment (landing): national overview, state/district selector, hazard readiness cards, guidance
 ├─ Disaster Map: risk layers, resources/shelters, verified reports, live weather, cyclone/earthquake/fire layers
 ├─ Public Alerts: active official alerts + automatic High-risk alerts (marked automatic)
 ├─ Safety Guides: per-hazard preparedness content
 └─ Login / Register
Citizen (logged in)
 ├─ Citizen Reporting hub
 │    ├─ Submit observation
 │    ├─ Request emergency assistance
 │    ├─ Emergency SOS
 │    ├─ My requests (reports + assistance tickets)
 │    ├─ Public alerts · Safety guide
 │    └─ Verified community reports (public feed)
 └─ Profile / alert subscriptions (P2)
Authority (official)
 ├─ Government Dashboard (tabs)
 │    ├─ Overview: KPIs, SOS queue, active official alerts
 │    ├─ Incident Management: verify / resolve / reject
 │    ├─ Alert Management: compose, publish, cancel
 │    ├─ Resource Management: teams, shelters, supplies, equipment
 │    ├─ Assistance Requests: review, allocate resources
 │    └─ Monitoring: ingestion health, data freshness, model status
 └─ Flood Assessment: district + date -> rainfall trigger + conditional severity
Admin
 ├─ Users and roles · Hazard config/thresholds · District directory
 └─ Ingest runs · Audit log
```
Top navigation: Risk Assessment · Disaster Map · Citizen Reporting · Government Dashboard (lock icon for non-officials) · Flood Assessment (officials only). A non-official opening a restricted page sees an **"Official access required"** explanation page (what they can access instead, sign-out/switch account), not a blank 403.

## 4. Key screens (wireframes)

### 4.1 Disaster Map (formerly "Home"; the landing page is now Risk Assessment, §4.5)
```
┌──────────────────────────────────────────────┐
│ NDIP        [Hazard ▾] [Layers ▾]   [Login]  │
├──────────────┬───────────────────────────────┤
│ Top risks    │                               │
│ • Flood  HIGH│        LEAFLET MAP            │
│ • Heat   MED │   zones · shelters · reports  │
│ • Quake  LOW │   weather markers             │
│ [Report]     │                               │
│ [SOS]        │  legend: Low Med High Stale   │
└──────────────┴───────────────────────────────┘
```

### 4.2 Report incident
Steps: type → pin/GPS location → description → photo (optional) → submit. Confirmation shows report ID and status.

### 4.3 Authority — Reports
```
Filters: status | type | area | date      [Export CSV]
┌────┬────────┬────────┬────────┬─────────┬────────┐
│ ID │ Type   │ Area   │ Priority│ Status  │ Action │
├────┼────────┼────────┼────────┼─────────┼────────┤
│ …  │ Flood  │ …      │ SOS     │ Pending │Verify ▾│
└────┴────────┴────────┴────────┴─────────┴────────┘
Side panel: details, photo, map pin, history, assign team
```

### 4.4 Risk detail
Hazard header (level, score, method badge, source, updated time) · 7-day trend chart · feature importance (ML hazards) · what to do (guide link) · nearby shelters.

### 4.5 Risk Assessment (landing)
```
[Notice banner: decision-support prototype ...]   [Emergency numbers banner]
NATIONAL DISASTER OVERVIEW                                   [Run Flood Assessment ->] (officials)
┌ Overall risk ┐ ┌ High-risk areas ┐ ┌ Areas monitored ┐ ┌ Assessment coverage ┐
│ <area>       │ │ count / Not conn.│ │ N states/UTs     │ │ % districts w/ bounds│
│ [badge]      │ │ [badge]          │ │ M districts      │ │ K hazards active     │
└──────────────┘ └──────────────────┘ └──────────────────┘ └──────────────────────┘
GEOGRAPHIC ASSESSMENT   [State v] [District v] [Reset]
 ┌ area card: boundary ready?, hazards supported ┐ ┌ mini map / "boundary unavailable" ┐
MULTI-HAZARD READINESS (card per hazard, status badge, what it needs)
 Flood · Heatwave · Heavy rain · Cyclone · Cold wave · Drought · Earthquake · Fire · Landslide ...
RISK INDICATORS & RAINFALL        |  SUMMARY & PREPAREDNESS GUIDANCE ("Reference guidance — not AI-generated")
```
Hazard cards state exactly what exists ("Conditional severity model ready", "Alerts only", "Planned — no model yet"). If a district cannot be matched in the directory the card says "Data unavailable" with a Retry, never a blank.

### 4.6 Flood Assessment (authority/admin)
```
STEP 1  State [v]  District [v]  Date [ ]   (o) Fetch rainfall automatically  ( ) Enter manually
        Rainfall windows (mm): 1d [ ] 3d [ ] 5d [ ] 7d [ ] 10d [ ]   Monotonic: 1d <= 3d <= 5d <= 7d <= 10d
        Source badge · freshness · coverage                                   [Run Flood Assessment]
STEP 2  RESULT
        Trigger: none | possible | likely   (basis: rainfall category / accumulation)
        If trigger = none:  "No rainfall trigger detected"  (severity shown only as: "If a flood occurs ...")
        Conditional severity: Flood | Severe Flood    Score 0.80 / 1.00 (cutoff 0.50)  [Uncalibrated score]
        Score bar with cutoff marker · Inputs used · Plain-language explanation · Limits of the method
ERROR   503 -> "Flood assessment service unavailable" + Retry (never a fake result)
```

### 4.7 Assistance requests
Citizen form: category (food/drinking water, medical, evacuation, shelter, rescue, other) · people count · contact phone · location (GPS / state / district / landmark) · description → shows ticket ID `AST-YYYYMMDD-XXXXXX` and status.

Authority queue card:
```
[AST-20261205-B00A87] Food and drinking water [Pending review]
 description · area · 10 people · contact (authority only) · time · GPS chip
 Status history: Pending review — submitted by citizen (time, who)
 [Status v] [Optional note] [Update status]            [Allocate Resource]
```

### 4.8 Resource management
Tabs: **Verified operational records (n)** | **Sample demonstration data (n)**. KPI cards: directory coverage (states/UTs, districts with verified records), verified units, readiness (available/deployed/standby/unavailable), active demand (alerts, pending requests). Filters: search, state, district, category, availability. Cards (type icon, name, location, capacity, status badge, Update Readiness). **Add Resource** (authority) · **Mark verified** (admin).

### 4.9 Alert management and Public Alerts
Compose: hazard · level (advisory / watch / warning) · regions (states/districts) · title · message · valid from/until · source link · preview → Publish. List: active / expired / cancelled with Cancel. Public Alerts page and top banner show active alerts; automatic High-risk alerts are tagged "Automatic".

### 4.10 Dashboard Overview and Monitoring
Overview KPIs: Active alerts · Pending incident triage · Pending assistance requests · Verified incidents · High/severe risk records, then "Recent incident and SOS queue" and "Active official alerts". Monitoring tab: last ingest run, per-hazard freshness/stale flag, source status, model versions, recent failures.

### 4.11 Citizen Reporting hub
Header actions: **Request Emergency Assistance** · **My Requests** · **Public Alerts** · **Emergency SOS** · **Safety Guide**. Left: "Submit new observation" (type, observed severity, state/district, Use My GPS, address/landmark, description, photo). Right: "Your recent submissions" with live status and the public "Verified community reports" feed with a hazard filter.

## 5. User flows
1. **Citizen reports:** open app → Report → fill → submit → sees "Pending" → later "Verified / In progress / Resolved".
2. **SOS:** tap SOS → confirm location → submit → flagged High priority → appears at top of authority queue.
3. **Authority triage:** open Reports → filter High priority → verify → assign team → update status → citizen sees it.
4. **Alert (P2):** subscribe area+hazard → ingestion raises risk to High → email + in-app alert.

5. **Assistance request:** citizen opens Request Emergency Assistance → fills category, people count, contact, location → gets ticket ID → authority reviews in Assistance Requests → approves → allocates a resource → updates status to in progress → fulfilled → citizen sees each change in My Requests.
6. **Official alert:** authority composes in Alert Management → previews → publishes → alert appears on Public Alerts and the banner; subscribed users are notified; expires automatically or is cancelled (audit logged).
7. **Flood Assessment:** official selects district + date → rainfall fetched automatically (or entered manually) → run → sees trigger, conditional severity, score vs cutoff and the explanation; if the AI service is down sees a retryable error.

## 6. Data model (MongoDB)

**users** `{ _id, name, email(unique), passwordHash, role: citizen|authority|admin, phone?, regionIds[], createdAt }`

**reports**
```
{ _id, userId, type, description, priority: normal|sos,
  status: pending|verified|in_progress|resolved|rejected,
  location: GeoJSON Point, address?, imageUrl?,
  assignedTo?, statusHistory:[{status, by, at, note}], createdAt, updatedAt }
```
Indexes: `location 2dsphere`, `status`, `createdAt`, `userId`.

**shelters** `{ _id, name, location(GeoJSON), capacity, occupancy?, contact, facilities[], regionId, active }` — 2dsphere index.

**hazard_risks** (current) `{ hazard, regionId, location, level, score, method, source[], computedAt, validUntil, explain? }` — unique `(hazard, regionId)`.

**risk_history** same shape + TTL or retention policy (for charts and ML evaluation).

**weather_observations** `{ regionId, ts, temp, rain, humidity, wind, pressure, riverDischarge?, source }` — index `(regionId, ts)`.

**regions** `{ _id, name, type: district|grid, centroid, bbox/polygon, normals? }`

**alerts** `{ _id, hazard, regionId, level, message, createdAt }` · **subscriptions** `{ userId, regionId, hazards[], channels[] }`

**rescue_tasks** `{ reportId, team, status, notes, updatedAt }`

**ingest_runs** `{ startedAt, finishedAt, summary, failures[] }` · **audit_logs** `{ actorId, action, target, at, meta }`

### 6.1 Additions in v2

**states** `{ code (LGD), name, type: state|ut }`

**districts** `{ code (LGD), name, aliases[], stateCode, centroid (GeoJSON Point), coastal: bool, boundaryReady: bool }` — unique `code`; index on `stateCode`; text index on `name/aliases`. Simplified boundary polygons are stored separately (`district_boundaries { districtCode, geometry }`) or as static GeoJSON to keep this collection light. This collection is the **single source of truth** for every state/district dropdown and for dataset name-matching.

**reports** (extended) adds `severity: low|medium|high|critical`, `stateCode`, `districtCode`, `address`.

**assistance_requests**
```
{ ticketId: "AST-YYYYMMDD-XXXXXX" (unique), userId, category, description, peopleCount, contactPhone,
  location (GeoJSON), stateCode, districtCode, address,
  status: pending_review|approved|in_progress|fulfilled|rejected,
  statusHistory: [{status, by(role/name), at, note}],
  allocations: [{resourceId, qty, by, at, note}], createdAt, updatedAt }
```
Indexes: `ticketId` unique, `status + createdAt`, `userId`, `location 2dsphere`.

**resources**
```
{ type: rescue_team|shelter|supplies|equipment, name, description, stateCode, districtCode, location,
  capacity: { personnel?, beds?, units? }, quantities: { <item>: n }?,
  status: available|standby|deployed|unavailable, assignment?,
  dataStatus: verified|sample, verifiedBy?, verifiedAt?, updatedAt }
```
Shelters stay in their own collection in P1 and are migrated into `resources` (`type: shelter`) in P2.

**alerts** (official + automatic)
```
{ origin: official|auto, title, message, hazard, level: advisory|watch|warning,
  regionScope: { stateCodes[], districtCodes[] }, validFrom, validUntil,
  status: draft|active|expired|cancelled, createdBy?, sourceUrl?, createdAt }
```

**hazard_catalog** (config seeded from [HAZARD_CATALOG](HAZARD_CATALOG.md)) `{ id, label, phase, methodType, readiness: ready|live|monitoring|planned|unavailable, description, inputs[] }` — drives the readiness cards and `/api/hazards`.

**flood_assessments** (audit/analytics) `{ districtCode, date, mode: auto|manual, inputs, trigger, severityClass, score, cutoff, modelVersion, by, at }`.

`hazard_risks` and `risk_history` gain `dataStatus` (`verified|live|sample|unavailable`).

Privacy: `contactPhone` is returned only to authorities and the requester; reviewer identity is exposed as display name/role, never email.

## 7. Map layers
| Layer | Source | Style |
|---|---|---|
| Hazard risk (per hazard) | `/api/risks` | filled circles/polygons by level |
| Shelters | `/api/shelters` | icon with capacity tooltip |
| Citizen reports | `/api/reports` (public: verified only, approximate) | cluster markers |
| Live weather | `/api/weather/latest` | small badges |
| Earthquakes / fires (P2) | monitored hazards | event markers by magnitude / confidence |
| Cyclones (P2) | `/api/risks?hazard=cyclone` + alert feed | track/position markers, coastal exposure by district |
| Resources (P1 shelters, P2 all) | `/api/resources` | icon by type, status colour-neutral badge |
| District boundaries | `/api/geo/districts/:code/boundary` | outline; "boundary unavailable" note when missing |

## 8. Privacy design
Public map shows **verified** reports only, with location rounded (e.g. ~1 km). Exact location visible to the reporter and authorities.

## 9. UI technology
React + Vite, React Router, Leaflet, Recharts/Chart.js, a light component approach (plain CSS modules or Tailwind — see ADR-016), i18n via `react-i18next` (P3).

## 10. Accessibility and i18n
Keyboard-navigable forms, ARIA labels on map controls, contrast ≥ WCAG AA, text alternatives to colour, English first, Hindi strings externalised from day one.
