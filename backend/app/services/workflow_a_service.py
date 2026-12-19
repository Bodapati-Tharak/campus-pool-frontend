"""
Workflow A — Individual Solo Ordering + Automatic Compatible Pool Suggestion.

Flow:
1. Student selects a restaurant, adds items to their personal solo cart (`pool_id=NULL`, `order_source='solo'`).
2. Student checks out independently with simulated payment & receives their individual 6-digit pickup OTP.
3. Backend checks for compatible open pools OR recent paid solo orders from the EXACT SAME university & campus
   and same restaurant.
4. If compatible orders/pools exist, backend persists a `PoolSuggestion` (`status='pending'`) and sends a
   real-time notification.
   - If the student ACCEPTS: their EXISTING order is linked to the pool (zero duplicate orders!), their payment
     and food items remain intact, delivery shares & savings recalculate across all pool participants, and
     existing participants are notified.
   - If the student DECLINES: `status='declined'`, their order remains independent, and the same suggestion
     is never shown again.
"""

from datetime import timedelta
import random
import secrets
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import utcnow
from app.models.entities import (
    Campus,
    MenuItem,
    Notification,
    Order,
    OrderItem,
    Payment,
    PickupOTP,
    Pool,
    PoolMember,
    PoolSuggestion,
    Restaurant,
    Student,
)
from app.schemas.all_schemas import PoolSuggestionOut
from app.services.pool_service import (
    ACTIVE_MEMBER_STATUSES,
    calculate_bill_breakdown,
    generate_pool_code,
    get_active_members,
    recalculate_pool_unpaid_orders,
)


def serialize_suggestion(s: PoolSuggestion) -> PoolSuggestionOut:
    now = utcnow()
    exp = s.expires_at.replace(tzinfo=None) if s.expires_at.tzinfo else s.expires_at
    seconds_remaining = max(0, int((exp - now).total_seconds())) if s.status == "pending" else 0
    uni = s.campus.university if s.campus else None
    return PoolSuggestionOut(
        id=s.id,
        order_id=s.order_id,
        student_id=s.student_id,
        university_id=uni.id if uni else s.university_id,
        university_name=uni.name if uni else None,
        campus_id=s.campus_id,
        campus_name=s.campus.name if s.campus else "",
        restaurant_id=s.restaurant_id,
        restaurant_name=s.restaurant.name if s.restaurant else "",
        restaurant_image=s.restaurant.image_url if s.restaurant else "",
        target_pool_id=s.target_pool_id,
        target_pool_code=s.target_pool.code if s.target_pool else None,
        compatible_count=s.compatible_count,
        solo_delivery_fee=s.solo_delivery_fee,
        estimated_shared_fee=s.estimated_shared_fee,
        estimated_savings=s.estimated_savings,
        seconds_remaining=seconds_remaining,
        expires_at=s.expires_at,
        status=s.status,
        message=(
            f"{s.compatible_count} other student(s) from your campus are ordering from "
            f"{s.restaurant.name}! Join a shared delivery to save ₹{s.estimated_savings:.2f}."
        ),
        created_at=s.created_at,
    )


def get_pending_suggestion_for_order(db: Session, order_id: int) -> Optional[PoolSuggestion]:
    now = utcnow()
    s = (
        db.query(PoolSuggestion)
        .filter(
            PoolSuggestion.order_id == order_id,
            PoolSuggestion.status == "pending",
        )
        .order_by(PoolSuggestion.created_at.desc())
        .first()
    )
    if not s:
        return None
    exp = s.expires_at.replace(tzinfo=None) if s.expires_at.tzinfo else s.expires_at
    if exp <= now:
        s.status = "expired"
        db.commit()
        return None
    return s


def get_or_create_solo_cart(db: Session, student: Student, restaurant: Restaurant) -> Order:
    order = (
        db.query(Order)
        .filter(
            Order.student_id == student.id,
            Order.pool_id.is_(None),
            Order.order_source == "solo",
            Order.restaurant_id == restaurant.id,
            Order.campus_id == student.campus_id,
            Order.status == "cart",
        )
        .order_by(Order.updated_at.desc())
        .first()
    )
    if not order:
        order = Order(
            pool_id=None,
            campus_id=student.campus_id,
            student_id=student.id,
            restaurant_id=restaurant.id,
            order_source="solo",
            food_subtotal=0.0,
            solo_delivery_fee=restaurant.delivery_fee_solo,
            shared_delivery_fee=restaurant.delivery_fee_solo,
            platform_fee=restaurant.platform_fee,
            solo_total=0.0,
            pool_total=0.0,
            savings_amount=0.0,
            status="cart",
        )
        db.add(order)
        db.flush()
    return order


def recalculate_solo_order(order: Order) -> None:
    subtotal = round(sum(it.unit_price_snapshot * it.quantity for it in order.items), 2)
    order.food_subtotal = subtotal
    if subtotal <= 0:
        order.solo_total = 0.0
        order.pool_total = 0.0
        order.savings_amount = 0.0
    else:
        solo_fee = order.restaurant.delivery_fee_solo
        plat = order.restaurant.platform_fee
        order.solo_delivery_fee = solo_fee
        order.shared_delivery_fee = solo_fee
        order.platform_fee = plat
        order.solo_total = round(subtotal + solo_fee + plat, 2)
        order.pool_total = order.solo_total
        order.savings_amount = 0.0


def add_item_to_solo_cart(
    db: Session,
    student: Student,
    restaurant_id: int,
    menu_item_id: int,
    quantity: int,
    special_instructions: Optional[str] = None,
) -> Order:
    restaurant = (
        db.query(Restaurant)
        .filter(Restaurant.id == restaurant_id, Restaurant.is_active == True)
        .first()
    )
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found.")

    menu_item = (
        db.query(MenuItem)
        .filter(
            MenuItem.id == menu_item_id,
            MenuItem.restaurant_id == restaurant.id,
            MenuItem.is_available == True,
        )
        .first()
    )
    if not menu_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found or unavailable.")

    order = get_or_create_solo_cart(db, student, restaurant)
    existing = next((it for it in order.items if it.menu_item_id == menu_item.id), None)
    if existing:
        existing.quantity = min(20, existing.quantity + quantity)
        if special_instructions:
            existing.special_instructions = special_instructions.strip()
    else:
        db.add(
            OrderItem(
                order_id=order.id,
                menu_item_id=menu_item.id,
                item_name_snapshot=menu_item.name,
                unit_price_snapshot=menu_item.price,
                quantity=quantity,
                special_instructions=special_instructions.strip() if special_instructions else None,
            )
        )
    db.flush()
    db.refresh(order)
    recalculate_solo_order(order)
    db.commit()
    db.refresh(order)
    return order


def _create_suggestion_if_compatible(db: Session, order: Order, student: Student) -> Optional[PoolSuggestion]:
    """
    Check STRICTLY within the same university/campus AND same restaurant for:
      1. An open pool with remaining spots (that this student isn't already in), OR
      2. Recent paid solo orders from other students (last 60 minutes).
    Never creates duplicate or cross-university suggestions.
    """
    existing = (
        db.query(PoolSuggestion)
        .filter(PoolSuggestion.order_id == order.id)
        .first()
    )
    if existing:
        return existing if existing.status == "pending" else None

    now = utcnow()
    campus = db.query(Campus).filter(Campus.id == order.campus_id).first()
    if not campus:
        return None
    solo_fee = order.restaurant.delivery_fee_solo

    # 1. Check open pools in the exact same campus & restaurant
    open_pools = (
        db.query(Pool)
        .filter(
            Pool.campus_id == campus.id,
            Pool.restaurant_id == order.restaurant_id,
            Pool.status == "open",
        )
        .order_by(Pool.created_at.desc())
        .all()
    )
    for pool in open_pools:
        closes = pool.closes_at.replace(tzinfo=None) if pool.closes_at.tzinfo else pool.closes_at
        if closes <= now:
            continue
        active = get_active_members(pool)
        if any(m.student_id == student.id for m in active):
            continue
        if len(active) >= pool.max_capacity:
            continue

        new_count = len(active) + 1
        shared_fee = round(solo_fee / new_count, 2)
        savings = round(max(0.0, solo_fee - shared_fee), 2)
        suggestion = PoolSuggestion(
            order_id=order.id,
            student_id=student.id,
            university_id=campus.university_id,
            campus_id=campus.id,
            restaurant_id=order.restaurant_id,
            target_pool_id=pool.id,
            compatible_order_ids=[],
            compatible_count=len(active),
            solo_delivery_fee=solo_fee,
            estimated_shared_fee=shared_fee,
            estimated_savings=savings,
            expires_at=min(closes, now + timedelta(minutes=20)),
            status="pending",
        )
        db.add(suggestion)
        db.add(
            Notification(
                student_id=student.id,
                title="Students from your campus are ordering from the same restaurant!",
                message=(
                    f"{len(active)} student(s) at {campus.name} are ordering from {order.restaurant.name} "
                    f"(Pool {pool.code}). Join shared delivery to pay ₹{shared_fee:.2f} delivery and save ₹{savings:.2f}!"
                ),
                type="pool_suggestion",
            )
        )
        db.flush()
        return suggestion

    # 2. Check recent compatible solo paid orders in exact same campus & restaurant
    cutoff = now - timedelta(minutes=60)
    compat_orders = (
        db.query(Order)
        .filter(
            Order.id != order.id,
            Order.student_id != student.id,
            Order.pool_id.is_(None),
            Order.campus_id == campus.id,
            Order.restaurant_id == order.restaurant_id,
            Order.status == "paid",
        )
        .order_by(Order.updated_at.desc())
        .all()
    )
    recent_compat = []
    for co in compat_orders:
        ts = co.placed_at or co.updated_at
        ts_naive = ts.replace(tzinfo=None) if ts.tzinfo else ts
        if ts_naive >= cutoff:
            recent_compat.append(co)

    if not recent_compat:
        return None

    distinct_students = {co.student_id for co in recent_compat}
    total_count = len(distinct_students) + 1
    shared_fee = round(solo_fee / total_count, 2)
    savings = round(max(0.0, solo_fee - shared_fee), 2)

    suggestion = PoolSuggestion(
        order_id=order.id,
        student_id=student.id,
        university_id=campus.university_id,
        campus_id=campus.id,
        restaurant_id=order.restaurant_id,
        target_pool_id=None,
        compatible_order_ids=[co.id for co in recent_compat],
        compatible_count=len(distinct_students),
        solo_delivery_fee=solo_fee,
        estimated_shared_fee=shared_fee,
        estimated_savings=savings,
        expires_at=now + timedelta(minutes=20),
        status="pending",
    )
    db.add(suggestion)
    db.add(
        Notification(
            student_id=student.id,
            title="Students from your campus are ordering from the same restaurant!",
            message=(
                f"{len(distinct_students)} student(s) at {campus.name} just ordered from {order.restaurant.name}. "
                f"Start a shared delivery to split delivery to ₹{shared_fee:.2f} and save ₹{savings:.2f}!"
            ),
            type="pool_suggestion",
        )
    )
    db.flush()
    return suggestion


def checkout_solo_order(
    db: Session,
    order: Order,
    student: Student,
    upi_id: str,
    simulate_failure: bool = False,
) -> tuple[Payment, Optional[PoolSuggestion]]:
    if order.student_id != student.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only pay for your own order.",
        )
    if order.pool_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This order is already part of a pool. Use pool checkout instead.",
        )
    if not order.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your cart is empty. Add at least one item before checking out.",
        )
    if order.status == "paid" or (order.payment and order.payment.status == "success"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This order has already been paid.",
        )

    clean_upi = upi_id.strip()
    if "@" not in clean_upi or len(clean_upi) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid simulated UPI ID (e.g. name@okaxis).",
        )

    if simulate_failure:
        tx_ref = f"SIM-SOLO-FAIL-{order.id}-{secrets.token_hex(3).upper()}"
        failed_payment = Payment(
            order_id=order.id,
            student_id=student.id,
            pool_id=None,
            amount=order.solo_total,
            upi_id=clean_upi,
            transaction_ref=tx_ref,
            status="failed",
            is_simulated=True,
            paid_at=utcnow(),
        )
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=f"Simulated UPI payment failed (Ref: {tx_ref}). No money was charged. Please retry.",
        )

    recalculate_solo_order(order)
    tx_ref = f"SIM-SOLO-{order.id}-{secrets.token_hex(3).upper()}"
    now = utcnow()

    payment = Payment(
        order_id=order.id,
        student_id=student.id,
        pool_id=None,
        amount=order.solo_total,
        upi_id=clean_upi,
        transaction_ref=tx_ref,
        status="success",
        is_simulated=True,
        paid_at=now,
    )
    order.status = "paid"
    order.placed_at = now
    db.add(payment)

    otp_code = f"{random.randint(100000, 999999)}"
    otp = PickupOTP(
        pool_id=None,
        order_id=order.id,
        student_id=student.id,
        otp_code=otp_code,
        is_verified=False,
        verification_attempts=0,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        expires_at=now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
    )
    db.add(otp)
    db.add(
        Notification(
            student_id=student.id,
            title=f"Order Confirmed — {order.restaurant.name}",
            message=f"Simulated payment of ₹{order.solo_total:.2f} succeeded. Your individual pickup OTP is {otp_code}.",
            type="payment",
        )
    )
    db.flush()

    suggestion = _create_suggestion_if_compatible(db, order, student)
    db.commit()
    db.refresh(payment)
    db.refresh(order)
    if suggestion:
        db.refresh(suggestion)
    return payment, suggestion


def _recalculate_all_pool_orders(db: Session, pool: Pool) -> None:
    """Recalculate shared delivery & savings for every active order in a pool (including paid orders linked via Workflow A)."""
    active_count = max(1, len(get_active_members(pool)))
    for order in pool.orders:
        if order.status == "cancelled":
            continue
        bill = calculate_bill_breakdown(
            food_subtotal=order.food_subtotal,
            solo_delivery_fee=pool.restaurant.delivery_fee_solo,
            platform_fee=pool.restaurant.platform_fee,
            active_participants=active_count,
            max_capacity=pool.max_capacity,
        )
        order.solo_delivery_fee = bill.solo_delivery_fee
        order.shared_delivery_fee = bill.shared_delivery_fee
        order.platform_fee = bill.platform_fee
        order.solo_total = bill.solo_total
        order.pool_total = bill.pool_total
        order.savings_amount = bill.savings_amount
    db.flush()


def accept_pool_suggestion(
    db: Session,
    suggestion: PoolSuggestion,
    student: Student,
) -> tuple[PoolSuggestion, Pool, Order]:
    if suggestion.student_id != student.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this suggestion.")
    if suggestion.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Suggestion is already '{suggestion.status}'.")

    now = utcnow()
    exp = suggestion.expires_at.replace(tzinfo=None) if suggestion.expires_at.tzinfo else suggestion.expires_at
    if exp <= now:
        suggestion.status = "expired"
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This pool suggestion has expired.")

    order = db.query(Order).filter(Order.id == suggestion.order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated order not found.")
    if order.pool_id is not None:
        suggestion.status = "accepted"
        suggestion.responded_at = now
        db.commit()
        existing_pool = db.query(Pool).filter(Pool.id == order.pool_id).first()
        return suggestion, existing_pool, order

    campus = db.query(Campus).filter(Campus.id == suggestion.campus_id).first()
    if not campus or campus.id != student.campus_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-university/campus pooling is not permitted.",
        )

    pool: Optional[Pool] = None
    created_new_pool = False

    if suggestion.target_pool_id:
        pool = db.query(Pool).filter(Pool.id == suggestion.target_pool_id).first()
        if pool and (pool.status != "open" or pool.campus_id != campus.id or len(get_active_members(pool)) >= pool.max_capacity):
            pool = None

    if not pool:
        # Create a shared delivery pool automatically for this campus & restaurant
        pool = Pool(
            code=generate_pool_code(db),
            title=f"{order.restaurant.name} — Auto-Matched Campus Pool",
            creator_id=student.id,
            campus_id=campus.id,
            hostel_id=student.hostel_id,
            restaurant_id=order.restaurant_id,
            pickup_point=campus.pickup_point_name,
            min_participants=2,
            max_capacity=5,
            status="open",
            closes_at=now + timedelta(minutes=20),
        )
        db.add(pool)
        db.flush()
        created_new_pool = True

    # Link the student's EXISTING order — NEVER create a duplicate order!
    order.pool_id = pool.id
    if order.payment:
        order.payment.pool_id = pool.id
    if order.pickup_otp:
        order.pickup_otp.pool_id = pool.id

    existing_member = (
        db.query(PoolMember)
        .filter(PoolMember.pool_id == pool.id, PoolMember.student_id == student.id)
        .first()
    )
    member_status = "paid" if order.status == "paid" else "joined"
    if existing_member:
        existing_member.status = member_status
        existing_member.left_at = None
    else:
        db.add(PoolMember(pool_id=pool.id, student_id=student.id, status=member_status))

    suggestion.status = "accepted"
    suggestion.target_pool_id = pool.id
    suggestion.responded_at = now
    db.flush()
    db.refresh(pool)

    _recalculate_all_pool_orders(db, pool)
    active_members = get_active_members(pool)
    shared_fee = round(pool.restaurant.delivery_fee_solo / max(1, len(active_members)), 2)

    # Notify existing members that another student linked their order
    for m in active_members:
        if m.student_id != student.id:
            db.add(
                Notification(
                    student_id=m.student_id,
                    title=f"Pool {pool.code} updated!",
                    message=f"{student.full_name} linked their order to {pool.title}. Shared delivery is now ₹{shared_fee:.2f}!",
                    type="pool",
                )
            )

    # If created from recent compatible solo orders, invite those OTHER students (never force them!)
    if created_new_pool and suggestion.compatible_order_ids:
        for compat_order_id in suggestion.compatible_order_ids:
            co = (
                db.query(Order)
                .filter(
                    Order.id == compat_order_id,
                    Order.pool_id.is_(None),
                    Order.campus_id == campus.id,
                    Order.restaurant_id == order.restaurant_id,
                    Order.status == "paid",
                )
                .first()
            )
            if not co:
                continue
            already_sugg = db.query(PoolSuggestion).filter(PoolSuggestion.order_id == co.id).first()
            if already_sugg and already_sugg.status == "declined":
                continue
            est_shared = round(pool.restaurant.delivery_fee_solo / 2, 2)
            est_save = round(pool.restaurant.delivery_fee_solo - est_shared, 2)
            if already_sugg:
                already_sugg.target_pool_id = pool.id
                already_sugg.status = "pending"
                already_sugg.estimated_shared_fee = est_shared
                already_sugg.estimated_savings = est_save
                already_sugg.expires_at = now + timedelta(minutes=20)
            else:
                db.add(
                    PoolSuggestion(
                        order_id=co.id,
                        student_id=co.student_id,
                        university_id=campus.university_id,
                        campus_id=campus.id,
                        restaurant_id=order.restaurant_id,
                        target_pool_id=pool.id,
                        compatible_order_ids=[order.id],
                        compatible_count=1,
                        solo_delivery_fee=pool.restaurant.delivery_fee_solo,
                        estimated_shared_fee=est_shared,
                        estimated_savings=est_save,
                        expires_at=now + timedelta(minutes=20),
                        status="pending",
                    )
                )
            db.add(
                Notification(
                    student_id=co.student_id,
                    title="Students from your campus are ordering from the same restaurant!",
                    message=(
                        f"A shared delivery pool ({pool.code}) is now open for {order.restaurant.name}. "
                        f"Join to split delivery to ₹{est_shared:.2f} and save ₹{est_save:.2f}!"
                    ),
                    type="pool_suggestion",
                )
            )

    db.add(
        Notification(
            student_id=student.id,
            title=f"Order linked to Pool {pool.code}",
            message=f"Your existing order #{order.id} is now part of {pool.title}. Shared delivery is ₹{shared_fee:.2f}!",
            type="pool",
        )
    )
    db.commit()
    db.refresh(suggestion)
    db.refresh(pool)
    db.refresh(order)
    return suggestion, pool, order


def decline_pool_suggestion(
    db: Session,
    suggestion: PoolSuggestion,
    student: Student,
) -> tuple[PoolSuggestion, Order]:
    if suggestion.student_id != student.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this suggestion.")
    if suggestion.status == "declined":
        order = db.query(Order).filter(Order.id == suggestion.order_id).first()
        return suggestion, order
    suggestion.status = "declined"
    suggestion.responded_at = utcnow()
    db.commit()
    db.refresh(suggestion)
    order = db.query(Order).filter(Order.id == suggestion.order_id).first()
    return suggestion, order
