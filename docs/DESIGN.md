# DESIGN — NDIP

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

## 3. Information architecture
```
Public
 ├─ Home (map + top risks)
 ├─ Risk detail (per area, per hazard)
 ├─ Shelters
 ├─ Preparedness guides
 └─ Login / Register
Citizen (logged in)
 ├─ Report incident
 ├─ SOS request
 ├─ My reports
 ├─ Alert subscriptions (P2)
 └─ Profile
Authority
 ├─ Overview (KPIs, active High risks)
 ├─ Reports (table + map, filters, verify/reject)
 ├─ Predictions & weather analytics
 ├─ Shelters (CRUD)
 ├─ Rescue tracking (P2)
 └─ Analytics / history (P2)
Admin
 ├─ Users & roles
 ├─ Hazard thresholds / regions
 └─ Ingest runs + audit log
```

## 4. Key screens (wireframes)

### 4.1 Home / Map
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

## 5. User flows
1. **Citizen reports:** open app → Report → fill → submit → sees "Pending" → later "Verified / In progress / Resolved".
2. **SOS:** tap SOS → confirm location → submit → flagged High priority → appears at top of authority queue.
3. **Authority triage:** open Reports → filter High priority → verify → assign team → update status → citizen sees it.
4. **Alert (P2):** subscribe area+hazard → ingestion raises risk to High → email + in-app alert.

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

## 7. Map layers
| Layer | Source | Style |
|---|---|---|
| Hazard risk (per hazard) | `/api/risks` | filled circles/polygons by level |
| Shelters | `/api/shelters` | icon with capacity tooltip |
| Citizen reports | `/api/reports` (public: verified only, approximate) | cluster markers |
| Live weather | `/api/weather/latest` | small badges |
| Earthquakes / fires (P2) | monitored hazards | event markers by magnitude / confidence |

## 8. Privacy design
Public map shows **verified** reports only, with location rounded (e.g. ~1 km). Exact location visible to the reporter and authorities.

## 9. UI technology
React + Vite, React Router, Leaflet, Recharts/Chart.js, a light component approach (plain CSS modules or Tailwind — see ADR-016), i18n via `react-i18next` (P3).

## 10. Accessibility and i18n
Keyboard-navigable forms, ARIA labels on map controls, contrast ≥ WCAG AA, text alternatives to colour, English first, Hindi strings externalised from day one.
