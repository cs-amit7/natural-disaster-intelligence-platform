# ML_SPEC — NDIP (v2)

Related: [HAZARD_CATALOG](HAZARD_CATALOG.md) · [API_SPEC §10](API_SPEC.md) · [TESTING](TESTING.md) · [DECISION_LOG](DECISION_LOG.md)

## 1. Scope
Trained models: **flood conditional-severity classifier** (P1, see §13), **heatwave** ML early-warning component (P1), **landslide** (P3, stretch). The occurrence-style flood model in §5.1 is **deferred** (§13.6). Other hazards are index-based or monitored — see the catalog. We do **not** train a model where a published index or a live feed is the honest method.

## 2. Principles
1. **Predict ahead** — features from past days, label = event in the *next* 1–3 days. Never label and feature from the same-day value (leakage).
2. **Time-based splits only.** Train on older years, validate/test on newer.
3. **Report the right metrics** — events are rare; accuracy alone is misleading.
4. **Always compare to a baseline.**
5. **Declare data honestly.** If any label is synthetic or proxy, say so in docs and the paper.
6. **Reproducible** — fixed seeds, versioned datasets, saved metrics.

## 3. Data sources
| Need | Source | Notes |
|---|---|---|
| Historical weather (daily) | Open-Meteo Historical API; NASA POWER; IMD gridded data (e.g. via `imdlib`) | choose one primary per region; keep raw snapshots |
| River discharge | Open-Meteo Flood API (GloFAS-based) | proxy for river level where gauge data is unavailable |
| Flood event labels (**severity**, v2) | INDOFLOODS-type river-gauge event database — verify licence/citation; see §13 | event-only data: supports conditional severity, not occurrence |
| Flood event labels (occurrence, deferred) | Dartmouth Flood Observatory archive; government/IMD/NDMA event records; curated Kaggle India flood datasets | map event (date, area) to regions; document matching rules |
| Heatwave labels | Derived from **IMD criteria** on observed max temp + climatological normals | label is rule-derived, so the ML target is *future* heatwave (see §5.2) |
| Normals (departure from normal) | Computed from ≥ 10–30 years of daily data per region | store in `regions.normals` |
| Landslide (P3) | NASA Global Landslide Catalog + elevation/slope | label quality varies; document |

## 4. Dataset construction
1. Define regions (grid points or district centroids) for the pilot.
2. Pull daily weather for 10+ years where available.
3. Join event labels to `(region, date)`.
4. Create feature columns (below) using only information available **up to day t**.
5. Create label `y(t) = 1` if event occurs in `(t, t+H]` where `H` = horizon (default 2 days; configurable).
6. Add **negative** samples (all non-event days) — keep the natural imbalance; do not drop it silently.
7. Save as versioned Parquet/CSV: `data/processed/{hazard}_v{N}.parquet` + `data/README.md` describing sources, date range, counts, label rules.

## 5. Features

### 5.1 Flood (occurrence model — DEFERRED, see §13)
| Feature | Definition |
|---|---|
| `rain_1d`, `rain_3d`, `rain_7d` | cumulative rainfall (mm) over trailing windows |
| `rain_max_3d` | max daily rainfall in last 3 days |
| `humidity` | mean RH last day |
| `river_discharge`, `discharge_delta_3d` | current discharge and 3-day change |
| `soil_moisture` (optional) | if available from source |
| `month` / `is_monsoon` | seasonality |
| `region_elevation` (optional) | static terrain feature |

### 5.2 Heatwave (hybrid)
- **Rule layer (authoritative for current state):** IMD criteria on observed/forecast max temperature and departure from normal.
- **ML layer (early warning):** predicts probability that rule-defined heatwave occurs in the next `H` days.
- Features: `tmax_1d`, `tmax_3d_mean`, `tmax_departure`, `tmin_departure`, `humidity`, `wind`, `consecutive_hot_days`, `month`.
- Final level = **max(rule level, ML level mapped)**; `method = "rules+ml"`, both shown in `explain`.

## 6. Models
| Hazard | Primary | Baselines to beat |
|---|---|---|
| Flood | `RandomForestClassifier(n_estimators≈300, max_depth≈12, class_weight="balanced")` | rainfall-threshold rule; logistic regression |
| Heatwave ML | Random Forest (or Gradient Boosting if it clearly helps) | persistence ("yesterday's state"); logistic regression |
| Landslide (P3) | Random Forest | rainfall-threshold rule |

Keep hyperparameter search small (time-series CV with `TimeSeriesSplit`); log what was tried in [DECISION_LOG](DECISION_LOG.md) when a choice matters.

## 7. Evaluation
- **Split:** e.g. train = oldest ~70%, validation = next ~15%, test = latest ~15% (by date). Never shuffle across time.
- **Metrics:** precision, recall, F1 (event class), PR-AUC, ROC-AUC (secondary), confusion matrix, Brier score (calibration).
- **Operating point:** thresholds chosen on validation to favour **recall** for High (missed event is costlier than a false alarm); document the trade-off.
- **Calibration:** check reliability curve; apply `CalibratedClassifierCV` if probabilities are poorly calibrated, because levels are derived from probability.
- **Spatial check (if multiple regions):** hold out a region to test generalisation, and report separately.
- **Explainability:** global feature importance (+ optional permutation importance); expose via API.
- **Targets:** numeric acceptance targets are set **after** baselines are measured and recorded here:

| Hazard | Baseline PR-AUC | Model PR-AUC | Recall @ High | Date |
|---|---|---|---|---|
| Flood | _TBD_ | _TBD_ | _TBD_ | |
| Heatwave | _TBD_ | _TBD_ | _TBD_ | |

## 8. Probability → risk level
Defaults (tune on validation, store in config):
| Level | Condition |
|---|---|
| Low | p < 0.30 |
| Medium | 0.30 ≤ p < 0.60 |
| High | p ≥ 0.60 |

For heatwave, combine with rule level (§5.2). Thresholds live in `ml-service/app/config.py` and are echoed in `/models`.

## 9. Repo layout (ml-service)
```
ml-service/
  app/{main.py, config.py, schemas.py, predictors/{flood.py,heatwave.py}, security.py}
  training/{build_dataset.py, train_flood.py, train_heatwave.py, evaluate.py}
  models/{flood_rf_vYYYY.MM.N.joblib, metadata.json}
  data/{raw, processed, README.md}
  tests/
```
`metadata.json` per model: version, training date range, features list (ordered), metrics, thresholds, library versions, dataset hash.

## 10. Serving rules
- Load models once at startup; validate feature names/order against `metadata.json`.
- Reject unknown/missing features (422); never silently impute in production.
- Return `modelVersion` on every prediction; Node stores it in the risk record.
- Retraining is manual in this project; new model = new version, old one kept for rollback.

## 11. Limitations to state publicly (and in the paper)
- Predictions are probabilistic indications, not official forecasts.
- Performance depends on label quality and region; pilot-region results do not automatically transfer.
- Rare events → wide uncertainty; report confidence intervals if sample counts are small.

## 12. Model card (template, fill per model)
Intended use · Data & date range · Label definition · Features · Metrics (test) · Known failure modes · Ethical considerations · Version/date.

## 13. Flood module v2 — rainfall trigger + conditional severity (P1)

**Why this replaces the occurrence-only plan for P1.** Flood-event databases (INDOFLOODS-type river-gauge event records) contain *floods*, not non-flood days. An occurrence model ("will it flood tomorrow?") cannot be trained honestly from event-only data because there are no negative examples. What that data *can* support is: **given that a flood occurs, is it a Flood or a Severe Flood?** So the module has two parts, and the UI must never present the second as an occurrence forecast.

### 13.1 Part A — Rainfall trigger (rule-based)
- Input: observed/forecast gridded rainfall for the district (24 h and multi-day accumulation).
- 24 h categories follow IMD: heavy 64.5–115.5 mm, very heavy 115.6–204.4 mm, extremely heavy ≥ 204.5 mm (verify against current IMD text).
- Output `trigger.level`: `none` | `possible` | `likely` (+ `basis`). Multi-day accumulation thresholds are **tuned from historical data per region** in task T1.31; do not hard-code arbitrary numbers.
- Missing rainfall → `trigger: unavailable` (never zero-filled).

### 13.2 Part B — Conditional severity classifier
- **Dataset:** INDOFLOODS or an equivalent event database with severity labels. **Verify licence, access and citation requirements before use**, and cite properly in the paper.
- **Target:** severity class as defined by the dataset (Flood vs Severe Flood).
- **Features:** cumulative rainfall before the event date over 1, 3, 5, 7, 10 days (gridded daily rainfall matched to the event's district) + month (seasonality).
- **Constraint:** `rain_1d ≤ rain_3d ≤ rain_5d ≤ rain_7d ≤ rain_10d` — enforced in dataset QA and at the API.
- **Baselines:** month-prior (majority class by month) and logistic regression. **Candidates:** Random Forest, gradient boosting (pick on validation, record in the Decision Log).
- **Split:** chronological **and** group-aware (hold out whole station/district-years) to avoid leakage from near-duplicate events.
- **Metrics:** macro-F1, balanced accuracy, PR-AUC for the Severe class, confusion matrix, per-region breakdown where counts allow.
- **Score and cutoff:** the output is a **relative class score** (not a probability). The cutoff (default 0.50) is chosen on validation. Calibrate (isotonic/Platt) only if sample size supports it; until then the UI shows "Uncalibrated score — not a flood probability".

### 13.3 Presentation rules (hard requirements)
1. If `trigger = none`, the headline is **"No rainfall trigger detected"**. Severity appears only as a conditional note: "If a flood occurs in <district>, this rainfall profile and month resemble historical <class> events."
2. Always show rainfall source, freshness, coverage. Missing data → "Data unavailable".
3. State the method limit: gridded rainfall alone does not capture upstream rain, dam/reservoir releases, drainage capacity or local gauge thresholds.
4. Never describe the output as "predicted flood" or give a percentage.

### 13.4 Known limitation to document (and test)
Real floods can occur with little *local* rainfall (upstream catchment rain, reservoir releases). A near-zero-rainfall input producing a "severe" class is therefore a model-behaviour case, not a forecast — covered by rule 13.3-1 and test TC-F03.

### 13.5 Data QA checklist
- District names matched to directory **codes** (log every unmatched name; no silent drops).
- Duplicate events removed; event dates aligned with rainfall dates (t-1 convention).
- Rainfall windows monotonic; outliers and negative values flagged.
- Class balance reported before and after any resampling.
- Dataset version, source, licence and row counts recorded in `ml-service/data/README.md`.

### 13.6 Occurrence model — deferred
Re-open only if labelled **non-event** days become available (e.g. complete gauge series with flood-stage thresholds). It needs a new ADR; until then `/predict/flood` stays unimplemented.

### 13.7 Results table (fill after baselines)
| Model | Macro-F1 | Balanced acc. | Severe PR-AUC | Split | Date |
|---|---|---|---|---|---|
| Month-prior baseline | _TBD_ | _TBD_ | _TBD_ | | |
| Logistic regression | _TBD_ | _TBD_ | _TBD_ | | |
| Random Forest / GB | _TBD_ | _TBD_ | _TBD_ | | |
