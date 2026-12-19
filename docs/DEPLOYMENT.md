# Campus Pool — Production, Docker & Free Cloud Deployment Guide

## 1. Recommended Zero-Cost Cloud Stack (Verified 2026 Limits)

| Layer | Provider | Free Tier Allowance | Key Trade-Offs |
|---|---|---|---|
| **Static Frontend** | **Vercel** (Hobby) or **Cloudflare Pages** | 100 GB bandwidth/mo, global CDN, automatic HTTPS | Vercel Hobby is non-commercial; Cloudflare Pages has no commercial restriction |
| **PostgreSQL DB** | **Neon** (Free Plan, no card) | 1 GB storage/project, 100 CU hrs/mo, permanent DB | Compute scales to zero after 5 mins idle (1–2s cold wake on first query) |
| **FastAPI Backend** | **Render** (Free Web Service, no card) | 512 MB RAM, 750 compute hrs/mo, HTTPS included | Spins down after 15 mins idle (~50s cold start on first request) |
| **CI/CD** | **GitHub Actions** | Automated Pytest + Alembic check + Vite build + `npm audit` | Runs on every push/PR to `main` or `master` |

*(Note: Avoid Render's free PostgreSQL add-on for persistent apps because Render's free Postgres expires after 30 days. Use Neon instead.)*

---

## 2. Database Migrations (Alembic)

```bash
cd ~/Applications/Swiggy/backend
.venv/bin/alembic upgrade head
```

The backend `Dockerfile` and `render.yaml` automatically run `alembic upgrade head` on startup before launching Uvicorn.

---

## 3. Free AI Provider Options (Optional — Works Without Any Key)

Campus Pool defaults to its local deterministic rule-based engine (`AI_PROVIDER=local` or blank `AI_API_KEY`). To optionally enable natural-language responses using a free provider (no credit card required):

- **Groq (`AI_PROVIDER=groq`)**: `https://api.groq.com/openai/v1/chat/completions`, default `openai/gpt-oss-20b` (10–30 RPM, 8K TPM, 200K TPD)
- **Google Gemini (`AI_PROVIDER=gemini`)**: AI Studio free tier, default `gemini-2.5-flash` (~5–15 RPM per project)
- **OpenRouter (`AI_PROVIDER=openrouter`)**: `:free` models (`openrouter/free`, 20 RPM / 50 RPD without credit top-up)

If any provider returns an error or hits rate limits, Campus Pool falls back transparently to the local rule-based engine.

---

## 4. Local Docker Compose Stack (PostgreSQL + Backend + Nginx Frontend)

```bash
cd ~/Applications/Swiggy
docker compose up --build
```

- Frontend (Nginx): `http://localhost:8080`
- Backend (FastAPI): `http://localhost:8000`
- PostgreSQL 16: `localhost:5432`

---

## 5. Cloud Deployment Steps (GitHub Pages + Render + Neon)

1. **Push this repository to GitHub:** `https://github.com/Bodapati-Tharak/campus-pool-frontend` (branch `main`).
2. **Database (Neon — Persistent Free PostgreSQL):**
   - Create a free project on [neon.tech](https://neon.tech) (no credit card required, does not expire after 30 days).
   - Copy the pooled/direct `postgresql://...` connection string.
3. **Backend (Render — Free FastAPI Web Service):**
   - Open the Render Blueprint deploy URL:
     `https://render.com/deploy?repo=https://github.com/Bodapati-Tharak/campus-pool-frontend`
   - Authorize Render to access `Bodapati-Tharak/campus-pool-frontend`.
   - When prompted for `DATABASE_URL`, paste your Neon `postgresql://...` connection string (the backend auto-normalizes `postgres://` and `postgresql://` to `postgresql+psycopg://`).
   - Confirm `CORS_ORIGINS` is set to `https://bodapati-tharak.github.io,http://localhost:5173,http://127.0.0.1:5173`.
   - Leave `AI_API_KEY` blank to run the local rule-based AI assistant (or add a free Groq/Gemini/OpenRouter key).
   - Click **Apply** and wait for `https://<your-render-service>.onrender.com/health` to return `"status": "ok"` with `"counts": {"universities": 8, "campuses": 8, "hostels": 24, "restaurants": 10, "menu_items": 80}`.
4. **Frontend (GitHub Pages Rebuild with Backend URL):**
   - Build with `VITE_BASE_PATH="/campus-pool-frontend/" VITE_API_BASE_URL="https://<your-render-service>.onrender.com/api/v1" npm run build`
   - Publish `dist/` (including `.nojekyll`, `index.html`, `404.html`, `assets/`, `images/`) to the `gh-pages` branch.
   - Do **not** leave `VITE_API_BASE_URL` as `/api/v1` in production — GitHub Pages cannot host FastAPI or PostgreSQL.
5. **Backups & Monitoring:** Enable Neon point-in-time/branch snapshots, monitor `/health` (`database_connected`, `ai_provider_mode`, `counts`), and verify `X-Request-ID` logs in Render.

---

## 6. Troubleshooting

- **Cold start delay on Render/Neon:** First request after 15 minutes of inactivity can take 30–60s while Render wakes the container and Neon wakes compute.
- **Reset demo data:** Open `/admin` in the frontend (Operations & Simulator Console) and click **Reset Demo Data**, or call `POST /api/v1/admin/reset-demo`.
- **Database connection failure:** Verify `DATABASE_URL` uses `postgresql+psycopg://...` (auto-normalized from `postgres://` and `postgresql://` in `app/core/config.py`) and check `/health`.
