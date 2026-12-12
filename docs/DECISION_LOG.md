# DECISION LOG — NDIP (v2)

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
| 010 | Phased hazard rollout (P1/P2/P3) | Superseded by 019 |
| 011 | Earthquake = monitoring only | Accepted |
| 012 | Email provider for alerts | Proposed |
| 013 | Auth via JWT in httpOnly cookies | Accepted |
| 014 | Pilot region | Proposed |
| 015 | Time-based evaluation + PR-AUC/recall | Accepted |
| 016 | Styling approach | Accepted (Tailwind CSS) |
| 017 | Free-tier hosting stack | Accepted (verify limits) |
| 018 | Tooling: Antigravity builds, Claude reviews | Accepted |
| 019 | Phased hazard set v2 | Accepted |
| 020 | Flood module: rainfall trigger + conditional severity | Accepted (verify dataset licence) |
| 021 | District directory as single source of truth | Accepted (boundary source Proposed) |
| 022 | Data-status labels everywhere | Accepted |
| 023 | Assistance requests separate from reports | Accepted |
| 024 | Unified resources model | Accepted |
| 025 | Official alerts + automatic alerts | Accepted |
| 026 | Own implementation; screenshots as inspiration only | Accepted |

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
**Update 2026-12-12:** the P1 flood classifier is a *conditional severity* model (ADR-020); Random Forest/gradient boosting remain the candidates.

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
2026-12-03 · Superseded by ADR-019 (kept for history)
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
**Update 2026-12-12:** still open and now blocking T1.1/T1.30. Candidates: Uttar Pradesh / Delhi-NCR (original proposal) and Assam (flood-prone; appears in earlier project material). Compare on flood-event label availability, rainfall coverage and boundary availability, then decide.

## ADR-015 — Time-based evaluation and appropriate metrics
2026-12-03 · Accepted
**Decision:** chronological splits; report PR-AUC, recall, F1, Brier; compare to baselines; no accuracy-only claims.

## ADR-016 — Styling approach
2026-12-10 · Accepted
**Options:** Tailwind CSS; CSS modules.
**Decision:** Tailwind CSS (set up in build-phase 6).
**Consequences:** risk and status colours are defined as theme tokens (DESIGN §2, §2.1).

## ADR-017 — Free-tier hosting stack
2026-12-03 · Accepted (verify limits before relying)
**Decision:** Vercel/Netlify/Cloudflare Pages (client), Render or Koyeb (Node), Hugging Face Spaces or Render (FastAPI), MongoDB Atlas M0, Cloudinary, GitHub Actions.
**Consequences:** cold starts and quotas; see DEPLOYMENT for mitigation and fallback options.

## ADR-018 — Tooling: Antigravity builds, Claude reviews
2026-12-03 · Accepted
**Decision:** Google Antigravity (Pro) implements tasks from TASKS.md using AGENTS.md rules; Claude (free tier) is used for spec/review/judging via PROMPT_PACK.
**Consequences:** specs live in the repo as the single source of truth; free-tier Claude message limits mean review prompts should be compact (send diffs, not whole repos).

---

## ADR-019 — Phased hazard set v2 (supersedes ADR-010)
2026-12-12 · Accepted
**Context:** the owner wants cyclones and other disasters included, and the reference features need more hazards/readiness states.
**Decision:** P1 flood (trigger + conditional severity), heatwave, heavy rainfall (rule). P2 cyclone (alerts + coastal exposure), cold wave, drought, earthquake (monitor), forest fire. P3 landslide, thunderstorm/lightning, tsunami (alert-only), air quality.
**Consequences:** cyclone moves from P3 to P2 (it is alert ingestion, not our own model). Heavy rainfall doubles as the flood trigger input. Phase gates still apply.

## ADR-020 — Flood module: rainfall trigger + conditional severity classifier
2026-12-12 · Accepted (verify dataset licence/access before training)
**Context:** event-only flood datasets (INDOFLOODS-type) contain floods but no non-flood days, so an occurrence model cannot be trained honestly. A reference app also showed a "Severe Flood" result at ~0 mm rainfall, which reads as a prediction.
**Options:** (a) occurrence model with synthetic negatives; (b) conditional severity classifier only; (c) rule trigger + conditional severity.
**Decision:** (c). Part A rule trigger from IMD rainfall categories + tuned accumulation; Part B classifier "Flood vs Severe Flood". UI headline is the trigger; severity is always worded as conditional ("if a flood occurs"). Score shown as uncalibrated relative score.
**Consequences:** honest framing, trainable with available data; no occurrence forecasts in P1. Occurrence model needs a new ADR and real non-event labels. See ML_SPEC §13.

## ADR-021 — District directory as the single source of truth
2026-12-12 · Accepted; **boundary source/licence still Proposed**
**Context:** reference behaviour showed a district marked "boundary ready" but "could not be matched" elsewhere.
**Decision:** `states`/`districts` collections keyed by official codes (e.g. LGD) with aliases, centroid, `coastal`, `boundaryReady`. Every dropdown, dataset join and API uses codes, never free-text names. Boundaries stored simplified; start with the pilot state.
**Consequences:** name-matching helper and unmatched-name log are mandatory. Check the licence of any boundary data and depict India's borders correctly. Record the chosen source in a follow-up entry.

## ADR-022 — Data-status labels everywhere
2026-12-12 · Accepted
**Decision:** every data element carries `dataStatus` and the UI shows one `StatusBadge` (Verified, Live, Sample, Data unavailable, Planned, Monitoring only, Stale, Uncalibrated). Missing data is never rendered as zero. Sample data is separated from verified data in storage queries and UI.
**Consequences:** small extra field on records and a shared component; strong honesty story for the paper and viva.

## ADR-023 — Assistance requests are separate from incident reports
2026-12-12 · Accepted
**Context:** "I need food/water for 10 people" is a service request with a lifecycle and resource allocation; "there is flooding on my street" is an observation to verify.
**Decision:** separate `assistance_requests` (ticket IDs, workflow, allocations) and `reports`. SOS remains a priority flag on reports.
**Consequences:** two queues in the authority dashboard; clearer data model and metrics.

## ADR-024 — Unified `resources` model, shelters migrated in P2
2026-12-12 · Accepted
**Decision:** `resources` covers rescue teams, shelters, supplies, equipment with a status and `dataStatus`. P1 keeps the existing `Shelter` model to stay on schedule; T2.17 migrates shelters into `resources`.
**Consequences:** a one-time migration script; allocation logic uses atomic updates.

## ADR-025 — Official alerts managed by authorities, alongside automatic alerts
2026-12-12 · Accepted
**Decision:** authorities create/cancel alerts with required expiry; the system also creates automatic High-risk alerts. Both are in `alerts` with `origin` and are visibly distinguished.
**Consequences:** audit logging on every create/cancel; plain-text messages only.

## ADR-026 — Own implementation; reference screenshots are feature inspiration only
2026-12-12 · Accepted
**Decision:** the project is built independently from this documentation. Screenshots of another app informed the feature list and cautionary notes only; no code, data or assets are reused. Any dataset or boundary source is used under its own licence and cited.
**Consequences:** all content in the app (guides, copy, sample data) is written for this project; demo data is clearly labelled Sample.
