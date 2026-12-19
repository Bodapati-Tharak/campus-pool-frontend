# Campus Pool

**Tagline:** *Order Together. Save Together.*

Campus Pool is an AI-powered campus food-order pooling platform built for college hostels and universities. Visitors open the dashboard immediately with **zero login, registration, or password barriers**, browse partner restaurants, create or join time-windowed pools, maintain separate personal carts, split delivery charges transparently, pay individually via simulated UPI, and collect orders at a shared campus pickup gate using a personal 6-digit pickup OTP.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, React Router, Axios, Lucide React
- **Backend:** Python 3, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, WebSockets (`/api/v1/ws/live`)
- **Database:** SQLite (default at `database/campus_pool.db`), PostgreSQL-compatible via `DATABASE_URL`
- **AI Engine:** Local Python rule-based matching, heuristic pool formation predictor, affordable food engine, and optional free-tier AI provider integration via environment variables (`AI_PROVIDER` / `AI_API_KEY` — works 100% offline with no paid API keys)

---

## Project Structure

```text
~/Applications/Swiggy/
├── frontend/
│   ├── public/images/       # Custom SVG food & restaurant artwork
│   └── src/
│       ├── components/      # Logo, CountdownBadge, BillBreakdownCard, DeliveryStepper, PoolCard
│       ├── context/         # Anonymous browser session & campus preferences state
│       ├── hooks/           # Real-time WebSocket + polling fallback hook (useLiveOrdering)
│       ├── layouts/         # Responsive Swiggy-inspired AppLayout
│       ├── pages/           # Dashboard, Restaurants, Menu, Pools, Cart, Checkout, Delivery, OTP, Savings, Orders, AI, Simulator
│       ├── services/        # Typed Axios API client + base-path asset helper
│       └── types/           # TypeScript interfaces
├── backend/
│   ├── app/
│   │   ├── ai/              # Intelligent matching, recommendations, heuristic predictor, AI assistant
│   │   ├── api/             # REST & WebSocket endpoints (sessions, restaurants, pools, orders, payments/delivery/OTP, AI/simulator)
│   │   ├── core/            # Config, SQLAlchemy engine, anonymous session isolation, rate limiters, live WS manager
│   │   ├── models/          # 13 relational SQLAlchemy models
│   │   ├── schemas/         # Pydantic v2 request/response schemas
│   │   ├── services/        # Pool, order/payment/OTP, and seed services
│   │   └── main.py          # FastAPI entrypoint
│   ├── alembic/             # Database schema migrations
│   ├── tests/               # Pytest + headless Chromium multi-user E2E test suites
│   └── requirements.txt
├── database/                # SQLite database file (campus_pool.db)
├── docs/                    # Architecture & deployment guide
├── .env.example
├── docker-compose.yml
├── render.yaml
└── README.md
```

---

## Quick Start

### 1. Start the Backend (FastAPI)

```bash
cd ~/Applications/Swiggy/backend
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- Backend API: `http://127.0.0.1:8000`
- Swagger UI Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/health`

*(If setting up from scratch on another machine: `python -m venv .venv && .venv/bin/pip install -r requirements.txt`)*

### 2. Start the Frontend (React + Vite)

```bash
cd ~/Applications/Swiggy/frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

- Frontend URL: `http://127.0.0.1:5173`

*(Vite proxies `/api` and WebSocket `/api/v1/ws/live` requests automatically to `http://127.0.0.1:8000`.)*

---

## Product Architecture: Swiggy Feature vs. Hackathon Demo Mode

- **Production Integration (Proposed Swiggy Feature):** Campus Pool is designed to run inside the existing authenticated Swiggy application. Swiggy owns authentication and passes the authorized customer identity through the `HostIdentityProvider` → `UserContext` contract (`backend/app/core/user_context.py`, `frontend/src/context/UserContext.tsx`). This prototype does **not** connect to Swiggy's private internal APIs or authentication infrastructure.
- **Hackathon Demo Mode (Active Default):** Runs standalone with **zero login, registration, email, password, phone, or name prompts**. Each browser generates an automatic anonymous internal `X-Session-ID` reference in `localStorage` purely to keep concurrent browser carts, bills, simulated UPI payments, and private 6-digit pickup OTPs isolated (`HTTP 403` enforced on cross-session tampering).

---

## Bill Calculation Demonstration (₹99 Example)

- **Food Price:** ₹99.00
- **Solo Delivery Fee:** ₹40.00
- **Shared Delivery (5 students):** ₹40 ÷ 5 = ₹8.00 each
- **Platform Fee:** ₹5.00
- **Solo Total:** ₹99 + ₹40 + ₹5 = **₹144.00**
- **Campus Pool Total:** ₹99 + ₹8 + ₹5 = **₹112.00**
- **Savings:** **₹32.00** (80% off delivery charges)

---

## Running Tests & Production Build

```bash
# Alembic migration check
cd ~/Applications/Swiggy/backend
DATABASE_URL="sqlite:///./ci_migration_check.db" .venv/bin/alembic upgrade head && rm -f ci_migration_check.db

# Backend automated test suite (Pytest, including concurrency & WebSocket tests)
cd ~/Applications/Swiggy/backend
.venv/bin/pytest -v tests/

# Headless Chromium browser E2E tests (with local servers running)
cd ~/Applications/Swiggy/backend
.venv/bin/python tests/e2e_playwright.py
.venv/bin/python tests/e2e_multi_guest.py

# Frontend TypeScript check, production build & security audit
cd ~/Applications/Swiggy/frontend
npm run build
npm audit --omit=dev
```

---

## Documentation

- [System Architecture & Database Schema](docs/ARCHITECTURE.md)
- [Docker, Free Cloud Deployment & Troubleshooting](docs/DEPLOYMENT.md)

---

## Known Limitations & Simulation Scope

1. **Sample Restaurant Data:** Menus and restaurant profiles are seeded locally for demonstration. Campus Pool does not connect to Swiggy's private internal APIs.
2. **Simulated UPI Payments:** UPI payments are recorded in a local sandbox (`is_simulated = True`). No real money is moved or settled with payment gateways.
3. **Simulated Delivery Stages:** The 7-stage delivery progression is driven by the pool participant/simulator rather than a live GPS courier feed.
4. **Heuristic Pool Prediction & Optional Free AI:** Pool formation probabilities are transparent heuristics, not guarantees. The AI Assistant uses a deterministic local rule-based engine unless a free-tier `AI_API_KEY` (Groq/Gemini/OpenRouter) is configured in environment variables.
