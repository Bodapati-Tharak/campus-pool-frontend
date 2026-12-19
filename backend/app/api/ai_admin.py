from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.ai.engine import (
    answer_assistant_query,
    predict_pool_formation,
    recommend_affordable_food,
    recommend_pools_for_student,
)
from app.core.database import SessionLocal, get_db
from app.core.live_ws import compute_live_ordering_summary, live_manager
from app.core.rate_limit import admin_reset_rate_limiter
from app.core.user_context import get_optional_student
from app.models.entities import (
    Delivery,
    Order,
    Payment,
    PickupOTP,
    Pool,
    Student,
)
from app.schemas.all_schemas import (
    AIAssistantRequest,
    AIAssistantResponse,
    AdminOverviewOut,
    AffordableFoodItemOut,
    DeliveryAdvanceRequest,
    DeliveryOut,
    LiveOrderingSummaryOut,
    PoolPredictionOut,
    PoolRecommendationOut,
)
from app.services.pool_service import advance_delivery_stage, serialize_delivery, serialize_pool
from app.services.seed_service import seed_database

router = APIRouter(tags=["AI & Admin"])


# --- AI Endpoints ---
@router.get("/ai/recommendations/pools", response_model=list[PoolRecommendationOut])
def get_pool_recommendations(
    restaurant_id: Optional[int] = Query(default=None),
    tags: Optional[str] = Query(default=None),
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    parsed_tags = [t.strip().lower() for t in tags.split(",")] if tags else None
    return recommend_pools_for_student(
        db=db,
        student=current_student,
        restaurant_id=restaurant_id,
        preferred_tags=parsed_tags,
    )


@router.get("/ai/recommendations/food", response_model=list[AffordableFoodItemOut])
def get_affordable_food_recommendations(
    budget: float = Query(default=150.0, ge=30, le=2000),
    veg_only: Optional[bool] = Query(default=None),
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    return recommend_affordable_food(
        db=db,
        student=current_student,
        max_budget=budget,
        veg_only=veg_only,
    )


@router.get("/ai/predict/{pool_id}", response_model=PoolPredictionOut)
def get_pool_formation_prediction(
    pool_id: int,
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    return predict_pool_formation(pool)


@router.post("/ai/assistant", response_model=AIAssistantResponse)
async def ask_campus_pool_assistant(
    payload: AIAssistantRequest,
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    return await answer_assistant_query(
        db=db,
        student=current_student,
        question=payload.question,
        budget=payload.budget,
    )


# --- Operations & Simulator Console Endpoints (No Authentication Required) ---
@router.get("/admin/overview", response_model=AdminOverviewOut)
def get_admin_overview(
    db: Session = Depends(get_db),
):
    pools = db.query(Pool).order_by(Pool.created_at.desc()).all()
    students_count = db.query(Student).filter(Student.role == "student").count()
    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    payments = db.query(Payment).order_by(Payment.paid_at.desc()).all()
    deliveries = db.query(Delivery).order_by(Delivery.updated_at.desc()).all()
    successful_pickups = db.query(PickupOTP).filter(PickupOTP.is_verified == True).count()

    active_pools = [p for p in pools if p.status in ("open", "locked", "ordered")]
    paid_orders = [o for o in orders if o.status == "paid"]
    completed_orders = [
        o for o in paid_orders if o.pickup_otp and o.pickup_otp.is_verified
    ]
    total_savings = round(sum(o.savings_amount for o in paid_orders), 2)

    recent_orders = [
        {
            "id": o.id,
            "pool_code": o.pool.code if o.pool else "SOLO",
            "student_name": o.student.full_name,
            "restaurant_name": o.restaurant.name,
            "food_subtotal": o.food_subtotal,
            "pool_total": o.pool_total,
            "savings_amount": o.savings_amount,
            "status": o.status,
            "collected": bool(o.pickup_otp and o.pickup_otp.is_verified),
        }
        for o in orders[:20]
    ]

    recent_payments = [
        {
            "id": pay.id,
            "transaction_ref": pay.transaction_ref,
            "student_name": pay.student.full_name,
            "amount": pay.amount,
            "upi_id": pay.upi_id,
            "status": pay.status,
            "paid_at": pay.paid_at.isoformat(),
        }
        for pay in payments[:20]
    ]

    deliveries_out = [
        {
            "id": d.id,
            "pool_id": d.pool_id,
            "pool_code": d.pool.code,
            "restaurant_name": d.pool.restaurant.name,
            "current_stage": d.current_stage,
            "stage_label": d.stage_label,
            "rider_name": d.rider_name,
            "pickup_point": d.pickup_point,
            "eta_minutes": d.eta_minutes,
        }
        for d in deliveries
    ]

    return AdminOverviewOut(
        active_pools_count=len(active_pools),
        total_pools_count=len(pools),
        registered_students_count=students_count,
        total_orders_count=len(orders),
        paid_orders_count=len(paid_orders),
        completed_orders_count=len(completed_orders),
        successful_pickups_count=successful_pickups,
        total_estimated_savings=total_savings,
        pools=[serialize_pool(p, None) for p in pools],
        recent_orders=recent_orders,
        recent_payments=recent_payments,
        deliveries=deliveries_out,
    )


@router.get("/live/summary", response_model=LiveOrderingSummaryOut)
def get_live_ordering_summary(db: Session = Depends(get_db)):
    return compute_live_ordering_summary(db)


@router.websocket("/ws/live")
async def live_ordering_websocket(websocket: WebSocket):
    await live_manager.connect(websocket)
    db = SessionLocal()
    try:
        summary = compute_live_ordering_summary(db)
        await websocket.send_json(
            {
                "event": "live_snapshot",
                "reason": "connected",
                "summary": summary.model_dump(mode="json"),
            }
        )
    finally:
        db.close()

    try:
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        live_manager.disconnect(websocket)
    except Exception:
        live_manager.disconnect(websocket)


@router.post("/admin/pools/{pool_id}/advance-delivery", response_model=DeliveryOut)
def admin_advance_delivery(
    pool_id: int,
    payload: DeliveryAdvanceRequest,
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    delivery = advance_delivery_stage(
        db,
        pool,
        target_stage=payload.target_stage,
        custom_note=payload.note,
    )
    live_manager.broadcast_summary(db, "admin_delivery_advanced")
    return serialize_delivery(delivery)


@router.post("/admin/reset-demo", dependencies=[Depends(admin_reset_rate_limiter)])
def admin_reset_demo_data(
    db: Session = Depends(get_db),
):
    result = seed_database(db, force_reset=True)
    live_manager.broadcast_summary(db, "demo_reset")
    return {"ok": True, **result}
