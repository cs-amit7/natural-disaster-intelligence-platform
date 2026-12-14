# Natural Disaster Intelligence Platform (NDIP)

A multi-hazard platform that **predicts or monitors disaster risk, maps it, collects citizen reports, and gives authorities one dashboard** to act from.

## Live demo
- App: https://natural-disaster-intelligence-platf.vercel.app
- API health check: https://ndip-api.onrender.com/api/health

> Hosted on free tiers: the first request after a quiet period can take about a minute while the API wakes up.

## Features
- **Risk Assessment** — national overview with a state/district selector and a readiness card for every hazard (model, rule, feed, or planned), so nothing is overstated.
- **Hazards (phased)** — P1: flood (rainfall trigger + conditional severity), heatwave (rules + ML), heavy rainfall (rule) · P2: cyclone (alerts + coastal exposure), cold wave, drought (SPI), earthquake monitor, forest fire · P3: landslide, thunderstorm/lightning, tsunami alerts, air quality.
- **Flood Assessment** (officials) — fetch 10-day district rainfall or enter it manually, see the trigger status and the *conditional* severity class with an uncalibrated-score notice.
- **Interactive map** — Leaflet + OpenStreetMap with hazard layers, district boundaries, resources/shelters, verified reports, live weather markers.
- **Citizen reporting hub** — observations with severity and location, emergency SOS, emergency assistance requests with ticket IDs, status tracking, public verified-reports feed.
- **Government dashboard** — Overview, Incident Management, Alert Management, Resource Management, Assistance Requests, Monitoring.
- **Official alerts** — authorities publish region/hazard alerts with expiry; automatic High-risk alerts are clearly marked.
- **Honest data labels** — every number is badged Verified / Live / Sample / Data unavailable / Planned; sample data is never mixed into verified totals.

> Status: under development. Risk outputs are decision-support information and **not a replacement for official IMD / NDMA / INCOIS warnings**.

## Architecture (short)
```
React (Citizen + Authority portals, role-based routes)
        │
Node.js + Express  (only public backend)
   ├── MongoDB Atlas
   └── FastAPI ML service (private, shared secret) → Python AI/ML (scikit-learn)
GitHub Actions cron → protected ingest endpoint → weather/hazard APIs → risk records
```
Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Tech stack
React + Vite, Leaflet, Node.js, Express, MongoDB (Mongoose), Python, FastAPI, scikit-learn, Cloudinary, GitHub Actions.

## Repo structure
```
/client        React app
/server        Express API
/ml-service    FastAPI + models + training scripts
/docs          Project documentation
/.github       CI + scheduled ingestion workflows
AGENTS.md      Rules for AI coding agents
```

## Getting started
Prerequisites: Node 20+, Python 3.11+, a MongoDB Atlas (free) URI, Cloudinary account.

```bash
git clone <repo-url> && cd ndip

# 1. Server
cd server && cp .env.example .env && npm install && npm run dev

# 2. ML service
cd ../ml-service && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000

# 3. Client
cd ../client && cp .env.example .env && npm install && npm run dev
```

### Environment variables
See `.env.example` in each folder. Full list in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Scripts
| Where | Command | Purpose |
|---|---|---|
| server | `npm run dev` / `npm test` | run / test API |
| client | `npm run dev` / `npm test` | run / test UI |
| ml-service | `pytest` | run ML service tests |
| ml-service | `python -m training.train_flood` | train flood model |

## Documentation
| Doc | Purpose |
|---|---|
| [PRD](docs/PRD.md) | what and why, requirements, phases |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | components, data flow, security |
| [DESIGN](docs/DESIGN.md) | UI, flows, data model |
| [API_SPEC](docs/API_SPEC.md) | endpoints and contracts |
| [ML_SPEC](docs/ML_SPEC.md) | datasets, features, evaluation |
| [HAZARD_CATALOG](docs/HAZARD_CATALOG.md) | per-hazard method, thresholds, sources |
| [TASKS](docs/TASKS.md) | phased task list |
| [TESTING](docs/TESTING.md) | test strategy and cases |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | free-tier hosting and CI |
| [DECISION_LOG](docs/DECISION_LOG.md) | why we chose what we chose |
| [PROMPT_PACK](docs/PROMPT_PACK.md) | prompts for Antigravity and Claude |

## Data sources
Open-Meteo (weather, gridded rainfall, flood discharge, air quality), IMD / NOAA historical data, INDOFLOODS-type flood-event data (check licence), NASA POWER, NASA FIRMS, USGS earthquakes/tsunami flag, GDACS cyclones. Always check each provider's terms.

Administrative codes from the Local Government Directory (LGD), Government of India.

## License
TBD
