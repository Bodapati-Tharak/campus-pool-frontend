from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.live_ws import live_manager
from app.core.rate_limit import otp_rate_limiter, payment_rate_limiter
from app.core.user_context import get_current_student, get_optional_student
from app.models.entities import Order, Payment, PickupOTP, Pool, PoolMember, Student
from app.schemas.all_schemas import (
    DeliveryAdvanceRequest,
    DeliveryOut,
    OTPOut,
    OTPVerifyRequest,
    OTPVerifyResponse,
    PaymentCreate,
    PaymentOut,
)
from app.services.order_service import process_simulated_payment, verify_pickup_otp
from app.services.pool_service import ACTIVE_MEMBER_STATUSES, advance_delivery_stage, serialize_delivery

router = APIRouter(tags=["Payments, Delivery & Pickup OTP"])


@router.post(
    "/payments",
    response_model=PaymentOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(payment_rate_limiter)],
)
def create_simulated_payment(
    payload: PaymentCreate,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    payment = process_simulated_payment(db, current_student, payload)
    live_manager.broadcast_summary(db, "payment_completed")
    return payment


@router.get("/payments/my", response_model=list[PaymentOut])
def list_my_payments(
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    if not current_student:
        return []
    payments = (
        db.query(Payment)
        .filter(Payment.student_id == current_student.id)
        .order_by(Payment.paid_at.desc())
        .all()
    )
    return [PaymentOut.model_validate(p) for p in payments]


@router.get("/deliveries/pool/{pool_id}", response_model=DeliveryOut)
def get_pool_delivery(
    pool_id: int,
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")

    if not pool.delivery:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Delivery has not been dispatched for this pool yet.",
        )
    return serialize_delivery(pool.delivery)


@router.post("/deliveries/pool/{pool_id}/advance", response_model=DeliveryOut)
def advance_pool_delivery(
    pool_id: int,
    payload: DeliveryAdvanceRequest,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")

    is_member = any(
        m.student_id == current_student.id and m.status in ACTIVE_MEMBER_STATUSES
        for m in pool.members
    )
    if current_student.role != "admin" and pool.creator_id != current_student.id and not is_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only pool participants, the creator, or an admin can simulate delivery progression.",
        )

    delivery = advance_delivery_stage(
        db,
        pool,
        target_stage=payload.target_stage,
        custom_note=payload.note,
    )
    live_manager.broadcast_summary(db, "delivery_advanced")
    return serialize_delivery(delivery)


@router.get("/pickup/otp/{order_id}", response_model=OTPOut)
def get_my_order_otp(
    order_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if order.student_id != current_student.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Privacy rule: you cannot view another student's pickup OTP.",
        )

    otp = db.query(PickupOTP).filter(PickupOTP.order_id == order.id).first()
    if not otp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="OTP is generated after simulated UPI payment is completed.",
        )
    return OTPOut.model_validate(otp)


@router.post("/pickup/verify", response_model=OTPVerifyResponse, dependencies=[Depends(otp_rate_limiter)])
def verify_my_pickup_otp(
    payload: OTPVerifyRequest,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    res = verify_pickup_otp(
        db=db,
        student=current_student,
        order_id=payload.order_id,
        otp_code=payload.otp_code,
    )
    live_manager.broadcast_summary(db, "otp_verified")
    return res
