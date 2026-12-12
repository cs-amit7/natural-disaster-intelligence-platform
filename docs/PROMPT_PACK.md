# PROMPT PACK (v2) — Antigravity (builder) + Claude (reviewer)

Related: [AGENTS](../AGENTS.md) · [TASKS](TASKS.md) · [TESTING](TESTING.md)

## 0. How the two tools split the work
| Tool | Role | Use it for |
|---|---|---|
| **Antigravity (Pro)** | Builder | Implement one task at a time from TASKS.md, run tests, fix errors |
| **Claude (free tier)** | Architect / judge | Review plans and diffs, resolve design questions, write decisions, sanity-check ML results |

Free-tier Claude has limited messages → send **compact** input: the task, the plan, a diff or error, not whole repos.

## 1. Setup (do once)
1. Create the repo; copy this docs folder in (`AGENTS.md` at root, rest in `/docs`).
2. Open the repo in Antigravity. If it supports rules/workspace instructions, paste `AGENTS.md` there too.
3. Commit the docs as the first commit: your baseline and rollback point.

## 2. Daily loop (the whole method)
1. Pick the next task ID in TASKS.md.
2. Send the **Task prompt** (§3) → agent produces a **plan** only.
3. (Optional, for risky tasks) paste the plan into Claude with the **Plan review prompt** (§5).
4. Approve → agent implements + tests.
5. Run tests yourself; paste failures back to the agent (not Claude) first.
6. For auth, schema, ML, or anything confusing: paste the diff into Claude with the **Diff review prompt** (§5).
7. Commit with the task ID. Tick the box in TASKS.md. Update DECISION_LOG if you decided something.

**Rules of thumb:** one task per prompt · always plan before code · small diffs · commit often · if the agent drifts, `git reset` and re-prompt rather than patching a mess.

## 3. Reusable task prompt
```
Read AGENTS.md and the docs linked in it.
Task: <T1.12 — title copied from docs/TASKS.md>
Relevant docs: <e.g. docs/ARCHITECTURE.md §4.1, docs/API_SPEC.md §9, docs/HAZARD_CATALOG.md>

Do this in two steps:
STEP 1 — PLAN ONLY (no code yet): list files to create/change, data shapes, edge cases,
tests you will write, and anything unclear. Wait for my approval.
STEP 2 — after approval: implement, add tests, run them, and report results.

Constraints: follow the stack in AGENTS.md; don't touch unrelated files; update
docs/API_SPEC.md if any contract changes; no secrets in code.
Acceptance criteria: <paste from TASKS/PRD, e.g. "ingest upserts one risk per hazard+region; a failing
adapter doesn't fail the run; failures are stored in ingest_runs">.
```

## 4. Phase prompts (fill into the template above)

### P0 — Foundation
**T0.1 scaffold**
```
Create the monorepo skeleton exactly as in docs/ARCHITECTURE.md §9: client (Vite React), server
(Express), ml-service (FastAPI), docs, .github/workflows. Add .gitignore, per-service .env.example
(use variables from docs/DEPLOYMENT.md §3), ESLint/Prettier, and a root README pointer. Do not add
features. Plan first.
```
**T0.3 models**
```
Implement the Mongoose models in docs/DESIGN.md §6 with the listed indexes (2dsphere on locations,
unique (hazard, regionId) on hazard_risks). Add schema validation and one unit test per model.
Plan first; ask me about any field that is ambiguous.
```
**T0.4 auth**
```
Implement auth per docs/API_SPEC.md §2 and docs/ARCHITECTURE.md §6: bcrypt/argon2, JWT access+refresh
in httpOnly cookies, role middleware (citizen/authority/admin), ownership helper. Include tests
TC-A01..A07 from docs/TESTING.md. Plan first.
```

### P1 — Core
**T1.4–T1.6 ML dataset + flood model**
```
Work only in ml-service. Follow docs/ML_SPEC.md strictly.
1) build_dataset.py: daily features for region(s) in data/raw, label = flood in next H days (H configurable).
   Add a test proving features at day t use only data up to t (TC-M01).
2) evaluate.py: chronological split, baselines (rainfall threshold, logistic regression),
   metrics: precision, recall, F1, PR-AUC, Brier, confusion matrix.
3) train_flood.py: RandomForest per ML_SPEC §6, save model + metadata.json.
Do NOT invent data. If a dataset is missing, stop and tell me exactly what file/columns you need.
Plan first.
```
**T1.8 heatwave hybrid**
```
Implement heatwave per docs/HAZARD_CATALOG.md §3 and ML_SPEC §5.2: normals computation, IMD-style rule
engine, ML early-warning model, combiner = max(rule, ML). Unit-test the rule boundaries (TC-H07).
Plan first.
```
**T1.10–T1.12 ingestion**
```
Implement the Open-Meteo adapter (forecast + flood API) with timeout, retry/backoff and fallback; the
hazard adapter interface + registry; flood and heatwave adapters calling the ML service per
docs/API_SPEC.md §10; and POST /internal/ingest per ARCHITECTURE §4.1. Mock all upstream calls in
tests (TC-H01..H06). A failing hazard must not fail the whole run. Plan first.
```
**T1.18 map page**
```
Build the map page per docs/DESIGN.md §4.1 and §7: hazard selector from /api/hazards, risk layer from
/api/risks, shelters, verified public reports (clustered), weather markers, legend with labels+icons
(not colour alone), stale indicator when validUntil passed. Use Leaflet + OSM with attribution. Plan first.
```
**T1.15 reports**
```
Implement reports per docs/API_SPEC.md §4: multipart upload to Cloudinary (≤5 MB, jpeg/png/webp),
GeoJSON location, SOS priority, rate limit, ownership rules, public endpoint with rounded coordinates.
Tests TC-R01..R09. Plan first.
```

### P2 — Expansion
**New hazard (reuse for cold wave, drought, earthquake, fire)**
```
Add hazard "<id>" following docs/HAZARD_CATALOG.md §<n> and the checklist in §11. Create the adapter
returning the unified risk record, register it, add map layer config + legend, and tests with recorded
fixtures (no live API calls). Method type must be shown correctly (<index|monitored|rules>). Plan first.
```
**Report workflow + alerts**
```
Implement valid report status transitions with history + audit log (API_SPEC §4), then subscriptions
and alert evaluation (rise-to-High, dedupe, rate limit) with email via the provider in ADR-012.
Tests TC-R06/R07/H13. Plan first.
```

## 4B. v2 prompts (fill into the template in §3)

**Build-phase 7 — district directory (T1.30)**
```
Read AGENTS.md, docs/DESIGN.md §6.1, docs/API_SPEC.md §8A, docs/DECISION_LOG.md ADR-021, docs/TESTING.md §6B.
Task: T1.30 — district directory. Work in server/ only (data files under server/seed/).
PLAN ONLY first: list files, the source file format you need from me (I will supply the CSV/JSON of
states and districts with official codes), indexes, and tests. Then implement: states + districts
models, idempotent seed from my file, name-matching helper (aliases, case/space normalisation) that
LOGS unmatched names, endpoints in API_SPEC §8A, tests TC-D01..D04. Do not invent district data; if
the file is missing, stop and tell me the exact columns you need.
```

**Risk Assessment page (T1.34 + T1.35)**
```
Read AGENTS.md, docs/DESIGN.md §2.1 and §4.5, docs/PRD.md FR-060..FR-065 and FR-100..FR-104.
Task: StatusBadge component, notice banner, emergency-numbers banner (config), then the Risk
Assessment page. Work in client/ only. PLAN ONLY first. Requirements: overview cards from
GET /api/geo/summary, State/District selectors from /api/geo (codes only), per-hazard readiness cards
from GET /api/hazards with correct badges, "Data unavailable" states with Retry (never zero), guidance
labelled "Reference guidance — not AI-generated". Vitest tests: badge renders text for every status;
null value never renders "0"; selecting a state loads districts.
```

**Flood Assessment (T1.33)**
```
Read AGENTS.md, docs/ML_SPEC.md §13, docs/API_SPEC.md §8B and §10.1, docs/DESIGN.md §4.6,
docs/TESTING.md §6A.
Task: POST /api/flood/assess (server) + Flood Assessment page (client, authority/admin only).
PLAN ONLY first. Server: resolve district via directory, auto mode fetches 10-day rainfall from
Open-Meteo with timeout/retry (failure -> RAINFALL_UNAVAILABLE, never zeros), manual mode validates
1d<=3d<=5d<=7d<=10d, compute trigger (IMD 24h categories), call ML /predict/flood-severity, compose
response, store in flood_assessments. Client: two-step flow, trigger headline, conditional severity,
score vs cutoff bar, "Uncalibrated score — not a probability", ML-down error with Retry.
Tests TC-F01..F10. Mock Open-Meteo and the ML service.
```

**Flood severity endpoint (ML service) (T1.9)**
```
Read AGENTS.md, docs/ML_SPEC.md §10 and §13, docs/API_SPEC.md §10.1.
Task: add POST /predict/flood-severity to ml-service using the trained model file I put in
ml-service/models/ with its metadata.json. PLAN ONLY first. Validate features and monotonic windows
(422), return the contract in API_SPEC §10.1, keep MODEL_NOT_LOADED 503 when no model is present,
no fake predictions. pytest cases including TC-F10 and the golden-sample test TC-M08.
```

**Assistance requests (T2.15)**
```
Read AGENTS.md, docs/PRD.md FR-070..FR-076, docs/DESIGN.md §4.7 and §6.1, docs/API_SPEC.md §8C,
docs/TESTING.md §6C.
Task: assistance requests, server + client. PLAN ONLY first. Ticket IDs AST-YYYYMMDD-XXXXXX (random
suffix, unique-checked), valid status transitions only, history on every change, phone hidden from
non-owner/non-authority, allocation endpoint with an ATOMIC quantity guard. Tests TC-S01..S08 including
the concurrent-allocation case.
```

**Official alerts (T2.16)**
```
Read AGENTS.md, docs/PRD.md FR-080..FR-084, docs/DESIGN.md §4.9, docs/API_SPEC.md §8D,
docs/TESTING.md §6D.
Task: official alerts server + Alert Management tab + Public Alerts page + banner. PLAN ONLY first.
Required validUntil, expiry job, cancel with reason, audit logs, plain-text rendering, "Automatic"
tag for auto alerts. Tests TC-O01..O06.
```

**Resources (T2.17)**
```
Read AGENTS.md, docs/PRD.md FR-090..FR-095, docs/DESIGN.md §4.8 and §6.1, docs/API_SPEC.md §8E,
docs/DECISION_LOG.md ADR-024, docs/TESTING.md §6E.
Task: resources model/API/UI with Verified vs Sample tabs, summary that EXCLUDES sample data in the
query layer, admin-only verify, and a one-time migration script moving shelters into resources.
PLAN ONLY first. Tests TC-X01..X06.
```

**Cyclone adapter (T2.13/T2.14)**
```
Read AGENTS.md, docs/HAZARD_CATALOG.md §9 and §11, docs/ARCHITECTURE.md §11.4.
Task: cyclone adapter (GDACS events in the Bay of Bengal/Arabian Sea boxes), IMD intensity classes,
per-coastal-district exposure (distance/approach + forecast gusts), unified risk record with
method "alert", map layer and district card linking to the official bulletin. Use recorded fixtures
in tests; no live calls. Label: "Alerts aggregated from GDACS/IMD — not our forecast". PLAN ONLY first.
```

## 5. Claude (reviewer) prompts

**Plan review**
```
You are a senior reviewer for a student project (MERN + FastAPI). Review this implementation PLAN
against my spec excerpt. Check: spec compliance, missing edge cases, security issues, over-engineering,
test gaps. Give: (1) blockers, (2) improvements, (3) approve/revise. Be concise.
SPEC: <paste the relevant section>
PLAN: <paste agent's plan>
```
**Diff review**
```
Review this diff for correctness, security (auth, injection, validation), and compliance with the spec.
List real bugs first, then risks, then nits. Say what tests are missing.
SPEC: <section>   DIFF: <paste>
```
**ML sanity check** (use before trusting any result)
```
Here are my ML setup and results. Look for: data leakage, label/feature overlap, non-chronological splits,
misleading metrics on imbalanced data, missing baselines, overfitting signs, overstated claims.
Setup: <split, features, label definition>   Results: <metrics + baseline>
Tell me what's wrong or suspicious and what I should re-run.
```
**Decision helper**
```
I need to decide: <question>. Context: <constraints: free tier, student project, deadline>.
Give 2–3 options with trade-offs and a recommendation, then a draft ADR entry in this format:
Context / Options / Decision / Consequences.
```
**Debug helper (when the agent is stuck)**
```
Error + minimal context only: <error message, the function, what I expected>. Give the most likely root
cause and the smallest fix. Don't rewrite unrelated code.
```

## 6. Recovery prompts for Antigravity
**Drift:** `Stop. You changed files outside this task. List what you changed and why. Then revert everything not required by <task ID>.`
**Hallucinated data:** `Don't fabricate data or metrics. State what real input you need, in what format, and leave a clearly marked TODO.`
**Too big:** `Split this into the smallest independently testable steps. Do only step 1.`
**Failing tests:** `Show the failing test output, explain the root cause in two sentences, fix the code (not the test) unless the test is wrong — then say why.`

## 7. Prompt hygiene
- Always name the **task ID** and **doc sections** — it keeps the agent anchored.
- Put **acceptance criteria** in the prompt; "make it work" invites guessing.
- Ask for **plan → approval → code**. It's the cheapest way to prevent rework.
- Never paste real API keys or personal data into either tool.
- Keep a `results-log.md` of metrics/screenshots as you go — it feeds the IEEE paper and project reports.
