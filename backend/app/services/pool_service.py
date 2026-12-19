from datetime import timedelta
import random
import string
from threading import Lock
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import utcnow
from app.models.entities import (
    Campus,
    Delivery,
    Hostel,
    Notification,
    Order,
    Pool,
    PoolMember,
    Restaurant,
    Student,
)
from app.schemas.all_schemas import (
    BillBreakdown,
    DeliveryOut,
    DeliveryStageEvent,
    PoolCreate,
    PoolDetailOut,
    PoolMemberOut,
    PoolOut,
)
from app.services.seed_service import DELIVERY_STAGES


ACTIVE_MEMBER_STATUSES = ("joined", "paid")
_pool_join_locks_guard = Lock()
_pool_join_locks: dict[int, Lock] = {}


def _get_pool_lock(pool_id: int) -> Lock:
    with _pool_join_locks_guard:
        lock = _pool_join_locks.get(pool_id)
        if lock is None:
            lock = Lock()
            _pool_join_locks[pool_id] = lock
        return lock


def sync_expired_open_pools(db: Session) -> bool:
    """Transition any open pool whose closes_at timestamp has passed to 'locked'."""
    now = utcnow()
    open_pools = db.query(Pool).filter(Pool.status == "open").all()
    changed = False
    for p in open_pools:
        closes = p.closes_at.replace(tzinfo=None) if p.closes_at.tzinfo else p.closes_at
        if closes <= now:
            p.status = "locked"
            p.closed_at = p.closed_at or now
            changed = True
    if changed:
        db.commit()
    return changed


def generate_pool_code(db: Session) -> str:
    for _ in range(20):
        digits = "".join(random.choices(string.digits, k=4))
        code = f"CP-{digits}"
        if not db.query(Pool).filter(Pool.code == code).first():
            return code
    return f"CP-{random.randint(10000, 99999)}"


def get_active_members(pool: Pool) -> list[PoolMember]:
    return [m for m in pool.members if m.status in ACTIVE_MEMBER_STATUSES]


def calculate_bill_breakdown(
    food_subtotal: float,
    solo_delivery_fee: float,
    platform_fee: float,
    active_participants: int,
    max_capacity: int,
) -> BillBreakdown:
    active_count = max(1, active_participants)
    cap = max(active_count, max_capacity)
    shared_delivery = round(solo_delivery_fee / active_count, 2)
    projected_full_delivery = round(solo_delivery_fee / cap, 2)

    if food_subtotal <= 0:
        solo_total = 0.0
        pool_total = 0.0
        savings_amount = 0.0
        projected_full_total = 0.0
        projected_full_savings = round(solo_delivery_fee - projected_full_delivery, 2)
    else:
        solo_total = round(food_subtotal + solo_delivery_fee + platform_fee, 2)
        pool_total = round(food_subtotal + shared_delivery + platform_fee, 2)
        savings_amount = round(max(0.0, solo_total - pool_total), 2)
        projected_full_total = round(food_subtotal + projected_full_delivery + platform_fee, 2)
        projected_full_savings = round(max(0.0, solo_total - projected_full_total), 2)

    assumptions = [
        f"Solo delivery fee: ₹{solo_delivery_fee:.0f} per individual order",
        f"Shared delivery split equally among {active_count} active pool member(s): ₹{shared_delivery:.2f} each",
        f"Platform coordination fee: ₹{platform_fee:.0f} per student order",
        f"At full pool capacity ({cap} students), delivery drops to ₹{projected_full_delivery:.2f} each",
    ]

    return BillBreakdown(
        food_subtotal=round(food_subtotal, 2),
        solo_delivery_fee=round(solo_delivery_fee, 2),
        shared_delivery_fee=shared_delivery,
        platform_fee=round(platform_fee, 2),
        solo_total=solo_total,
        pool_total=pool_total,
        savings_amount=savings_amount,
        active_participants=active_count,
        max_capacity=cap,
        projected_full_delivery_fee=projected_full_delivery,
        projected_full_total=projected_full_total,
        projected_full_savings=projected_full_savings,
        assumptions=assumptions,
    )


def recalculate_pool_unpaid_orders(db: Session, pool: Pool) -> None:
    """Recompute shared delivery and savings for unpaid active orders in a pool."""
    active_members = get_active_members(pool)
    active_count = max(1, len(active_members))
    solo_fee = pool.restaurant.delivery_fee_solo
    platform_fee = pool.restaurant.platform_fee

    for order in pool.orders:
        if order.status in ("cart", "placed"):
            bill = calculate_bill_breakdown(
                food_subtotal=order.food_subtotal,
                solo_delivery_fee=solo_fee,
                platform_fee=platform_fee,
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


def serialize_delivery(delivery: Optional[Delivery]) -> Optional[DeliveryOut]:
    if not delivery:
        return None
    events = [DeliveryStageEvent(**ev) for ev in (delivery.stage_history or [])]
    return DeliveryOut(
        id=delivery.id,
        pool_id=delivery.pool_id,
        current_stage=delivery.current_stage,
        stage_code=delivery.stage_code,
        stage_label=delivery.stage_label,
        rider_name=delivery.rider_name,
        rider_phone=delivery.rider_phone,
        pickup_point=delivery.pickup_point,
        eta_minutes=delivery.eta_minutes,
        stage_history=events,
        updated_at=delivery.updated_at,
    )


def serialize_pool(
    pool: Pool,
    current_student_id: Optional[int] = None,
) -> PoolOut:
    active_members = get_active_members(pool)
    p_count = len(active_members)
    effective_count = max(1, p_count)
    solo_fee = pool.restaurant.delivery_fee_solo
    current_shared = round(solo_fee / effective_count, 2)
    projected_full = round(solo_fee / max(1, pool.max_capacity), 2)
    est_savings = round(max(0.0, solo_fee - projected_full), 2)

    now = utcnow()
    closes = pool.closes_at.replace(tzinfo=None) if pool.closes_at.tzinfo else pool.closes_at
    seconds_remaining = max(0, int((closes - now).total_seconds())) if pool.status == "open" else 0

    my_member = None
    if current_student_id is not None:
        my_member = next(
            (m for m in pool.members if m.student_id == current_student_id and m.status in ACTIVE_MEMBER_STATUSES),
            None,
        )

    uni = pool.campus.university if pool.campus else None
    return PoolOut(
        id=pool.id,
        code=pool.code,
        title=pool.title,
        creator_id=pool.creator_id,
        creator_name=pool.creator.full_name if pool.creator else "Student",
        university_id=uni.id if uni else None,
        university_name=uni.name if uni else None,
        campus_id=pool.campus_id,
        campus_name=pool.campus.name if pool.campus else "",
        hostel_id=pool.hostel_id,
        hostel_name=pool.hostel.name if pool.hostel else None,
        restaurant_id=pool.restaurant_id,
        restaurant_name=pool.restaurant.name,
        restaurant_image=pool.restaurant.image_url,
        restaurant_cuisine=pool.restaurant.cuisine_type,
        pickup_point=pool.pickup_point,
        min_participants=pool.min_participants,
        max_capacity=pool.max_capacity,
        participant_count=p_count,
        spots_left=max(0, pool.max_capacity - p_count),
        solo_delivery_fee=solo_fee,
        current_shared_delivery_fee=current_shared,
        projected_full_shared_fee=projected_full,
        estimated_savings=est_savings,
        status=pool.status,
        closes_at=pool.closes_at,
        seconds_remaining=seconds_remaining,
        created_at=pool.created_at,
        is_member=my_member is not None,
        my_member_status=my_member.status if my_member else None,
        delivery_stage=pool.delivery.current_stage if pool.delivery else None,
        delivery_stage_label=pool.delivery.stage_label if pool.delivery else None,
    )


def serialize_pool_detail(
    pool: Pool,
    current_student_id: Optional[int] = None,
    prediction=None,
) -> PoolDetailOut:
    base = serialize_pool(pool, current_student_id)
    orders_by_student = {o.student_id: o for o in pool.orders if o.status != "cancelled"}
    members_out: list[PoolMemberOut] = []
    for m in pool.members:
        if m.status not in ACTIVE_MEMBER_STATUSES:
            continue
        order = orders_by_student.get(m.student_id)
        members_out.append(
            PoolMemberOut(
                id=m.id,
                student_id=m.student_id,
                student_name=m.student.full_name,
                hostel_name=m.student.hostel.name if m.student and m.student.hostel else None,
                status=m.status,
                has_items=bool(order and len(order.items) > 0),
                has_paid=bool(order and order.status == "paid"),
                joined_at=m.joined_at,
            )
        )

    active_orders = [o for o in pool.orders if o.status != "cancelled"]
    combined_items_count = sum(sum(it.quantity for it in o.items) for o in active_orders)
    combined_food_subtotal = round(sum(o.food_subtotal for o in active_orders), 2)
    combined_platform_fee = round(sum(o.platform_fee for o in active_orders if o.items), 2)
    combined_delivery_fee = round(pool.restaurant.delivery_fee_solo if combined_items_count > 0 else 0.0, 2)
    combined_pool_total = round(combined_food_subtotal + combined_delivery_fee + combined_platform_fee, 2)

    return PoolDetailOut(
        **base.model_dump(),
        members=members_out,
        pickup_instructions=pool.campus.pickup_instructions if pool.campus else "",
        pickup_lat=pool.campus.pickup_point_lat if pool.campus else 0.0,
        pickup_lng=pool.campus.pickup_point_lng if pool.campus else 0.0,
        delivery=serialize_delivery(pool.delivery),
        formation_prediction=prediction,
        combined_items_count=combined_items_count,
        combined_food_subtotal=combined_food_subtotal,
        combined_delivery_fee=combined_delivery_fee,
        combined_platform_fee=combined_platform_fee,
        combined_pool_total=combined_pool_total,
    )


def create_pool(db: Session, student: Student, payload: PoolCreate) -> Pool:
    if payload.min_participants > payload.max_capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Minimum participants cannot exceed maximum pool capacity.",
        )

    restaurant = db.query(Restaurant).filter(Restaurant.id == payload.restaurant_id, Restaurant.is_active == True).first()
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found.")

    campus = db.query(Campus).filter(Campus.id == student.campus_id).first()
    if not campus:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student campus not found.")

    hostel_id = payload.hostel_id if payload.hostel_id is not None else student.hostel_id
    hostel_name = None
    if hostel_id is not None:
        hostel = db.query(Hostel).filter(Hostel.id == hostel_id, Hostel.campus_id == campus.id).first()
        if not hostel:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected hostel does not belong to your campus.")
        hostel_name = hostel.name

    title = (payload.title or "").strip() or (
        f"{restaurant.name} Pool • {hostel_name or campus.short_code}"
    )
    pickup_point = (payload.pickup_point or "").strip() or campus.pickup_point_name

    pool = Pool(
        code=generate_pool_code(db),
        title=title,
        creator_id=student.id,
        campus_id=campus.id,
        hostel_id=hostel_id,
        restaurant_id=restaurant.id,
        pickup_point=pickup_point,
        min_participants=payload.min_participants,
        max_capacity=payload.max_capacity,
        status="open",
        closes_at=utcnow() + timedelta(minutes=payload.window_minutes),
    )
    db.add(pool)
    db.flush()

    member = PoolMember(pool_id=pool.id, student_id=student.id, status="joined")
    order = Order(
        pool_id=pool.id,
        campus_id=campus.id,
        student_id=student.id,
        restaurant_id=restaurant.id,
        order_source="pool",
        food_subtotal=0.0,
        solo_delivery_fee=restaurant.delivery_fee_solo,
        shared_delivery_fee=restaurant.delivery_fee_solo,
        platform_fee=restaurant.platform_fee,
        solo_total=0.0,
        pool_total=0.0,
        savings_amount=0.0,
        status="cart",
    )
    db.add_all([member, order])
    db.add(
        Notification(
            student_id=student.id,
            title=f"Pool {pool.code} created",
            message=f"Share code {pool.code} with hostelmates ordering from {restaurant.name}.",
            type="pool",
        )
    )
    db.commit()
    db.refresh(pool)
    return pool


def join_pool(db: Session, pool: Pool, student: Student) -> Pool:
    pool_lock = _get_pool_lock(pool.id)
    with pool_lock:
        # Acquire row lock on PostgreSQL (SQLite uses the per-pool lock + DB serialization)
        if db.bind and db.bind.dialect.name != "sqlite":
            pool = db.query(Pool).filter(Pool.id == pool.id).with_for_update().first() or pool
        else:
            db.refresh(pool)

        if pool.campus_id != student.campus_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-university/campus joining is blocked. Switch to this pool's university and campus first.",
            )

        if pool.status != "open":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"This pool is currently '{pool.status}' and cannot accept new members.",
            )

        now = utcnow()
        closes = pool.closes_at.replace(tzinfo=None) if pool.closes_at.tzinfo else pool.closes_at
        if closes <= now:
            pool.status = "locked"
            pool.closed_at = now
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This pool's joining window has closed.",
            )

        existing = (
            db.query(PoolMember)
            .filter(PoolMember.pool_id == pool.id, PoolMember.student_id == student.id)
            .first()
        )
        if existing and existing.status in ACTIVE_MEMBER_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You have already joined this pool.",
            )

        active_count = (
            db.query(PoolMember)
            .filter(PoolMember.pool_id == pool.id, PoolMember.status.in_(ACTIVE_MEMBER_STATUSES))
            .count()
        )
        if active_count >= pool.max_capacity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Pool has reached maximum participant capacity.",
            )

        if existing:
            existing.status = "joined"
            existing.left_at = None
            existing.joined_at = utcnow()
        else:
            db.add(PoolMember(pool_id=pool.id, student_id=student.id, status="joined"))

        existing_order = (
            db.query(Order)
            .filter(Order.pool_id == pool.id, Order.student_id == student.id)
            .first()
        )
        if not existing_order:
            db.add(
                Order(
                    pool_id=pool.id,
                    campus_id=pool.campus_id,
                    student_id=student.id,
                    restaurant_id=pool.restaurant_id,
                    order_source="pool",
                    food_subtotal=0.0,
                    solo_delivery_fee=pool.restaurant.delivery_fee_solo,
                    shared_delivery_fee=pool.restaurant.delivery_fee_solo,
                    platform_fee=pool.restaurant.platform_fee,
                    solo_total=0.0,
                    pool_total=0.0,
                    savings_amount=0.0,
                    status="cart",
                )
            )
        elif existing_order.status == "cancelled":
            existing_order.status = "cart"

        db.flush()
        db.refresh(pool)
        recalculate_pool_unpaid_orders(db, pool)
        new_active_count = len(get_active_members(pool))
        new_shared_fee = round(pool.restaurant.delivery_fee_solo / max(1, new_active_count), 2)
        db.add(
            Notification(
                student_id=student.id,
                title=f"Joined Pool {pool.code}",
                message=f"You joined {pool.title}. Shared delivery is now ₹{new_shared_fee:.2f}. Add items to your personal cart before the timer closes.",
                type="pool",
            )
        )
        for member in get_active_members(pool):
            if member.student_id != student.id:
                db.add(
                    Notification(
                        student_id=member.student_id,
                        title=f"New participant joined {pool.code}",
                        message=f"{student.full_name} joined {pool.title} ({new_active_count}/{pool.max_capacity}). Shared delivery dropped to ₹{new_shared_fee:.2f}!",
                        type="pool",
                    )
                )
                if new_active_count == pool.min_participants:
                    db.add(
                        Notification(
                            student_id=member.student_id,
                            title=f"Pool {pool.code} reached minimum size!",
                            message=f"{pool.title} now has {new_active_count} students and is ready for dispatch.",
                            type="pool",
                        )
                    )
        if new_active_count == pool.min_participants:
            db.add(
                Notification(
                    student_id=student.id,
                    title=f"Pool {pool.code} reached minimum size!",
                    message=f"{pool.title} now has {new_active_count} students and is ready for dispatch.",
                    type="pool",
                )
            )
        db.commit()
        db.refresh(pool)
        return pool


def leave_pool(db: Session, pool: Pool, student: Student) -> dict:
    member = (
        db.query(PoolMember)
        .filter(PoolMember.pool_id == pool.id, PoolMember.student_id == student.id)
        .first()
    )
    if not member or member.status not in ACTIVE_MEMBER_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You are not an active member of this pool.",
        )

    order = (
        db.query(Order)
        .filter(Order.pool_id == pool.id, Order.student_id == student.id)
        .first()
    )
    if order and order.status == "paid":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paid orders cannot be cancelled via leaving; other pool members remain unaffected.",
        )

    member.status = "left"
    member.left_at = utcnow()
    if order and order.status != "paid":
        order.status = "cancelled"

    db.flush()
    db.refresh(pool)

    # IMPORTANT: Never cancel other students' orders when one student leaves!
    remaining_active = get_active_members(pool)
    if len(remaining_active) == 0 and pool.status == "open":
        pool.status = "cancelled"
        pool.closed_at = utcnow()
    else:
        recalculate_pool_unpaid_orders(db, pool)

    db.commit()
    return {
        "message": "You have left the pool. Other students' orders remain active.",
        "pool_status": pool.status,
        "remaining_participants": len(remaining_active),
    }


def close_pool_for_joining(db: Session, pool: Pool, actor: Student) -> Pool:
    if actor.role != "admin" and pool.creator_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the pool creator or an administrator can close this pool.",
        )

    if pool.status != "open":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Pool is already '{pool.status}'.",
        )

    pool.status = "locked"
    pool.closed_at = utcnow()
    for m in get_active_members(pool):
        db.add(
            Notification(
                student_id=m.student_id,
                title=f"Pool {pool.code} closed for joining",
                message="New members can no longer join this pool. Complete your cart and simulated UPI checkout.",
                type="pool",
            )
        )
    db.commit()
    db.refresh(pool)
    return pool


def close_and_dispatch_pool(db: Session, pool: Pool, actor: Student) -> Pool:
    if actor.role != "admin" and pool.creator_id != actor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the pool creator or an administrator can close and dispatch this pool.",
        )

    if pool.status in ("cancelled", "completed"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot dispatch a pool that is already '{pool.status}'.",
        )

    active_members = get_active_members(pool)
    if len(active_members) < pool.min_participants and actor.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Pool requires at least {pool.min_participants} active participants before dispatch (currently {len(active_members)}).",
        )

    pool.status = "ordered"
    pool.closed_at = utcnow()

    if not pool.delivery:
        stg, code, label, note, eta = DELIVERY_STAGES[0]
        delivery = Delivery(
            pool_id=pool.id,
            current_stage=stg,
            stage_code=code,
            stage_label=label,
            rider_name="Arjun Mehta",
            rider_phone="+91 98450 51209",
            pickup_point=pool.pickup_point,
            eta_minutes=eta,
            stage_history=[
                {
                    "stage": stg,
                    "stage_code": code,
                    "label": label,
                    "timestamp": utcnow().isoformat(),
                    "note": note,
                }
            ],
        )
        db.add(delivery)

    for m in active_members:
        db.add(
            Notification(
                student_id=m.student_id,
                title=f"Pool {pool.code} confirmed!",
                message=f"Your group order with {pool.restaurant.name} has been confirmed for delivery to {pool.pickup_point}.",
                type="delivery",
            )
        )

    db.commit()
    db.refresh(pool)
    return pool


def advance_delivery_stage(
    db: Session,
    pool: Pool,
    target_stage: Optional[int] = None,
    custom_note: Optional[str] = None,
) -> Delivery:
    if not pool.delivery:
        stg, code, label, note, eta = DELIVERY_STAGES[0]
        delivery = Delivery(
            pool_id=pool.id,
            current_stage=stg,
            stage_code=code,
            stage_label=label,
            rider_name="Arjun Mehta",
            rider_phone="+91 98450 51209",
            pickup_point=pool.pickup_point,
            eta_minutes=eta,
            stage_history=[
                {
                    "stage": stg,
                    "stage_code": code,
                    "label": label,
                    "timestamp": utcnow().isoformat(),
                    "note": note,
                }
            ],
        )
        db.add(delivery)
        pool.status = "ordered"
        pool.closed_at = pool.closed_at or utcnow()
        db.flush()
    else:
        delivery = pool.delivery

    next_stage = target_stage if target_stage is not None else min(7, delivery.current_stage + 1)
    if next_stage < 1 or next_stage > 7:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Stage must be between 1 and 7.")

    history = list(delivery.stage_history or [])
    existing_stages = {ev["stage"] for ev in history}

    for stg, code, label, default_note, eta in DELIVERY_STAGES:
        if stg <= next_stage and stg not in existing_stages:
            history.append(
                {
                    "stage": stg,
                    "stage_code": code,
                    "label": label,
                    "timestamp": utcnow().isoformat(),
                    "note": custom_note if (stg == next_stage and custom_note) else default_note,
                }
            )

    _, code, label, _, eta = DELIVERY_STAGES[next_stage - 1]
    delivery.current_stage = next_stage
    delivery.stage_code = code
    delivery.stage_label = label
    delivery.eta_minutes = eta
    delivery.stage_history = history
    delivery.updated_at = utcnow()

    if next_stage == 7:
        pool.status = "completed"

    for m in get_active_members(pool):
        db.add(
            Notification(
                student_id=m.student_id,
                title=f"Delivery Update ({pool.code}): {label}",
                message=custom_note or DELIVERY_STAGES[next_stage - 1][3],
                type="delivery",
            )
        )

    db.commit()
    db.refresh(delivery)
    return delivery
