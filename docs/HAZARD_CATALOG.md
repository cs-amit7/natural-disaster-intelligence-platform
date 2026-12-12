# HAZARD_CATALOG — NDIP (v2)

Single reference for every hazard: method, inputs, thresholds, output, phase. Thresholds are **starting points**; verify against current official criteria before release.

Related: [ML_SPEC](ML_SPEC.md) · [ARCHITECTURE §5](ARCHITECTURE.md) · [PRD](PRD.md)

## 1. Summary
| Hazard | Phase | Method type | Data source | Refresh | Readiness label |
|---|---|---|---|---|---|
| Flood | P1 | **Rule trigger + conditional ML severity** | Open-Meteo gridded rainfall + flood API; INDOFLOODS-type data for training | every 6 h | Conditional severity model |
| Heavy rainfall | P1 | **Rule** (IMD 24 h categories) | Open-Meteo | every 3–6 h | Live (rule) |
| Heatwave | P1 | **Rules + ML** (IMD criteria + early warning) | Open-Meteo; IMD normals | every 6 h | Live (rules + model) |
| Cyclone | P2 | **Alert ingestion + rule-based coastal exposure** | GDACS, IMD bulletin links, Open-Meteo gusts | every 3 h | Alerts only |
| Cold wave | P2 | **Rules (+ optional ML)** | Open-Meteo; IMD normals | every 6 h | Live (rules) |
| Drought | P2 | **Index** (SPI) | NASA POWER / Open-Meteo history | daily | Live (index) |
| Earthquake | P2 | **Monitored** (no prediction) + static zone | USGS feed; BIS seismic zones | every 10–15 min | Monitoring only |
| Forest fire | P2 | **Monitored** (active fires) | NASA FIRMS | every 3 h | Monitoring only |
| Landslide | P3 | **ML or threshold** (stretch) | rainfall + terrain + NASA catalog | daily | Planned |
| Thunderstorm / lightning | P3 | **Rule / index** | Open-Meteo CAPE, precipitation | hourly | Planned |
| Tsunami | P3 | **Alert-only** | USGS tsunami flag, INCOIS link | with quakes | Planned |
| Air quality (optional) | any | **Index monitoring** | Open-Meteo Air Quality | hourly | Live (index) |

Readiness labels (used on the Risk Assessment cards): **Ready** (trained model) · **Live** (rule/index/feed running) · **Monitoring only** · **Planned — no model yet** · **Unavailable**.

All outputs conform to the unified record: `hazard, regionId, location, level, score, method, source[], dataStatus, computedAt, validUntil, explain`.

## 2. Flood (P1) — rainfall trigger + conditional severity
- **Part A — trigger (rule):** 24 h rainfall category (IMD heavy / very heavy / extremely heavy) and multi-day accumulation (thresholds tuned from history, T1.31) → `none | possible | likely | unavailable`.
- **Part B — conditional severity (ML):** classifier "Flood vs Severe Flood" from 1/3/5/7/10-day cumulative rainfall + month ([ML_SPEC §13](ML_SPEC.md)). It answers *"if a flood occurs, how severe?"* — **not** *"will it flood?"*.
- **Risk level for the map:** `none → Low`, `possible → Medium`, `likely → High`; if severity = Severe Flood **and** trigger ≥ possible, bump one level (max High). `method = "rules+ml"`.
- **Fallback:** if rainfall or discharge is unavailable → `dataStatus: unavailable`, level not shown (no zero-fill).
- **explain:** `{ trigger, severityClass, score, cutoff, calibrated:false, rain_1d..rain_10d }`.
- **validUntil:** computedAt + 12 h.
- **Display note:** "Model-based estimate, not an official flood warning. Severity applies only if a flood occurs."
- **Known limit:** local rainfall can be low during real floods (upstream rain, reservoir releases).

## 2A. Heavy rainfall (P1)
- **Method:** rule on 24 h rainfall (observed/forecast): < 64.5 mm Low; 64.5–115.5 mm Medium (heavy); ≥ 115.6 mm High (very heavy / extremely heavy). Verify against current IMD categories.
- **Source note:** Open-Meteo gridded values are model-based and can differ from gauge observations; label accordingly.
- **Use:** shown as its own hazard layer and as the flood trigger input. `method = "rule"`, validUntil +6 h.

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

## 9. Cyclone (P2) — alerts and coastal exposure
- **We do not forecast tracks.** We aggregate active systems/alerts and compute exposure.
- **Sources:** GDACS (tropical-cyclone events with track/intensity where available), IMD cyclone bulletins (link to the official bulletin; scrape only if the site's terms allow), Open-Meteo forecast wind gusts and pressure for coastal districts. NOAA IBTrACS may be used for historical analytics only.
- **Scope:** Bay of Bengal and Arabian Sea bounding boxes; coastal districts flagged `coastal: true` in the directory.
- **IMD intensity classes (sustained wind; verify current IMD table):**
| Class | Knots | ≈ km/h |
|---|---|---|
| Depression | 17–27 | 31–50 |
| Deep depression | 28–33 | 51–61 |
| Cyclonic storm | 34–47 | 62–88 |
| Severe cyclonic storm | 48–63 | 89–117 |
| Very severe cyclonic storm | 64–89 | 118–166 |
| Extremely severe cyclonic storm | 90–119 | 167–221 |
| Super cyclonic storm | ≥ 120 | ≥ 222 |
- **Level per coastal district (thresholds configurable):**
  - Low: no active system within the warning radius (default 500 km) and local forecast gusts below 62 km/h.
  - Medium: depression/cyclonic storm within the warning radius **or** forecast gusts ≥ 62 km/h.
  - High: severe cyclonic storm or stronger within the radius with an approach toward the district **or** forecast gusts ≥ 89 km/h.
- **Display:** active system marker/track, intensity class, distance to district, nearest shelters/resources, static preparedness guidance, **link to the official bulletin**. Label: "Alerts aggregated from GDACS/IMD — not our forecast."
- **Not modelled:** storm surge and inundation. Point users to official advisories (IMD, INCOIS).
- `method = "alert"` (+ `rule` for exposure), validUntil +3 h.

## 10. Air quality (optional)
Relevant to Delhi-NCR. Use AQI category bands from the provider; map Good/Satisfactory → Low, Moderate/Poor → Medium, Very Poor/Severe → High. Mark clearly as "environmental hazard, not a natural disaster".

## 10A. Thunderstorm / lightning (P3)
- **Method:** rule/index on Open-Meteo CAPE, lifted index and precipitation (rule-of-thumb bands, e.g. CAPE ≥ 1000 J/kg Medium, ≥ 2500 J/kg High — tune and verify). Hourly. `method = "rule"`.
- Always link to the official IMD nowcast; no lightning-strike detection claims.

## 10B. Tsunami (P3) — alert-only
- Use the `tsunami` flag on USGS earthquake events and link to the official INCOIS bulletin. No model. Display only when an event is near the Indian Ocean region. `method = "alert"`.

## 11. Adding a new hazard (checklist)
1. Add entry here (method, inputs, thresholds, refresh, validUntil).
2. Create adapter in `server/src/hazards/<id>.js` (or ML predictor in `ml-service`).
3. Register in hazard registry + `/hazards` response.
4. Add map layer config + legend + guide content.
5. Add tests (unit with fixtures + adapter contract test).
6. Log decision in [DECISION_LOG](DECISION_LOG.md).
