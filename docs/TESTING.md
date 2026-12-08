# TESTING — NDIP

Related: [PRD](PRD.md) · [API_SPEC](API_SPEC.md) · [ML_SPEC](ML_SPEC.md) · [TASKS](TASKS.md)

## 1. Strategy
| Layer | Tools | What it proves |
|---|---|---|
| Unit (server) | Jest/Vitest, Supertest | controllers, services, validators, hazard adapters with fixtures |
| Unit (client) | Vitest + React Testing Library | components, forms, role guards |
| Unit (ML service) | pytest | feature builder, rule engines, predictors, schema validation |
| Integration | Supertest + in-memory/test MongoDB (mongodb-memory-server) | API ↔ DB flows, auth, ingestion with mocked upstream |
| Contract | JSON schema checks against API_SPEC | Node ↔ FastAPI and client ↔ server shapes stay aligned |
| ML evaluation | scripts in `ml-service/training/evaluate.py` | metrics, leakage checks, calibration |
| E2E | Playwright (happy paths only) | citizen → authority flow in browser |
| Security | `npm audit`, `pip-audit`, manual checklist | basics, no known-vulnerable deps |
| Manual UAT | checklist below | usability, map behaviour, mobile layout |

Mock all external APIs (Open-Meteo, USGS, FIRMS, GDACS) in automated tests using recorded fixtures. A separate, optional **smoke test** hits real APIs.

## 2. Quality gates
- CI must pass on every PR: lint, unit, integration, `npm audit --audit-level=high`, `pip-audit`.
- Coverage guideline: ≥ 70 % on server services/controllers and ML service logic (UI not strictly gated).
- No merge with failing tests; new endpoint ⇒ updated API_SPEC + tests.

## 3. Test cases — Auth and roles
| ID | Case | Expected |
|---|---|---|
| TC-A01 | Register with valid data | 201, role = citizen, password not returned |
| TC-A02 | Register duplicate email | 400/409 with error code |
| TC-A03 | Login wrong password | 401, no cookie |
| TC-A04 | Access authority route as citizen | 403 |
| TC-A05 | Expired access token + valid refresh | new token issued |
| TC-A06 | Role change by non-admin | 403 |
| TC-A07 | Admin role change | success + audit log entry |

## 4. Test cases — Reports
| ID | Case | Expected |
|---|---|---|
| TC-R01 | Create report with valid data + image | 201, status pending, image URL stored |
| TC-R02 | Create without location | 400 VALIDATION_ERROR |
| TC-R03 | Upload > 5 MB or wrong MIME | 400 |
| TC-R04 | Citizen reads another user's report | 403/404 |
| TC-R05 | SOS report | priority = sos, top of authority queue |
| TC-R06 | Authority verifies pending report | status verified, history + audit entry |
| TC-R07 | Invalid transition (resolved → pending) | 400 |
| TC-R08 | Public reports endpoint | only verified, coordinates rounded |
| TC-R09 | Rate limit on creation | 429 after limit |

## 5. Test cases — Risk, ingestion, hazards
| ID | Case | Expected |
|---|---|---|
| TC-H01 | Ingest with mocked Open-Meteo success | risks upserted for each region/hazard |
| TC-H02 | Upstream timeout | retries, then last record kept and flagged stale; run continues |
| TC-H03 | One hazard adapter throws | other hazards still computed; failure in `ingest_runs` |
| TC-H04 | ML service returns 422 | risk marked stale, no guessed value |
| TC-H05 | Ingest endpoint without key | 401/403 |
| TC-H06 | Risk level mapping boundaries (0.29/0.30/0.59/0.60) | correct Low/Medium/High |
| TC-H07 | Heatwave rule thresholds (39.9/40 °C with departure 4.4/4.5; 45 °C absolute) | matches HAZARD_CATALOG |
| TC-H08 | Cold wave thresholds | matches catalog |
| TC-H09 | SPI computation on known fixture series | matches reference within tolerance |
| TC-H10 | USGS fixture with M5.0 event near region | Medium; link and magnitude present |
| TC-H11 | FIRMS fixture, low-confidence detections only | filtered out |
| TC-H12 | `validUntil` passed | API returns `stale: true` |
| TC-H13 | Alert dedupe: High → High | one alert only; Medium → High triggers alert |

## 6. ML tests and checks
| ID | Check | Pass criterion |
|---|---|---|
| TC-M01 | **Leakage test:** features for day *t* computed with data truncated at *t* equal full-data features | identical |
| TC-M02 | Split is chronological | max(train date) < min(test date) |
| TC-M03 | Baseline vs model reported on same test set | both in ML_SPEC table |
| TC-M04 | Metadata feature order matches predictor | exact match |
| TC-M05 | Predict endpoint rejects missing/extra features | 422 |
| TC-M06 | Calibration (Brier / reliability) recorded | recorded, reviewed |
| TC-M07 | Deterministic training with fixed seed | same metrics ±tolerance |
| TC-M08 | Model file loads and predicts on a golden sample | expected probability range |

## 7. Frontend and UAT checklist
- [ ] Map loads, tiles render, layer toggles work, legend correct.
- [ ] Risk colours also have text labels/icons.
- [ ] Stale data visibly marked.
- [ ] Report form works on a phone-sized viewport; GPS denied → map pin fallback.
- [ ] Citizen cannot see authority pages; unauthenticated redirected to login.
- [ ] Authority can filter, verify, and see changes reflect for the citizen.
- [ ] Cold start (sleeping backend) shows a loading state, not an error.
- [ ] Keyboard navigation and focus order sane on forms.
- [ ] Earthquake view shows "cannot be predicted" notice.

## 8. Security checklist
- [ ] Passwords hashed; no secrets in repo; `.env` ignored.
- [ ] JWT cookies httpOnly + Secure + SameSite.
- [ ] Mongo operator injection tested (`{"$gt": ""}` in login/body).
- [ ] CORS only allows known origins.
- [ ] Rate limits active on auth and report endpoints.
- [ ] Upload type/size validated server-side.
- [ ] ML service and ingest endpoints unusable without keys.
- [ ] `npm audit` / `pip-audit` clean of high severity.
- [ ] Error responses leak no stack traces in production.

## 9. Performance and reliability (light)
- Risk endpoints answer from DB with indexes; check query plans for `/risks` and `/reports`.
- Load test (k6/Artillery, small) on read endpoints to confirm no per-request ML calls.
- Verify ingest run completes within the GitHub Actions job timeout.

## 10. Defect handling
Record bugs as issues with: steps, expected/actual, severity (blocker/major/minor), linked TC ID. Fix + add regression test.

## 11. Test data
Seed script creates: 1 admin, 2 authorities, 5 citizens, 3 regions, 5 shelters, 20 mixed reports, fixtures for each hazard. Never use real personal data.
