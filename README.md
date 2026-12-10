# Natural Disaster Intelligence Platform (NDIP)

[![CI](https://github.com/cs-amit7/natural-disaster-intelligence-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/cs-amit7/natural-disaster-intelligence-platform/actions/workflows/ci.yml)

A multi-hazard platform that **predicts or monitors disaster risk, maps it, collects citizen reports, and gives authorities one dashboard** to act from.

> Status: under development. Risk outputs are informational and **not a replacement for official IMD / NDMA warnings**.

## Features
- **Risk engine** — Low / Medium / High per area via one unified schema; each risk shows its method (ML, index-based, or monitored) and source.
- **Hazards (phased)** — P1: flood (ML), heatwave (rules + ML) · P2: cold wave, drought (SPI), earthquake monitor, forest fire · P3: landslide, cyclone alerts.
- **Interactive map** — Leaflet + OpenStreetMap with hazard layers, shelters, citizen reports, live weather markers.
- **Citizen reporting** — register/login, incident report with image + location, SOS request, status tracking.
- **Government dashboard** — reports, verification workflow, predictions, analytics, shelters, rescue status.
- **Alerts** — area + hazard subscriptions (P2).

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
Open-Meteo (weather, flood discharge, air quality), IMD / NOAA historical data, NASA POWER, NASA FIRMS, USGS earthquakes, GDACS. Always check each provider's terms.

## License
TBD
