import re
from typing import Optional

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import utcnow
from app.models.entities import Campus, MenuItem, Order, Pool, Restaurant, Student
from app.schemas.all_schemas import (
    AIAssistantResponse,
    AffordableFoodItemOut,
    MenuItemOut,
    PoolPredictionOut,
    PoolRecommendationOut,
)
from app.services.pool_service import get_active_members, serialize_pool


def predict_pool_formation(pool: Pool) -> PoolPredictionOut:
    """
    Heuristic estimator for whether an open pool will reach its min_participants.
    Clearly labeled as a heuristic estimate, never a guarantee.
    """
    active_count = len(get_active_members(pool))
    min_req = max(1, pool.min_participants)
    max_cap = max(min_req, pool.max_capacity)

    now = utcnow()
    closes = pool.closes_at.replace(tzinfo=None) if pool.closes_at.tzinfo else pool.closes_at
    mins_left = max(0.0, (closes - now).total_seconds() / 60.0)

    factors: list[str] = []

    if pool.status in ("ordered", "completed") or active_count >= min_req:
        prob = 95 if active_count >= min_req else 90
        factors.append(f"Minimum target ({min_req} students) already reached ({active_count}/{max_cap}).")
        label = "High Likelihood (Target Met)"
    elif pool.status == "cancelled":
        prob = 0
        factors.append("Pool has been cancelled.")
        label = "Inactive"
    else:
        progress_ratio = active_count / min_req
        needed = min_req - active_count

        score = 30.0 + progress_ratio * 42.0

        if mins_left >= 15:
            score += 15.0
            factors.append(f"{int(mins_left)} min remaining gives ample join window.")
        elif mins_left >= 7:
            score += 8.0
            factors.append(f"{int(mins_left)} min remaining; moderate join window.")
        else:
            score -= 12.0
            factors.append(f"Only {int(mins_left)} min left before closing.")

        if pool.restaurant.rating >= 4.5:
            score += 7.0
            factors.append(f"{pool.restaurant.name} is popular on campus ({pool.restaurant.rating}★).")
        if pool.restaurant.campus_distance_km <= 1.8:
            score += 5.0
            factors.append(f"Short delivery distance ({pool.restaurant.campus_distance_km} km).")

        if needed == 1:
            score += 10.0
            factors.append("Needs just 1 more student to lock in minimum target.")
        elif needed >= 3 and mins_left < 10:
            score -= 10.0
            factors.append(f"Needs {needed} more students in under 10 minutes.")

        prob = int(max(12, min(92, round(score))))
        if prob >= 75:
            label = "High Likelihood"
        elif prob >= 50:
            label = "Moderate Likelihood"
        else:
            label = "Low Likelihood"

    return PoolPredictionOut(
        pool_id=pool.id,
        probability_percent=prob,
        likelihood_label=label,
        is_heuristic=True,
        disclaimer="Heuristic estimate based on current fill ratio, remaining time window, and restaurant popularity — not a guaranteed outcome.",
        factors=factors,
    )


def _resolve_campus_id(db: Session, student: Optional[Student]) -> int:
    if student is not None and student.campus_id:
        return student.campus_id
    first_campus = db.query(Campus).order_by(Campus.id).first()
    return first_campus.id if first_campus else 1


def recommend_pools_for_student(
    db: Session,
    student: Optional[Student] = None,
    restaurant_id: Optional[int] = None,
    preferred_tags: Optional[list[str]] = None,
    limit: int = 6,
) -> list[PoolRecommendationOut]:
    """
    Intelligent matching engine using campus, hostel proximity, restaurant compatibility,
    distance, remaining time window, capacity, and estimated savings.
    """
    target_campus_id = _resolve_campus_id(db, student)
    query = db.query(Pool).filter(
        Pool.campus_id == target_campus_id,
        Pool.status == "open",
    )
    if restaurant_id is not None:
        query = query.filter(Pool.restaurant_id == restaurant_id)

    pools = query.all()
    now = utcnow()
    scored: list[tuple[int, Pool, list[str], PoolPredictionOut]] = []

    for pool in pools:
        active_members = get_active_members(pool)
        p_count = len(active_members)
        if p_count >= pool.max_capacity:
            continue

        closes = pool.closes_at.replace(tzinfo=None) if pool.closes_at.tzinfo else pool.closes_at
        mins_left = (closes - now).total_seconds() / 60.0
        if mins_left <= 0:
            continue

        score = 40
        reasons: list[str] = ["Matches your campus pickup gate"]

        if student and student.hostel_id and pool.hostel_id == student.hostel_id:
            score += 18
            reasons.append(f"Same hostel group ({student.hostel.name if student.hostel else 'Your Hostel'})")
        elif pool.hostel_id is not None:
            score += 6

        next_count = p_count + 1
        solo_fee = pool.restaurant.delivery_fee_solo
        next_shared = round(solo_fee / next_count, 2)
        immediate_savings = round(solo_fee - next_shared, 2)
        score += min(22, p_count * 6)
        reasons.append(f"Joining drops delivery from ₹{solo_fee:.0f} to ₹{next_shared:.0f} (save ₹{immediate_savings:.0f})")

        dist = pool.restaurant.campus_distance_km
        if dist <= 1.5:
            score += 10
            reasons.append(f"Very close to campus ({dist:.1f} km)")
        elif dist <= 2.2:
            score += 5

        if 4 <= mins_left <= 25:
            score += 8
            reasons.append(f"Ideal {int(mins_left)} min order window")
        elif mins_left > 25:
            score += 4

        if preferred_tags:
            overlap = set(preferred_tags).intersection(set(pool.restaurant.compatible_tags or []))
            if overlap:
                score += 8
                reasons.append(f"Matches preferences: {', '.join(sorted(overlap))}")

        if pool.max_capacity - p_count == 1:
            score += 7
            reasons.append("Final spot left — locks maximum savings immediately!")

        prediction = predict_pool_formation(pool)
        scored.append((min(99, score), pool, reasons, prediction))

    scored.sort(key=lambda x: (-x[0], -len(get_active_members(x[1]))))

    return [
        PoolRecommendationOut(
            pool=serialize_pool(pool, student.id if student else None),
            match_score=score,
            reasons=reasons,
            prediction=prediction,
        )
        for score, pool, reasons, prediction in scored[:limit]
    ]


def recommend_affordable_food(
    db: Session,
    student: Optional[Student] = None,
    max_budget: float = 150.0,
    veg_only: Optional[bool] = None,
    limit: int = 8,
) -> list[AffordableFoodItemOut]:
    target_campus_id = _resolve_campus_id(db, student)
    open_pools = (
        db.query(Pool)
        .filter(Pool.campus_id == target_campus_id, Pool.status == "open")
        .all()
    )
    best_pool_by_rest: dict[int, Pool] = {}
    for p in open_pools:
        active = len(get_active_members(p))
        if active < p.max_capacity:
            prev = best_pool_by_rest.get(p.restaurant_id)
            if not prev or len(get_active_members(p)) > len(get_active_members(prev)):
                best_pool_by_rest[p.restaurant_id] = p

    items_query = (
        db.query(MenuItem)
        .join(Restaurant)
        .filter(Restaurant.is_active == True, MenuItem.is_available == True)
    )
    if veg_only is True:
        items_query = items_query.filter(MenuItem.is_veg == True)

    all_items = items_query.all()
    recommendations: list[AffordableFoodItemOut] = []

    for mi in all_items:
        rest = mi.restaurant
        pool = best_pool_by_rest.get(rest.id)
        if pool:
            projected_members = min(pool.max_capacity, len(get_active_members(pool)) + 1)
            shared_fee = round(rest.delivery_fee_solo / max(1, projected_members), 2)
        else:
            shared_fee = round(rest.delivery_fee_solo / 5.0, 2)

        est_pool_total = round(mi.price + shared_fee + rest.platform_fee, 2)
        est_solo_total = round(mi.price + rest.delivery_fee_solo + rest.platform_fee, 2)
        est_savings = round(est_solo_total - est_pool_total, 2)

        if est_pool_total <= max_budget:
            reason = (
                f"Total ₹{est_pool_total:.0f} with active pool {pool.code} (saves ₹{est_savings:.0f})"
                if pool
                else f"Est. ₹{est_pool_total:.0f} in a 5-student pool (saves ₹{est_savings:.0f})"
            )
            recommendations.append(
                AffordableFoodItemOut(
                    menu_item=MenuItemOut.model_validate(mi),
                    restaurant_name=rest.name,
                    restaurant_id=rest.id,
                    active_pool_id=pool.id if pool else None,
                    active_pool_code=pool.code if pool else None,
                    estimated_pool_total=est_pool_total,
                    estimated_solo_total=est_solo_total,
                    estimated_savings=est_savings,
                    reason=reason,
                )
            )

    recommendations.sort(
        key=lambda r: (
            0 if r.active_pool_id is not None else 1,
            -r.estimated_savings,
            r.estimated_pool_total,
        )
    )
    return recommendations[:limit]


def _resolve_free_ai_provider() -> tuple[str, str, str, str]:
    """
    Resolve configured free AI provider (groq | gemini | openrouter | openai_compatible | local).
    Returns (provider_name, api_url, api_key, model).
    """
    provider = (settings.AI_PROVIDER or "auto").lower().strip()
    api_key = settings.AI_API_KEY or settings.LLM_API_KEY
    custom_url = settings.AI_API_URL or settings.LLM_API_URL
    model = settings.AI_MODEL or settings.LLM_MODEL

    if provider == "local" or not api_key:
        return ("local", "", "", "")

    if provider == "auto":
        if custom_url:
            provider = "openai_compatible"
        elif api_key.startswith("gsk_"):
            provider = "groq"
        elif api_key.startswith("AIza"):
            provider = "gemini"
        elif api_key.startswith("sk-or-"):
            provider = "openrouter"
        else:
            provider = "openai_compatible"

    if provider == "groq":
        return (
            "groq",
            custom_url or "https://api.groq.com/openai/v1/chat/completions",
            api_key,
            model or "openai/gpt-oss-20b",
        )
    if provider == "openrouter":
        return (
            "openrouter",
            custom_url or "https://openrouter.ai/api/v1/chat/completions",
            api_key,
            model or "openrouter/free",
        )
    if provider == "gemini":
        chosen_model = model or "gemini-2.5-flash"
        return (
            "gemini",
            custom_url or f"https://generativelanguage.googleapis.com/v1beta/models/{chosen_model}:generateContent",
            api_key,
            chosen_model,
        )
    if provider == "openai_compatible" and custom_url:
        return ("openai_compatible", custom_url, api_key, model or "gpt-4o-mini")

    return ("local", "", "", "")


async def _try_free_ai_provider(prompt: str, context_summary: str) -> tuple[Optional[str], str]:
    """Call configured free AI API provider with automatic fallback to None on rate-limit/error."""
    provider, url, api_key, model = _resolve_free_ai_provider()
    if provider == "local" or not url or not api_key:
        return (None, "local")

    system_msg = (
        "You are the Campus Pool AI Assistant. Answer concisely using ONLY the provided live database context. "
        "Never invent restaurants, prices, or order statuses."
    )
    user_msg = f"Live Campus Pool Context:\n{context_summary}\n\nStudent Question: {prompt}"

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            if provider == "gemini":
                resp = await client.post(
                    f"{url}?key={api_key}",
                    headers={"Content-Type": "application/json"},
                    json={
                        "contents": [{"parts": [{"text": f"{system_msg}\n\n{user_msg}"}]}],
                        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 260},
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    cands = data.get("candidates") or []
                    parts = (cands[0].get("content", {}).get("parts") or []) if cands else []
                    if parts and parts[0].get("text"):
                        return (parts[0]["text"].strip(), provider)
            else:
                resp = await client.post(
                    url,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": system_msg},
                            {"role": "user", "content": user_msg},
                        ],
                        "temperature": 0.2,
                        "max_tokens": 260,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    choices = data.get("choices") or []
                    if choices and choices[0].get("message", {}).get("content"):
                        return (choices[0]["message"]["content"].strip(), provider)
    except Exception:
        return (None, "local")
    return (None, "local")


async def answer_assistant_query(
    db: Session,
    student: Optional[Student],
    question: str,
    budget: Optional[float] = None,
) -> AIAssistantResponse:
    """
    Hybrid rule-based local assistant with configurable free-tier AI provider enhancement.
    Never claims external AI connection when running locally.
    """
    q = question.lower().strip()
    pool_recs = recommend_pools_for_student(db, student, limit=4)

    extracted_budget = budget
    if extracted_budget is None:
        match = re.search(r"(?:under|below|within|₹|rs\.?)\s*(\d{2,4})", q)
        if match:
            extracted_budget = float(match.group(1))
    effective_budget = extracted_budget or 150.0

    food_recs = recommend_affordable_food(db, student, max_budget=effective_budget, limit=5)
    my_orders = (
        db.query(Order)
        .filter(Order.student_id == student.id, Order.status != "cancelled")
        .order_by(Order.updated_at.desc())
        .limit(5)
        .all()
        if student
        else []
    )

    open_pools = [r.pool for r in pool_recs]
    lines: list[str] = []
    suggested_pools = open_pools[:3]
    suggested_items = []

    if any(k in q for k in ("order status", "my order", "delivery", "where is", "otp", "pickup")):
        if my_orders:
            lines.append("Here is your latest Campus Pool order status:")
            for o in my_orders[:3]:
                stage = (
                    o.pool.delivery.stage_label
                    if o.pool and o.pool.delivery
                    else (f"Pool {o.pool.status}" if o.pool else "Solo order")
                )
                otp_note = (
                    "Collected ✓"
                    if (o.pickup_otp and o.pickup_otp.is_verified)
                    else f"OTP `{o.pickup_otp.otp_code}`"
                    if o.pickup_otp
                    else "Awaiting payment"
                )
                lines.append(
                    f"• **{o.restaurant.name}** (`{o.pool.code if o.pool else 'SOLO'}`) — Order `{o.status}` • {stage} • {otp_note}"
                )
        else:
            lines.append("You have no active orders yet. Join an open pool or pick a restaurant to start!")

    elif any(k in q for k in ("save the most", "most savings", "best pool", "which pool", "recommend pool")):
        if pool_recs:
            top = pool_recs[0]
            p = top.pool
            next_split = round(p.solo_delivery_fee / max(1, p.participant_count + 1), 2)
            save_now = round(p.solo_delivery_fee - next_split, 2)
            lines.append(
                f"Best pool right now: **{p.title}** (`{p.code}`) from **{p.restaurant_name}**."
            )
            lines.append(
                f"It already has {p.participant_count}/{p.max_capacity} students, so joining drops delivery from ₹{p.solo_delivery_fee:.0f} to ₹{next_split:.0f} (instant savings of ₹{save_now:.0f}; ₹{p.estimated_savings:.0f} at full pool)."
            )
            lines.append(
                f"Heuristic formation outlook: {top.prediction.probability_percent}% ({top.prediction.likelihood_label})."
            )
        else:
            lines.append("No open pools are currently active on your campus. You can start a new pool from any restaurant page!")

    elif any(k in q for k in ("under", "budget", "cheap", "afford", "eat", "order", "meal", "₹", "rs")):
        suggested_items = food_recs
        if food_recs:
            lines.append(f"Top meals fitting within **₹{effective_budget:.0f}** (including shared delivery & ₹5 platform fee):")
            for rec in food_recs[:4]:
                pool_note = f"via Pool {rec.active_pool_code}" if rec.active_pool_code else "in a 5-student pool"
                lines.append(
                    f"• **{rec.menu_item.name}** ({rec.restaurant_name}) — Food ₹{rec.menu_item.price:.0f} → **₹{rec.estimated_pool_total:.0f} total** {pool_note} (save ₹{rec.estimated_savings:.0f})."
                )
        else:
            lines.append(f"No items fit under ₹{effective_budget:.0f} with fees included. Try raising your budget to ₹120–₹150.")

    elif any(k in q for k in ("how much", "save", "savings", "calculation", "example")):
        lines.append("With Campus Pool, delivery charges are split equally among pool participants:")
        lines.append("• **Example**: A ₹99 meal ordered solo costs ₹99 + ₹40 delivery + ₹5 platform fee = **₹144**.")
        lines.append("• In a **5-student pool**, delivery drops to ₹40 ÷ 5 = **₹8 each**, making your total **₹112** — saving **₹32 (80% off delivery)**!")
        if pool_recs:
            lines.append(
                f"Right now, **{pool_recs[0].pool.code}** ({pool_recs[0].pool.restaurant_name}) has {pool_recs[0].pool.participant_count}/{pool_recs[0].pool.max_capacity} students."
            )

    elif any(k in q for k in ("restaurant", "active pool", "active pools", "open")):
        if open_pools:
            lines.append(f"There are **{len(open_pools)} active pools** on your campus right now:")
            for p in open_pools:
                lines.append(
                    f"• **{p.restaurant_name}** — Pool `{p.code}` ({p.participant_count}/{p.max_capacity} joined, {p.seconds_remaining // 60}m left, pickup at {p.pickup_point})."
                )
        else:
            lines.append("There are currently no open pools on your campus, though all 6 partner restaurants are available to start a new pool.")
    else:
        suggested_items = food_recs[:3]
        lines.append("Here is a live Campus Pool summary for your campus:")
        if pool_recs:
            top = pool_recs[0].pool
            lines.append(
                f"• Top active pool: **{top.restaurant_name}** (`{top.code}`, {top.participant_count}/{top.max_capacity} members, {top.seconds_remaining // 60}m left)."
            )
        if food_recs:
            best_meal = food_recs[0]
            lines.append(
                f"• Top budget pick under ₹{effective_budget:.0f}: **{best_meal.menu_item.name}** at ₹{best_meal.estimated_pool_total:.0f} total (saves ₹{best_meal.estimated_savings:.0f})."
            )
        lines.append("Ask me about pool savings, meals under ₹150, active restaurants, or your order status!")

    rule_answer = "\n".join(lines)

    context_str = "\n".join(
        [f"Pool {r.pool.code}: {r.pool.restaurant_name}, {r.pool.participant_count}/{r.pool.max_capacity} members, {r.pool.seconds_remaining//60}m left" for r in pool_recs]
        + [f"Item: {i.menu_item.name} ({i.restaurant_name}) food=₹{i.menu_item.price}, pool_total=₹{i.estimated_pool_total}" for i in food_recs]
        + [f"MyOrder {o.pool.code if o.pool else 'SOLO'}: status={o.status}, stage={o.pool.delivery.stage_label if o.pool and o.pool.delivery else 'open'}" for o in my_orders[:2]]
    )
    llm_text, used_provider = await _try_free_ai_provider(question, context_str)

    if llm_text:
        return AIAssistantResponse(
            answer=llm_text,
            mode=f"ai_provider:{used_provider}",
            llm_connected=True,
            suggested_pools=suggested_pools,
            suggested_items=suggested_items,
            disclaimer=f"Response generated via configured free AI provider ({used_provider}) grounded in live Campus Pool data.",
        )

    return AIAssistantResponse(
        answer=rule_answer,
        mode="rule_based_local",
        llm_connected=False,
        suggested_pools=suggested_pools,
        suggested_items=suggested_items,
        disclaimer="Powered by Campus Pool's local rule-based engine (no external AI API key configured or rate-limited).",
    )
