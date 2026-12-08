# ML_SPEC — NDIP

Related: [HAZARD_CATALOG](HAZARD_CATALOG.md) · [API_SPEC §10](API_SPEC.md) · [TESTING](TESTING.md) · [DECISION_LOG](DECISION_LOG.md)

## 1. Scope
Trained models: **flood** (P1), **heatwave** ML component (P1), **landslide** (P3, stretch). Other hazards are index-based or monitored — see the catalog. We do **not** train a model where a published index or a live feed is the honest method.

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
| Flood event labels | Dartmouth Flood Observatory archive; government/IMD/NDMA event records; curated Kaggle India flood datasets | map event (date, area) to regions; document matching rules |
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

### 5.1 Flood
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
