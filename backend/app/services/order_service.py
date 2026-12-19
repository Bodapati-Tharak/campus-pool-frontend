from datetime import timedelta
import random
import secrets
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import utcnow
from app.models.entities import (
    MenuItem,
    Notification,
    Order,
    OrderItem,
    Payment,
    PickupOTP,
    Pool,
    PoolMember,
    Student,
)
from app.schemas.all_schemas import (
    BillBreakdown,
    OTPOut,
    OTPVerifyResponse,
    OrderItemOut,
    OrderOut,
    PaymentCreate,
    PaymentOut,
    PaymentSummaryOut,
    SavingsDashboardOut,
)
from app.services.pool_service import (
    ACTIVE_MEMBER_STATUSES,
    advance_delivery_stage,
    calculate_bill_breakdown,
    get_active_members,
    recalculate_pool_unpaid_orders,
)


def serialize_otp(otp: Optional[PickupOTP]) -> Optional[OTPOut]:
    if not otp:
        return None
    return OTPOut.model_validate(otp)


def serialize_order(order: Order, db: Optional[Session] = None) -> OrderOut:
    pool = order.pool
    restaurant = order.restaurant
    if pool is not None:
        active_count = max(1, len(get_active_members(pool)))
        max_cap = pool.max_capacity
        pickup_point = pool.pickup_point
        campus = pool.campus
    else:
        active_count = 1
        max_cap = 5
        campus = order.campus
        pickup_point = campus.pickup_point_name if campus else "Campus Main Gate"

    bill = calculate_bill_breakdown(
        food_subtotal=order.food_subtotal,
        solo_delivery_fee=restaurant.delivery_fee_solo,
        platform_fee=restaurant.platform_fee,
        active_participants=active_count,
        max_capacity=max_cap,
    )
    items_out = [
        OrderItemOut(
            id=it.id,
            menu_item_id=it.menu_item_id,
            item_name_snapshot=it.item_name_snapshot,
            unit_price_snapshot=it.unit_price_snapshot,
            quantity=it.quantity,
            line_total=round(it.unit_price_snapshot * it.quantity, 2),
            special_instructions=it.special_instructions,
        )
        for it in order.items
    ]
    pending_sugg_out = None
    if db is not None and order.pool_id is None and order.status == "paid":
        from app.services.workflow_a_service import (
            get_pending_suggestion_for_order,
            serialize_suggestion,
        )
        pending_s = get_pending_suggestion_for_order(db, order.id)
        if pending_s:
            pending_sugg_out = serialize_suggestion(pending_s)

    uni = campus.university if campus else None
    return OrderOut(
        id=order.id,
        pool_id=pool.id if pool else None,
        pool_code=pool.code if pool else None,
        pool_title=pool.title if pool else None,
        pool_status=pool.status if pool else None,
        order_source=order.order_source or ("pool" if pool else "solo"),
        campus_id=campus.id if campus else order.campus_id,
        campus_name=campus.name if campus else None,
        university_name=uni.name if uni else None,
        student_id=order.student_id,
        restaurant_id=order.restaurant_id,
        restaurant_name=restaurant.name,
        restaurant_image=restaurant.image_url,
        pickup_point=pickup_point,
        status=order.status,
        items=items_out,
        bill=bill,
        payment=PaymentSummaryOut.model_validate(order.payment) if order.payment else None,
        my_otp=serialize_otp(order.pickup_otp),
        delivery_stage=pool.delivery.current_stage if pool and pool.delivery else None,
        delivery_stage_label=pool.delivery.stage_label if pool and pool.delivery else None,
        pending_suggestion=pending_sugg_out,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


def get_or_create_student_pool_order(db: Session, pool: Pool, student: Student) -> Order:
    member = (
        db.query(PoolMember)
        .filter(PoolMember.pool_id == pool.id, PoolMember.student_id == student.id)
        .first()
    )
    if not member or member.status not in ACTIVE_MEMBER_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Join this pool before adding items to your personal cart.",
        )

    order = (
        db.query(Order)
        .filter(Order.pool_id == pool.id, Order.student_id == student.id)
        .first()
    )
    if not order:
        order = Order(
            pool_id=pool.id,
            student_id=student.id,
            restaurant_id=pool.restaurant_id,
            food_subtotal=0.0,
            solo_delivery_fee=pool.restaurant.delivery_fee_solo,
            shared_delivery_fee=pool.restaurant.delivery_fee_solo,
            platform_fee=pool.restaurant.platform_fee,
            solo_total=0.0,
            pool_total=0.0,
            savings_amount=0.0,
            status="cart",
        )
        db.add(order)
        db.flush()
    return order


def _recompute_order_totals(db: Session, order: Order) -> None:
    subtotal = sum(it.unit_price_snapshot * it.quantity for it in order.items)
    order.food_subtotal = round(subtotal, 2)
    if order.status != "paid":
        if order.pool is not None:
            order.status = "placed" if len(order.items) > 0 else "cart"
        else:
            order.status = "cart"
    db.flush()
    if order.pool is not None:
        recalculate_pool_unpaid_orders(db, order.pool)
    else:
        from app.services.workflow_a_service import recalculate_solo_order
        recalculate_solo_order(order)


def add_item_to_cart(
    db: Session,
    pool: Pool,
    student: Student,
    menu_item_id: int,
    quantity: int,
    special_instructions: Optional[str] = None,
) -> Order:
    if pool.status not in ("open", "locked"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot modify cart because pool is '{pool.status}'.",
        )

    order = get_or_create_student_pool_order(db, pool, student)
    if order.status == "paid":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order is already paid and locked.",
        )

    menu_item = (
        db.query(MenuItem)
        .filter(
            MenuItem.id == menu_item_id,
            MenuItem.restaurant_id == pool.restaurant_id,
            MenuItem.is_available == True,
        )
        .first()
    )
    if not menu_item:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Menu item not found or does not belong to this pool's restaurant.",
        )

    existing_item = next((it for it in order.items if it.menu_item_id == menu_item_id), None)
    if existing_item:
        existing_item.quantity += quantity
        if special_instructions is not None:
            existing_item.special_instructions = special_instructions
    else:
        db.add(
            OrderItem(
                order_id=order.id,
                menu_item_id=menu_item.id,
                item_name_snapshot=menu_item.name,
                unit_price_snapshot=menu_item.price,
                quantity=quantity,
                special_instructions=special_instructions,
            )
        )

    db.flush()
    db.refresh(order)
    _recompute_order_totals(db, order)
    db.commit()
    db.refresh(order)
    return order


def update_cart_item(
    db: Session,
    order: Order,
    order_item_id: int,
    quantity: int,
    special_instructions: Optional[str] = None,
) -> Order:
    if order.status == "paid":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paid orders cannot be modified.",
        )
    if order.pool is not None and order.pool.status not in ("open", "locked"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pool is closed for cart updates.",
        )

    item = next((it for it in order.items if it.id == order_item_id), None)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")

    if quantity <= 0:
        db.delete(item)
    else:
        item.quantity = quantity
        if special_instructions is not None:
            item.special_instructions = special_instructions

    db.flush()
    db.refresh(order)
    _recompute_order_totals(db, order)
    db.commit()
    db.refresh(order)
    return order


def cancel_order(db: Session, order: Order, actor: Student) -> Order:
    if order.student_id != actor.id and actor.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot cancel another student's order.",
        )

    if order.status == "paid":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paid orders cannot be cancelled.",
        )

    if order.status == "cancelled":
        return order

    order.status = "cancelled"
    order.food_subtotal = 0.0
    order.pool_total = 0.0
    order.solo_total = 0.0
    order.savings_amount = 0.0

    if order.pool_id is not None:
        member = (
            db.query(PoolMember)
            .filter(PoolMember.pool_id == order.pool_id, PoolMember.student_id == order.student_id)
            .first()
        )
        if member and member.status in ACTIVE_MEMBER_STATUSES:
            member.status = "cancelled"
            member.left_at = utcnow()

        db.flush()
        pool = order.pool
        db.refresh(pool)
        remaining_active = get_active_members(pool)
        if len(remaining_active) == 0 and pool.status == "open":
            pool.status = "cancelled"
            pool.closed_at = utcnow()
        else:
            recalculate_pool_unpaid_orders(db, pool)

    db.commit()
    db.refresh(order)
    return order


def _generate_unique_otp() -> str:
    return f"{secrets.randbelow(900000) + 100000}"


def process_simulated_payment(
    db: Session,
    student: Student,
    payload: PaymentCreate,
) -> PaymentOut:
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if order.student_id != student.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to pay for another student's order.",
        )

    if order.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cancelled order cannot be paid.")

    if order.status == "paid" or (order.payment and order.payment.status == "success"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate payment prevented: this order has already been paid.",
        )

    if order.food_subtotal <= 0 or len(order.items) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Add at least one item to your cart before paying.",
        )

    if "@" not in payload.upi_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid simulated UPI ID (e.g., name@okaxis).",
        )

    if order.pool is None:
        from app.services.workflow_a_service import checkout_solo_order
        payment, _ = checkout_solo_order(
            db=db,
            order=order,
            student=student,
            upi_id=payload.upi_id,
            simulate_failure=payload.simulate_failure,
        )
        otp_obj = db.query(PickupOTP).filter(PickupOTP.order_id == order.id).first()
        return PaymentOut(
            id=payment.id,
            order_id=payment.order_id,
            student_id=payment.student_id,
            pool_id=payment.pool_id,
            amount=payment.amount,
            upi_id=payment.upi_id,
            transaction_ref=payment.transaction_ref,
            status=payment.status,
            is_simulated=payment.is_simulated,
            paid_at=payment.paid_at,
            otp_generated=otp_obj.otp_code if otp_obj else None,
        )

    recalculate_pool_unpaid_orders(db, order.pool)
    db.refresh(order)

    if payload.simulate_failure:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Simulated UPI payment declined by bank sandbox. No money was deducted.",
        )

    txn_ref = f"TXN-CP-{order.pool_id}-{order.id}-{secrets.token_hex(3).upper()}"
    payment = Payment(
        order_id=order.id,
        student_id=student.id,
        pool_id=order.pool_id,
        amount=order.pool_total,
        upi_id=payload.upi_id.strip(),
        transaction_ref=txn_ref,
        status="success",
        is_simulated=True,
    )
    db.add(payment)

    order.status = "paid"
    member = (
        db.query(PoolMember)
        .filter(PoolMember.pool_id == order.pool_id, PoolMember.student_id == student.id)
        .first()
    )
    if member:
        member.status = "paid"

    otp_code = _generate_unique_otp()
    otp = PickupOTP(
        pool_id=order.pool_id,
        order_id=order.id,
        student_id=student.id,
        otp_code=otp_code,
        is_verified=False,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        expires_at=utcnow() + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
    )
    db.add(otp)

    db.add(
        Notification(
            student_id=student.id,
            title=f"Payment Confirmed (₹{order.pool_total:.2f})",
            message=f"Simulated UPI ref {txn_ref} succeeded. Your personal pickup OTP is {otp_code}.",
            type="payment",
        )
    )

    db.commit()
    db.refresh(payment)

    return PaymentOut(
        id=payment.id,
        order_id=payment.order_id,
        student_id=payment.student_id,
        pool_id=payment.pool_id,
        amount=payment.amount,
        upi_id=payment.upi_id,
        transaction_ref=payment.transaction_ref,
        status=payment.status,
        is_simulated=payment.is_simulated,
        paid_at=payment.paid_at,
        otp_generated=otp_code,
    )


def verify_pickup_otp(
    db: Session,
    student: Student,
    order_id: int,
    otp_code: str,
) -> OTPVerifyResponse:
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if order.student_id != student.id and student.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot verify or access another student's pickup OTP.",
        )

    otp = db.query(PickupOTP).filter(PickupOTP.order_id == order.id).first()
    if not otp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No pickup OTP exists for this order. Complete payment first.",
        )

    if otp.is_verified or otp.collected_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate collection prevented: this order has already been collected.",
        )

    now = utcnow()
    if otp.expires_at is not None:
        exp = otp.expires_at.replace(tzinfo=None) if otp.expires_at.tzinfo else otp.expires_at
        if now > exp:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Pickup OTP has expired. Contact campus coordinator for re-verification.",
            )

    if otp.verification_attempts >= otp.max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Maximum OTP attempts ({otp.max_attempts}) exceeded. Contact campus coordinator.",
        )

    otp.verification_attempts += 1
    if otp_code.strip() != otp.otp_code:
        db.commit()
        remaining = max(0, otp.max_attempts - otp.verification_attempts)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Incorrect 6-digit OTP ({remaining} attempt(s) remaining).",
        )

    otp.is_verified = True
    otp.verified_at = now
    otp.collected_at = now

    db.add(
        Notification(
            student_id=order.student_id,
            title=f"Order Collected • Pool {order.pool.code}",
            message=f"Pickup OTP verified at {order.pool.pickup_point}. Enjoy your meal!",
            type="otp",
        )
    )
    db.flush()

    # Check if all paid orders in this pool are collected; if delivery exists and stage >= 6, mark stage 7
    pool = order.pool
    if pool.delivery and pool.delivery.current_stage >= 6 and pool.delivery.current_stage < 7:
        paid_orders = [o for o in pool.orders if o.status == "paid"]
        if paid_orders and all(o.pickup_otp and o.pickup_otp.is_verified for o in paid_orders):
            advance_delivery_stage(db, pool, target_stage=7, custom_note="All students verified personal OTPs and collected meals.")
        else:
            db.commit()
    else:
        db.commit()

    db.refresh(otp)
    return OTPVerifyResponse(
        verified=True,
        collected=True,
        message="OTP verified! Order collection confirmed.",
        otp=OTPOut.model_validate(otp),
    )


def compute_savings_dashboard(db: Session, student: Optional[Student]) -> SavingsDashboardOut:
    orders = (
        db.query(Order)
        .filter(Order.student_id == student.id, Order.status != "cancelled")
        .order_by(Order.created_at.desc())
        .all()
        if student
        else []
    )

    paid_orders = [o for o in orders if o.status == "paid"]
    collected_orders = [
        o for o in paid_orders if o.pickup_otp and o.pickup_otp.is_verified
    ]

    total_food_spent = round(sum(o.food_subtotal for o in paid_orders), 2)
    total_solo = round(sum(o.solo_total for o in paid_orders), 2)
    total_pool = round(sum(o.pool_total for o in paid_orders), 2)
    total_saved = round(sum(o.savings_amount for o in paid_orders), 2)
    avg_saved = round(total_saved / len(paid_orders), 2) if paid_orders else 0.0

    # Group by month label
    monthly_map: dict[str, dict] = {}
    for o in paid_orders:
        key = o.created_at.strftime("%b %Y")
        if key not in monthly_map:
            monthly_map[key] = {"month": key, "orders": 0, "saved": 0.0, "spent": 0.0}
        monthly_map[key]["orders"] += 1
        monthly_map[key]["saved"] = round(monthly_map[key]["saved"] + o.savings_amount, 2)
        monthly_map[key]["spent"] = round(monthly_map[key]["spent"] + o.pool_total, 2)

    demo_example = calculate_bill_breakdown(
        food_subtotal=99.0,
        solo_delivery_fee=40.0,
        platform_fee=5.0,
        active_participants=5,
        max_capacity=5,
    )

    return SavingsDashboardOut(
        total_orders=len(orders),
        paid_orders=len(paid_orders),
        collected_orders=len(collected_orders),
        total_food_spent=total_food_spent,
        total_solo_would_have_paid=total_solo,
        total_pool_paid=total_pool,
        total_saved=total_saved,
        average_savings_per_order=avg_saved,
        demo_example=demo_example,
        monthly_savings=list(monthly_map.values()),
        recent_savings_orders=[serialize_order(o, db) for o in paid_orders[:10]],
    )
