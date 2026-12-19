from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.ai.engine import predict_pool_formation
from app.core.database import get_db
from app.core.live_ws import live_manager
from app.core.rate_limit import pool_write_rate_limiter
from app.core.user_context import get_current_student, get_optional_student
from app.models.entities import Pool, Student
from app.schemas.all_schemas import PoolCreate, PoolDetailOut, PoolOut
from app.services.pool_service import (
    ACTIVE_MEMBER_STATUSES,
    close_and_dispatch_pool,
    close_pool_for_joining,
    create_pool,
    join_pool,
    leave_pool,
    serialize_pool,
    serialize_pool_detail,
    sync_expired_open_pools,
)

router = APIRouter(prefix="/pools", tags=["Pools"])


@router.get("", response_model=list[PoolOut])
def list_pools(
    campus_id: Optional[int] = Query(default=None),
    restaurant_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    mine: bool = Query(default=False),
    code: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    sync_expired_open_pools(db)
    q = db.query(Pool)

    if campus_id is not None:
        q = q.filter(Pool.campus_id == campus_id)
    elif current_student is not None and not mine and not code:
        q = q.filter(Pool.campus_id == current_student.campus_id)

    if restaurant_id is not None:
        q = q.filter(Pool.restaurant_id == restaurant_id)
    if status_filter:
        q = q.filter(Pool.status == status_filter)
    if code:
        q = q.filter(Pool.code.ilike(code.strip()))

    pools = q.order_by(Pool.created_at.desc()).all()

    if mine:
        if current_student is None:
            pools = []
        else:
            pools = [
                p
                for p in pools
                if any(
                    m.student_id == current_student.id and m.status in ACTIVE_MEMBER_STATUSES
                    for m in p.members
                )
            ]

    viewer_id = current_student.id if current_student else None
    return [serialize_pool(p, viewer_id) for p in pools[offset : offset + limit]]


@router.get("/by-code/{code}", response_model=PoolDetailOut)
def get_pool_by_code(
    code: str,
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.code.ilike(code.strip())).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"No pool found with invite code '{code}'.")
    pred = predict_pool_formation(pool)
    viewer_id = current_student.id if current_student else None
    return serialize_pool_detail(pool, viewer_id, prediction=pred)


@router.post(
    "",
    response_model=PoolDetailOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(pool_write_rate_limiter)],
)
def create_new_pool(
    payload: PoolCreate,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = create_pool(db, current_student, payload)
    live_manager.broadcast_summary(db, "pool_created")
    pred = predict_pool_formation(pool)
    return serialize_pool_detail(pool, current_student.id, prediction=pred)


@router.get("/{pool_id}", response_model=PoolDetailOut)
def get_pool_detail(
    pool_id: int,
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    pred = predict_pool_formation(pool)
    viewer_id = current_student.id if current_student else None
    return serialize_pool_detail(pool, viewer_id, prediction=pred)


@router.post(
    "/{pool_id}/join",
    response_model=PoolDetailOut,
    dependencies=[Depends(pool_write_rate_limiter)],
)
def join_existing_pool(
    pool_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    pool = join_pool(db, pool, current_student)
    live_manager.broadcast_summary(db, "pool_joined")
    pred = predict_pool_formation(pool)
    return serialize_pool_detail(pool, current_student.id, prediction=pred)


@router.post("/{pool_id}/leave")
def leave_existing_pool(
    pool_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    res = leave_pool(db, pool, current_student)
    live_manager.broadcast_summary(db, "pool_left")
    return res


@router.post("/{pool_id}/close", response_model=PoolDetailOut)
def close_pool(
    pool_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    pool = close_pool_for_joining(db, pool, current_student)
    live_manager.broadcast_summary(db, "pool_closed")
    pred = predict_pool_formation(pool)
    return serialize_pool_detail(pool, current_student.id, prediction=pred)


@router.post("/{pool_id}/dispatch", response_model=PoolDetailOut)
def dispatch_pool(
    pool_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    pool = db.query(Pool).filter(Pool.id == pool_id).first()
    if not pool:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pool not found.")
    pool = close_and_dispatch_pool(db, pool, current_student)
    live_manager.broadcast_summary(db, "pool_dispatched")
    pred = predict_pool_formation(pool)
    return serialize_pool_detail(pool, current_student.id, prediction=pred)
