# AGENTS.md — Rules for AI coding agents (Antigravity or any other)

> Read this file and the docs it links **before** writing code. If a request conflicts with these docs, stop and ask instead of guessing.
> (If your Antigravity version supports workspace/global rules, copy this content there too; otherwise keep it at the repo root and reference it in prompts.)

## Project
Natural Disaster Intelligence Platform (NDIP): multi-hazard risk prediction/monitoring, map, citizen reports, authority dashboard.
Docs: `docs/PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`, `API_SPEC.md`, `ML_SPEC.md`, `HAZARD_CATALOG.md`, `TASKS.md`, `TESTING.md`, `DECISION_LOG.md`.

## Stack (do not change without a Decision Log entry)
- Client: React + Vite, React Router, Leaflet + OpenStreetMap, Recharts/Chart.js
- Server: Node 20, Express, Mongoose, Zod/Joi, JWT (httpOnly cookies), Multer → Cloudinary
- ML service: Python 3.11, FastAPI, scikit-learn, pandas, joblib
- DB: MongoDB Atlas. Scheduler: GitHub Actions. Tests: Vitest/Jest + Supertest, pytest, Playwright.
- **No TensorFlow. No new frameworks, ORMs, or paid services.**

## Working rules
1. **One task at a time** from `docs/TASKS.md`. Name the task ID in commit messages (`T1.12: add ingest endpoint`).
2. **Plan first**: before coding, list files you'll create/change and wait for approval on anything touching auth, DB schema, or API contracts.
3. **Contracts first**: change `docs/API_SPEC.md` before changing endpoints; keep client, server, and ML contracts in sync.
4. **Small diffs**: don't refactor unrelated code. Don't rename/move files unless the task says so.
5. **Tests with code**: every task ships tests (see `docs/TESTING.md`). Run them and show results. Don't mark done with failing tests.
6. **No secrets** in code or commits. Use env vars; update `.env.example` when adding one.
7. **Ask, don't invent**: if data, thresholds, or requirements are missing, say so. Never fabricate datasets, metrics, or API responses.
8. **Update docs** when behaviour changes (README, API_SPEC, HAZARD_CATALOG, DECISION_LOG).

## Code conventions
- JS/TS: ESLint + Prettier, `async/await`, no unhandled promises, no `console.log` in committed code (use the logger).
- Server layout: `routes → controllers → services → models`; validation in middleware; central error handler returning the standard error shape from API_SPEC.
- Client layout: `pages`, `components`, `features/<domain>`, `api` (single fetch wrapper), no business logic in components.
- Python: type hints, Pydantic schemas, `ruff`/`black`, fixed random seeds in training.
- Hazards: implement as adapters returning the **unified risk record**; register in the hazard registry. Never hard-code hazard names in UI logic — read from `/api/hazards`.
- All external API calls: timeout, retry with backoff, fallback, and mocked in tests.

## Security rules
- Validate every input; sanitise Mongo operators; hash passwords; role-check every protected route; ownership-check user resources.
- ML service requires `X-ML-Key`; ingest endpoint requires `X-Internal-Key`.
- Uploads: type + size validated server-side.
- Never log passwords, tokens, or full personal data.

## ML rules
- Predict-ahead labels; **no feature may use information after time t**.
- Chronological splits only; always report baselines, PR-AUC, recall, confusion matrix.
- Never present synthetic/proxy labels as real; document in `ml-service/data/README.md`.
- Earthquakes are **monitored, never predicted**. Flood severity is **conditional** and never an occurrence forecast (ML_SPEC §13).
- Every risk shows method, source, computedAt; stale data is flagged.

## UI, content and privacy rules
- Use the shared `StatusBadge` for every data element; missing data is **"Data unavailable"**, never `0`.
- Flood Assessment copy: the headline is the **rainfall trigger**; severity is always conditional ("if a flood occurs"); never show a percentage or call it a "predicted flood" (see ML_SPEC §13.3).
- Sample/demonstration data must be flagged `dataStatus: sample` and kept out of verified totals (in the query, not just the UI).
- All state/district choices use **directory codes** (`/api/geo`), never free-text names.
- Never display reviewer emails; show name/role. Return `contactPhone` only to the requester and authorities.
- Don't put real names, emails, phone numbers or keys in seed data, tests, docs or screenshots.
- Alert and report text is plain text; escape on render.
- Cyclones, earthquakes, tsunamis: show official sources and links; we aggregate and add context, we don't issue our own track forecasts or earthquake predictions.

## Definition of done
- [ ] Task acceptance criteria met
- [ ] Tests added and passing locally
- [ ] Lint passes
- [ ] API_SPEC / docs updated if contracts changed
- [ ] No new secrets or console logs
- [ ] Short summary: what changed, how to run, what's untested

## When unsure
Stop, state the question and 2 options with trade-offs, and wait.
