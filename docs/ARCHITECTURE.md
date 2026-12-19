# Campus Pool — System Architecture & Database Design

## 1. Relational Database Schema (13 Models)

All tables are defined in `backend/app/models/entities.py` using standard SQLAlchemy types compatible with both **SQLite** and **PostgreSQL**:

1. `campuses` — University campuses with designated campus pickup gate name, coordinates, and instructions.
2. `hostels` — Hostel blocks linked to a campus with walking distance to the pickup gate.
3. `students` — Anonymous browser session participants & seeded demo participants (`guest_id` session reference, optional display label, campus, hostel, default simulated UPI handle). No user-facing accounts or passwords exist.
4. `restaurants` — Partner sample restaurants with solo delivery fee, platform fee, distance, and tags.
5. `menu_items` — Categorized dishes with prices, veg/non-veg flags, and prep times.
6. `pools` — Time-windowed group orders (`code`, `min_participants`, `max_capacity`, `closes_at`, `status`).
7. `pool_members` — Active/left/paid membership records per participant per pool.
8. `orders` — Independent per-participant order/cart inside a pool, storing dynamic solo vs pooled fee breakdown.
9. `order_items` — Line items referencing menu items with price snapshots.
10. `payments` — Simulated UPI payment records with unique `transaction_ref` and duplicate-payment guard.
11. `deliveries` — 7-stage delivery tracker (`pool_formed` → `order_collected`) with rider details and event history.
12. `pickup_otps` — Optional order-collection confirmation mechanism: unique 6-digit personal OTP per paid order (`is_verified`, `collected_at`, `verification_attempts`). Never used for login or authentication.
13. `notifications` — Per-participant alerts for pool joins, payments, delivery stages, and OTP collection.

## 2. Security, Concurrency & Isolation Guarantees

- **Zero-Auth Instant Access:** All discovery, dashboard, AI, and live ordering endpoints are accessible immediately without login, registration, passwords, or auth tokens.
- **Anonymous Session Isolation:** Each browser session automatically generates an internal `X-Session-ID` reference. Ownership checks on `orders`, `payments`, and `pickup_otps` prevent one participant from viewing, modifying, paying for, or verifying another participant's order (`HTTP 403`).
- **Concurrency Safety:** `join_pool` uses per-pool locks on SQLite and `SELECT ... FOR UPDATE` row locks on PostgreSQL so simultaneous joins cannot exceed `max_capacity`.
- **Leave Isolation:** Leaving an open pool sets only that participant's membership to `left` and unpaid order to `cancelled` — remaining pool members' orders stay intact and shared fees recalculate automatically.
- **Rate Limiting & Validation:** Sliding-window rate limiters protect pool creation/joining, simulated payments, OTP verification, and demo resets alongside strict Pydantic v2 validation.

## 3. Real-Time Live Ordering (`backend/app/core/live_ws.py`)

- **WebSockets (`/api/v1/ws/live`) + Automatic Polling Fallback:** Broadcasts live DB-backed metrics (`total_students_ordering`, `active_pools_count`, `total_available_slots`, `total_food_items_count`, `aggregate_order_value`, and per-pool member lists) whenever pools are created, joined, left, updated, paid, or dispatched.

## 4. AI Service (`backend/app/ai/engine.py`)

- **Intelligent Order Matching:** Scores open pools on campus by hostel affinity, current participant fill (immediate delivery split savings), restaurant distance, remaining time window, and capacity bonus.
- **Affordable Food Recommender:** Evaluates menu items + pooled delivery + platform fee against student budget.
- **Heuristic Pool Formation Predictor:** Estimates likelihood of meeting `min_participants` using current fill ratio, remaining minutes, and restaurant popularity, explicitly flagged `is_heuristic: True`.
- **Hybrid AI Assistant:** Answers questions from live DB state via local rule-based engine, with optional free-tier AI API enhancement (`AI_PROVIDER` = `groq` | `gemini` | `openrouter` | `openai_compatible`) and graceful fallback on errors/rate limits.
