# HAZARD_CATALOG — NDIP

Single reference for every hazard: method, inputs, thresholds, output, phase. Thresholds are **starting points**; verify against current official criteria before release.

Related: [ML_SPEC](ML_SPEC.md) · [ARCHITECTURE §5](ARCHITECTURE.md) · [PRD](PRD.md)

## 1. Summary
| Hazard | Phase | Method type | Data source | Refresh |
|---|---|---|---|---|
| Flood | P1 | **ML** (Random Forest) | Open-Meteo forecast + flood API; historical for training | every 3–6 h |
| Heatwave | P1 | **Rules + ML** (IMD criteria + RF early warning) | Open-Meteo; IMD normals | every 6 h |
| Cold wave | P2 | **Rules (+ optional ML, same pipeline as heatwave)** | Open-Meteo; IMD normals | every 6 h |
| Drought | P2 | **Index** (SPI) | NASA POWER / Open-Meteo historical rainfall | daily |
| Earthquake | P2 | **Monitored** (no prediction) + static seismic zone | USGS feed; BIS zone map | every 10–15 min |
| Forest fire | P2 | **Monitored** (active fire detections) | NASA FIRMS | every 3 h |
| Landslide | P3 | **ML** (stretch) | rainfall + terrain + NASA catalog | daily |
| Cyclone | P3 | **Alert ingestion** (not our model) | GDACS / IMD bulletins | every 3–6 h |
| Air quality (optional) | any | **Index monitoring** | Open-Meteo Air Quality | hourly |

All outputs conform to the unified record: `hazard, regionId, location, level, score, method, source[], computedAt, validUntil, explain`.

## 2. Flood (P1)
- **Inputs:** rainfall windows, humidity, river discharge (+ delta), month.
- **Method:** Random Forest probability → level via thresholds in [ML_SPEC §8](ML_SPEC.md).
- **Fallback:** if discharge is unavailable, run rainfall-only variant and set `explain.degraded=true`.
- **validUntil:** computedAt + 12 h.
- **Display note:** "Model-based estimate, not an official flood warning."

## 3. Heatwave (P1)
IMD-style criteria for plains (verify current official text):
| Condition | Level contribution |
|---|---|
| Max temp ≥ 40 °C **and** departure from normal ≥ 4.5 °C (up to 6.4) | Heatwave → **Medium/High** by config |
| Departure ≥ 6.5 °C | Severe heatwave → **High** |
| Max temp ≥ 45 °C (regardless of departure) | Heatwave → **High** |
| Max temp ≥ 47 °C | Severe → **High** |
| Below those, ML early-warning probability ≥ 0.30 | Medium; ≥ 0.60 → High |

Final level = max(rule, ML). `method = "rules+ml"`. validUntil: +12 h.

## 4. Cold wave (P2)
IMD-style criteria for plains (verify):
| Condition | Level |
|---|---|
| Min temp ≤ 10 °C **and** departure ≤ −4.5 °C | Medium |
| Departure ≤ −6.5 °C, or min temp ≤ 2 °C | High |
| Min temp ≤ 4 °C (absolute criterion) | Medium–High per config |

Add fog/visibility note if available. validUntil: +12 h.

## 5. Drought (P2)
- **Method:** Standardized Precipitation Index (SPI) at 1/3/6-month scales from historical rainfall (fit gamma distribution per region/month).
- **Classes (common convention):**
| SPI | Class | Level |
|---|---|---|
| > −1.0 | Normal or wet | Low |
| −1.0 to −1.5 | Moderate dry | Medium |
| −1.5 to −2.0 | Severe | High |
| ≤ −2.0 | Extreme | High |
- Show which SPI window drives the level. Refresh daily; validUntil +48 h.

## 6. Earthquake (P2) — monitoring only
- **No prediction.** UI must say: "Earthquakes cannot be predicted. This shows recent events and seismic zone."
- **Feed:** USGS GeoJSON summary feeds (e.g. past day/week, filtered to the India region bbox).
- **Region level:** based on (a) recent events near region — e.g. magnitude ≥ 4.5 within radius in last 24 h → Medium; ≥ 6.0 → High — and (b) static seismic zone (II–V) shown as context, not as live risk.
- **Display:** event markers (magnitude, depth, time, link to source). validUntil: +1 h.

## 7. Forest fire (P2) — monitoring
- **Feed:** NASA FIRMS active fire detections (free MAP_KEY required), filtered to region bbox, last 24–48 h.
- **Level:** count/intensity (FRP) of **high-confidence** detections within radius: none → Low; few → Medium; clustered/high FRP → High (thresholds in config).
- **Caveat:** satellite detections can include agricultural burning; label as "active fire detections".

## 8. Landslide (P3, stretch)
- **Features:** 3-day/7-day rainfall, slope, elevation, land cover (if available), soil moisture (if available).
- **Method:** Random Forest or rainfall-threshold baseline, whichever the evidence supports.
- **Scope:** hilly pilot districts only; hidden elsewhere.

## 9. Cyclone (P3, stretch)
- **Method:** ingest alerts/tracks from GDACS (and IMD bulletins where machine-readable). No own model.
- **IMD intensity classes (wind, knots):** depression 17–27 · deep depression 28–33 · cyclonic storm 34–47 · severe 48–63 · very severe 64–89 · extremely severe 90–119 · super cyclonic ≥ 120.
- **Level:** Low = none nearby; Medium = depression/cyclonic storm within warning radius; High = severe or above with landfall projection near region.
- Always link to the official bulletin.

## 10. Air quality (optional)
Relevant to Delhi-NCR. Use AQI category bands from the provider; map Good/Satisfactory → Low, Moderate/Poor → Medium, Very Poor/Severe → High. Mark clearly as "environmental hazard, not a natural disaster".

## 11. Adding a new hazard (checklist)
1. Add entry here (method, inputs, thresholds, refresh, validUntil).
2. Create adapter in `server/src/hazards/<id>.js` (or ML predictor in `ml-service`).
3. Register in hazard registry + `/hazards` response.
4. Add map layer config + legend + guide content.
5. Add tests (unit with fixtures + adapter contract test).
6. Log decision in [DECISION_LOG](DECISION_LOG.md).
