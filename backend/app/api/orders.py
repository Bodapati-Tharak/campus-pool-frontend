from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.ai.engine import predict_pool_formation
from app.core.database import get_db
from app.core.live_ws import live_manager
from app.core.user_context import get_current_student, get_optional_student
from app.models.entities import Order, Pool, PoolSuggestion, Student
from app.schemas.all_schemas import (
    CartItemAdd,
    CartItemUpdate,
    OrderOut,
    PoolSuggestionActionResponse,
    PoolSuggestionOut,
    SavingsDashboardOut,
    SoloCartItemAdd,
    SoloCheckoutRequest,
)
from app.services.order_service import (
    add_item_to_cart,
    cancel_order,
    compute_savings_dashboard,
    get_or_create_student_pool_order,
    serialize_order,
    update_cart_item,
)
from app.services.pool_service import serialize_pool_detail
from app.services.workflow_a_service import (
    accept_pool_suggestion,
    add_item_to_solo_cart,
    checkout_solo_order,
    decline_pool_suggestion,
    serialize_suggestion,
)

router = APIRouter(tags=["Cart, Orders, Suggestions & Savings"])


@router.get("/orders", response_model=list[OrderOut])
def list_my_orders(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    if not current_student:
        return []
    orders = (
        db.query(Order)
        .filter(Order.student_id == current_student.id)
        .order_by(Order.updated_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [serialize_order(o, db) for o in orders]


@router.post("/orders/solo/items", response_model=OrderOut)
def add_item_solo_cart(
    payload: SoloCartItemAdd,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    """Workflow A Step 1: Add items directly to a personal solo restaurant cart."""
    order = add_item_to_solo_cart(
        db=db,
        student=current_student,
        restaurant_id=payload.restaurant_id,
        menu_item_id=payload.menu_item_id,
        quantity=payload.quantity,
        special_instructions=payload.special_instructions,
    )
    live_manager.broadcast_summary(db, "solo_cart_updated")
    return serialize_order(order, db)


@router.post("/orders/{order_id}/checkout-solo", response_model=OrderOut)
def checkout_my_solo_order(
    order_id: int,
    payload: SoloCheckoutRequest,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    """Workflow A Step 2: Pay solo order & trigger automatic campus pool matching suggestion if compatible."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    _, suggestion = checkout_solo_order(
        db=db,
        order=order,
        student=current_student,
        upi_id=payload.upi_id,
        simulate_failure=payload.simulate_failure,
    )
    reason = "pool_suggestion_created" if suggestion else "solo_order_paid"
    live_manager.broadcast_summary(db, reason)
    return serialize_order(order, db)


@router.get("/pool-suggestions", response_model=list[PoolSuggestionOut])
def list_my_pool_suggestions(
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    """Return active (non-dismissed, non-expired) Workflow A pool suggestions for this student."""
    if not current_student:
        return []
    items = (
        db.query(PoolSuggestion)
        .filter(
            PoolSuggestion.student_id == current_student.id,
            PoolSuggestion.status == "pending",
        )
        .order_by(PoolSuggestion.created_at.desc())
        .all()
    )
    result: list[PoolSuggestionOut] = []
    for s in items:
        out = serialize_suggestion(s)
        if out.seconds_remaining > 0:
            result.append(out)
        else:
            s.status = "expired"
    db.commit()
    return result


@router.post("/pool-suggestions/{suggestion_id}/accept", response_model=PoolSuggestionActionResponse)
def accept_my_pool_suggestion(
    suggestion_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    """Accept a Workflow A suggestion: links existing order to pool with zero duplicates."""
    s = db.query(PoolSuggestion).filter(PoolSuggestion.id == suggestion_id).first()
    if not s:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool suggestion not found.")
    s, pool, order = accept_pool_suggestion(db, s, current_student)
    live_manager.broadcast_summary(db, "pool_suggestion_accepted")
    pred = predict_pool_formation(pool)
    return PoolSuggestionActionResponse(
        suggestion=serialize_suggestion(s),
        pool=serialize_pool_detail(pool, current_student.id, prediction=pred),
        order=serialize_order(order, db),
        message=f"Your existing order #{order.id} is now linked to Pool {pool.code}!",
    )


@router.post("/pool-suggestions/{suggestion_id}/decline", response_model=PoolSuggestionActionResponse)
def decline_my_pool_suggestion(
    suggestion_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    """Decline a Workflow A suggestion: keeps order independent and suppresses repeat popup."""
    s = db.query(PoolSuggestion).filter(PoolSuggestion.id == suggestion_id).first()
    if not s:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool suggestion not found.")
    s, order = decline_pool_suggestion(db, s, current_student)
    return PoolSuggestionActionResponse(
        suggestion=serialize_suggestion(s),
        pool=None,
        order=serialize_order(order, db),
        message="Suggestion dismissed. Your order remains independent.",
    )


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_order_detail(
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
            detail="You are not authorized to view another participant's order.",
        )
    return serialize_order(order, db)


@router.get("/pools/{pool_id}/my-cart", response_model=OrderOut)
def get_my_pool_cart(
    pool_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    order = get_or_create_student_pool_order(db, pool, current_student)
    db.commit()
    db.refresh(order)
    return serialize_order(order, db)


@router.post("/pools/{pool_id}/my-cart/items", response_model=OrderOut)
def add_my_cart_item(
    pool_id: int,
    payload: CartItemAdd,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    order = add_item_to_cart(
        db=db,
        pool=pool,
        student=current_student,
        menu_item_id=payload.menu_item_id,
        quantity=payload.quantity,
        special_instructions=payload.special_instructions,
    )
    live_manager.broadcast_summary(db, "cart_item_added")
    return serialize_order(order, db)


@router.patch("/orders/{order_id}/items/{order_item_id}", response_model=OrderOut)
def update_my_cart_item(
    order_id: int,
    order_item_id: int,
    payload: CartItemUpdate,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if order.student_id != current_student.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot modify another student's cart.",
        )
    order = update_cart_item(
        db=db,
        order=order,
        order_item_id=order_item_id,
        quantity=payload.quantity,
        special_instructions=payload.special_instructions,
    )
    live_manager.broadcast_summary(db, "cart_item_updated")
    return serialize_order(order, db)


@router.post("/orders/{order_id}/cancel", response_model=OrderOut)
def cancel_my_order(
    order_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    cancelled = cancel_order(db, order, current_student)
    live_manager.broadcast_summary(db, "order_cancelled")
    return serialize_order(cancelled, db)


@router.get("/dashboard/savings", response_model=SavingsDashboardOut)
def get_my_savings_dashboard(
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    return compute_savings_dashboard(db, current_student)
