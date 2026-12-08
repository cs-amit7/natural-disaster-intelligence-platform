# DEPLOYMENT — NDIP (free-tier)

Related: [ARCHITECTURE](ARCHITECTURE.md) · [DECISION_LOG ADR-017](DECISION_LOG.md)

> **Verify every provider's current free limits before relying on them** — they change often. Keep a fallback for each service.

## 1. Platform map
| Component | Primary choice | Alternatives | Free-tier caveats |
|---|---|---|---|
| Client (React) | **Vercel** | Netlify, Cloudflare Pages | fine for static builds; use rewrites to proxy `/api` (see §4) |
| API (Node/Express) | **Render** (Web Service, free) | Koyeb, Railway/Fly (check if free credits apply) | sleeps after inactivity → cold start of tens of seconds |
| ML service (FastAPI) | **Hugging Face Spaces (Docker)** | Render | Spaces: listen on the port the Space config expects (commonly 7860); may sleep when idle |
| Database | **MongoDB Atlas M0** | — | ~512 MB; whitelist IPs (free hosts have dynamic IPs → `0.0.0.0/0` + strong credentials, or a restricted range if known) |
| Image storage | **Cloudinary** free | Supabase Storage | monthly transformation/bandwidth limits |
| Scheduler | **GitHub Actions** `schedule` | cron-job.org | scheduled runs can be delayed; in inactive repos schedules may be auto-disabled — commit occasionally or re-enable |
| Email alerts (P2) | Brevo / Resend free | Gmail SMTP (dev only) | daily send limits |
| Maps | OpenStreetMap tiles | Stadia/MapTiler free keys | OSM tile usage policy: low traffic, attribution required |
| Monitoring | UptimeRobot (free) | GitHub Actions ping | keeps services warm + alerts on downtime |

## 2. Environments
`local` → `staging` (optional, same free stack, separate Atlas DB/db name) → `production`. Use separate secrets per environment.

## 3. Environment variables

### server/.env
| Var | Purpose |
|---|---|
| `NODE_ENV` | `development` / `production` |
| `PORT` | server port |
| `MONGODB_URI` | Atlas connection string |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | long random strings |
| `COOKIE_DOMAIN` / `COOKIE_SAMESITE` | cookie settings (see §4) |
| `CLIENT_ORIGIN` | CORS allow-list (comma-separated) |
| `ML_SERVICE_URL`, `ML_SERVICE_KEY` | FastAPI base URL + shared secret |
| `INTERNAL_INGEST_KEY` | secret for `/internal/ingest` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | image upload |
| `FIRMS_MAP_KEY` | NASA FIRMS (P2) |
| `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM` | alerts (P2) |

### ml-service/.env
`ML_SERVICE_KEY`, `MODEL_DIR`, `LOG_LEVEL`

### client/.env
`VITE_API_BASE_URL` (use `/api` if proxying), `VITE_MAP_TILE_URL` (optional)

Generate secrets: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## 4. Cookies and CORS across domains (common trap)
If client (`*.vercel.app`) and API (`*.onrender.com`) are different sites, browsers may block third-party cookies. **Preferred fix:** make the API appear same-origin using a Vercel rewrite:
```json
{ "rewrites": [{ "source": "/api/:path*", "destination": "https://<your-api>.onrender.com/api/:path*" }] }
```
Then cookies are first-party; set `VITE_API_BASE_URL=/api`. Fallback: custom domain with subdomains (`app.` and `api.`) and `Domain=.yourdomain`.

## 5. Deploy steps

### 5.1 Database
1. Create Atlas M0 cluster → DB user (strong password) → network access → copy URI.
2. Run seed script once (regions, admin user, shelters).

### 5.2 ML service (Hugging Face Spaces, Docker)
1. Create Space (Docker). Add `Dockerfile`:
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
```
2. Set Space secrets: `ML_SERVICE_KEY`. Commit model `.joblib` files (keep them small) or load from Releases.
3. Test: `GET /health`.

### 5.3 API (Render)
1. New Web Service from repo, root dir `server`, build `npm ci`, start `node src/index.js` (or your start script).
2. Add env vars from §3. Health check path `/api/health`.
3. Confirm it reaches Atlas and the ML service.

### 5.4 Client (Vercel)
1. Import repo, root dir `client`, framework Vite, build `npm run build`, output `dist`.
2. Add `vercel.json` rewrites (§4). Set env vars.

### 5.5 Scheduler (GitHub Actions)
`.github/workflows/ingest.yml`:
```yaml
name: ingest
on:
  schedule:
    - cron: "0 */6 * * *"   # every 6 hours (UTC)
  workflow_dispatch: {}
jobs:
  ingest:
    runs-on: ubuntu-latest
    steps:
      - name: Wake API
        run: curl -fsS --retry 5 --retry-delay 15 "${{ secrets.API_URL }}/api/health"
      - name: Run ingestion
        run: |
          curl -fsS -X POST "${{ secrets.API_URL }}/api/internal/ingest" \
            -H "X-Internal-Key: ${{ secrets.INTERNAL_INGEST_KEY }}" \
            -H "Content-Type: application/json" --max-time 280
```
Add repo secrets `API_URL`, `INTERNAL_INGEST_KEY`. Optional second workflow pings `/api/health` every ~10–14 min during demo periods (don't abuse free tiers).

### 5.6 CI (`.github/workflows/ci.yml`)
On PR: install, lint, test for `server`, `client`, `ml-service`; run `npm audit --audit-level=high` and `pip-audit`.

## 6. Cold-start handling
- Client shows a "waking up server" state with retry (max ~60 s).
- Ingest workflow pings health first.
- Data always served from DB, so pages still render once the API is awake.

## 7. Release checklist
- [ ] All tests green in CI
- [ ] Env vars set in each host
- [ ] Atlas network rules + credentials reviewed
- [ ] `/health` OK on all three services
- [ ] One manual ingest run succeeded (check `ingest_runs`)
- [ ] CORS/cookies verified in a real browser (login persists after refresh)
- [ ] Disclaimers visible (not an official warning; earthquakes not predictable)
- [ ] Seed/admin password changed

## 8. Rollback
Vercel/Render keep previous deployments → redeploy last good build. Models are versioned: switch `metadata.json` / model file to previous version. DB changes: additive only; keep migration scripts in `server/scripts`.

## 9. Cost guardrails
Stay on free plans; set Cloudinary and email limits/alerts; cap image size; cap ingestion regions; no paid add-ons without a Decision Log entry.
