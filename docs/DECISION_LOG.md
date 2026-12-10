# DECISION LOG — NDIP

Format: lightweight ADRs. Status: **Accepted** · **Proposed** (needs your confirmation) · **Superseded**. Add a new entry for any decision that changes architecture, scope, data, or tooling. Never edit history — supersede it.

Template:
```
## ADR-NNN — Title
Date · Status
Context:
Options considered:
Decision:
Consequences:
```

## Index
| ADR | Title | Status |
|---|---|---|
| 001 | Monorepo with three services | Accepted |
| 002 | One React app with role-based routes | Accepted |
| 003 | Node/Express is the only public backend | Accepted |
| 004 | Flood model: Random Forest (no TensorFlow) | Accepted |
| 005 | Heatwave: hybrid rules + ML | Accepted |
| 006 | Precompute risk on a schedule | Accepted |
| 007 | Scheduler: GitHub Actions cron | Accepted |
| 008 | Primary weather source: Open-Meteo | Accepted |
| 009 | Unified hazard record + plugin adapters | Accepted |
| 010 | Phased hazard rollout (P1/P2/P3) | Accepted |
| 011 | Earthquake = monitoring only | Accepted |
| 012 | Email provider for alerts | Proposed |
| 013 | Auth via JWT in httpOnly cookies | Accepted |
| 014 | Pilot region | Proposed |
| 015 | Time-based evaluation + PR-AUC/recall | Accepted |
| 016 | Styling approach (Tailwind vs CSS modules) | Accepted |
| 017 | Free-tier hosting stack | Accepted (verify limits) |
| 018 | Tooling: Antigravity builds, Claude reviews | Accepted |

---

## ADR-001 — Monorepo with three services
2026-12-03 · Accepted
**Context:** small team, free-tier deploys, AI agents need whole-project context.
**Options:** separate repos; monorepo.
**Decision:** one repo: `client`, `server`, `ml-service`, `docs`.
**Consequences:** easier agent context and CI; deploy each folder independently.

## ADR-002 — One React app with role-based routes
2026-12-03 · Accepted
**Context:** original diagram shows two React apps (Citizen, Government).
**Options:** two apps; one app with role routes.
**Decision:** one app, route guards by role; presented as two portals.
**Consequences:** one deployment, shared components/auth; slightly larger bundle (mitigate with lazy-loaded authority routes).

## ADR-003 — Node/Express is the only public backend
2026-12-03 · Accepted
**Decision:** ML service reachable only with `X-ML-Key`; clients never call it.
**Consequences:** central auth/rate-limiting; one more hop of latency (acceptable because results are precomputed).

## ADR-004 — Flood model: Random Forest, no TensorFlow
2026-12-03 · Accepted
**Context:** tabular features, limited labelled data, need explainability and light deploys.
**Options:** TensorFlow/LSTM; Random Forest; gradient boosting.
**Decision:** Random Forest baseline-compared against logistic regression and a rainfall-threshold rule.
**Consequences:** small model file, feature importance for the paper; may revisit boosting if it clearly wins on validation.

## ADR-005 — Heatwave: hybrid rules + ML
2026-12-03 · Accepted
**Context:** heatwave is officially defined by thresholds; pure ML on a rule-derived label just relearns the rule.
**Decision:** rules give current state; ML predicts future occurrence; final = max of both.
**Consequences:** honest method labelling (`rules+ml`); needs climatological normals.

## ADR-006 — Precompute risk on a schedule
2026-12-03 · Accepted
**Decision:** scheduled job computes and stores risk; page views only read the DB.
**Consequences:** fast reads, tolerates free-tier cold starts; data is as fresh as the schedule (shown via `computedAt`).

## ADR-007 — Scheduler: GitHub Actions cron
2026-12-03 · Accepted
**Context:** free hosts sleep, so in-process `node-cron` is unreliable.
**Decision:** `schedule` workflow calls `POST /internal/ingest` with a secret.
**Consequences:** free and reliable; minimum practical interval is limited (scheduled runs can be delayed); fine for 3–6 h cadence.

## ADR-008 — Primary weather source: Open-Meteo
2026-12-03 · Accepted
**Context:** need free, keyless weather, historical data, and river discharge.
**Decision:** Open-Meteo (forecast, archive, flood, air-quality) primary; NASA POWER / IMD data for historical cross-checks.
**Consequences:** check non-commercial terms; adapter layer allows swapping sources.

## ADR-009 — Unified hazard record + plugin adapters
2026-12-03 · Accepted
**Decision:** every hazard emits the same record; new hazards are adapters.
**Consequences:** UI/alerts are hazard-agnostic; also a novelty point for the paper.

## ADR-010 — Phased hazard rollout
2026-12-03 · Accepted (user-approved)
**Decision:** P1 flood + heatwave; P2 cold wave, drought, earthquake, forest fire; P3 landslide, cyclone (stretch).
**Consequences:** a phase gate must pass before the next begins; P3 may be dropped without harming the core.

## ADR-011 — Earthquake = monitoring only
2026-12-03 · Accepted
**Decision:** show recent events (USGS) and static seismic zone; never present as prediction.
**Consequences:** credible science; simpler engineering.

## ADR-012 — Email provider for alerts
Proposed · open
**Options:** Brevo free tier; Resend free tier; Gmail SMTP (dev only).
**Decision needed by:** start of T2.8. Check current free limits then.

## ADR-013 — Auth via JWT in httpOnly cookies
2026-12-03 · Accepted
**Decision:** short-lived access token + refresh rotation, SameSite cookies, CSRF consideration if cross-site hosting requires `SameSite=None`.
**Consequences:** safer than localStorage tokens; cross-domain hosting needs careful cookie/CORS setup (see DEPLOYMENT).

## ADR-014 — Pilot region
Proposed · open
**Context:** labels and evaluation are far easier for a bounded region.
**Candidate:** selected Uttar Pradesh / Delhi-NCR districts. Confirm after checking label availability (T1.1).
**Consequences:** drives dataset, regions seed, demo story.

## ADR-015 — Time-based evaluation and appropriate metrics
2026-12-03 · Accepted
**Decision:** chronological splits; report PR-AUC, recall, F1, Brier; compare to baselines; no accuracy-only claims.

## ADR-016 — Styling approach
2026-12-10 · Accepted: Tailwind CSS
**Options:** Tailwind CSS; CSS modules. Pick at T0.6 and record here.

## ADR-017 — Free-tier hosting stack
2026-12-03 · Accepted (verify limits before relying)
**Decision:** Vercel/Netlify/Cloudflare Pages (client), Render or Koyeb (Node), Hugging Face Spaces or Render (FastAPI), MongoDB Atlas M0, Cloudinary, GitHub Actions.
**Consequences:** cold starts and quotas; see DEPLOYMENT for mitigation and fallback options.

## ADR-018 — Tooling: Antigravity builds, Claude reviews
2026-12-03 · Accepted
**Decision:** Google Antigravity (Pro) implements tasks from TASKS.md using AGENTS.md rules; Claude (free tier) is used for spec/review/judging via PROMPT_PACK.
**Consequences:** specs live in the repo as the single source of truth; free-tier Claude message limits mean review prompts should be compact (send diffs, not whole repos).
