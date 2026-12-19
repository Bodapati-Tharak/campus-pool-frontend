import asyncio
import logging
from typing import Any

from fastapi import WebSocket
from sqlalchemy.orm import Session

from app.core.database import utcnow
from app.models.entities import Pool
from app.schemas.all_schemas import (
    LiveOrderSummaryOut,
    LiveOrderingSummaryOut,
    LivePoolMemberOut,
    LivePoolOut,
)
from app.services.pool_service import ACTIVE_MEMBER_STATUSES, get_active_members, sync_expired_open_pools

logger = logging.getLogger("campus_pool.live")

ACTIVE_POOL_STATUSES = ("open", "locked", "ordered")


def compute_live_ordering_summary(db: Session) -> LiveOrderingSummaryOut:
    """Compute real-time pool, member, slot, and order value totals from DB records."""
    sync_expired_open_pools(db)
    now = utcnow()
    pools = (
        db.query(Pool)
        .filter(Pool.status.in_(ACTIVE_POOL_STATUSES))
        .order_by(Pool.created_at.desc())
        .all()
    )

    ordering_student_ids: set[int] = set()
    open_pools_count = 0
    total_available_slots = 0
    active_orders_count = 0
    orders_with_items_count = 0
    total_food_items_count = 0
    aggregate_order_value = 0.0
    total_food_value = 0.0
    live_pools: list[LivePoolOut] = []
    individual_orders: list[LiveOrderSummaryOut] = []

    for pool in pools:
        active_members = get_active_members(pool)
        p_count = len(active_members)
        spots_left = max(0, pool.max_capacity - p_count)
        if pool.status == "open":
            open_pools_count += 1
            total_available_slots += spots_left

        closes = pool.closes_at.replace(tzinfo=None) if pool.closes_at.tzinfo else pool.closes_at
        seconds_remaining = max(0, int((closes - now).total_seconds())) if pool.status == "open" else 0
        solo_fee = pool.restaurant.delivery_fee_solo
        shared_fee = round(solo_fee / max(1, p_count), 2)

        orders_by_student = {
            o.student_id: o for o in pool.orders if o.status != "cancelled"
        }

        pool_agg_value = 0.0
        pool_items_count = 0
        members_out: list[LivePoolMemberOut] = []
        for m in active_members:
            ordering_student_ids.add(m.student_id)
            order = orders_by_student.get(m.student_id)
            food_sub = round(order.food_subtotal, 2) if order else 0.0
            pool_tot = round(order.pool_total, 2) if order else 0.0
            item_qty = sum(it.quantity for it in order.items) if order else 0
            has_items = item_qty > 0
            if order and order.status != "cancelled":
                active_orders_count += 1
                pool_items_count += item_qty
                total_food_items_count += item_qty
                if has_items:
                    orders_with_items_count += 1
                pool_agg_value = round(pool_agg_value + pool_tot, 2)
                aggregate_order_value = round(aggregate_order_value + pool_tot, 2)
                total_food_value = round(total_food_value + food_sub, 2)
                individual_orders.append(
                    LiveOrderSummaryOut(
                        id=order.id,
                        pool_id=pool.id,
                        pool_code=pool.code,
                        student_id=m.student_id,
                        student_name=m.student.full_name if m.student else f"Student {m.student_id}",
                        restaurant_name=pool.restaurant.name,
                        item_count=item_qty,
                        food_subtotal=food_sub,
                        pool_total=pool_tot,
                        status=order.status,
                        updated_at=order.updated_at,
                    )
                )

            members_out.append(
                LivePoolMemberOut(
                    student_id=m.student_id,
                    student_name=m.student.full_name if m.student else f"Student {m.student_id}",
                    hostel_name=m.student.hostel.name if m.student and m.student.hostel else None,
                    status=m.status,
                    has_items=has_items,
                    has_paid=bool(order and order.status == "paid"),
                    food_subtotal=food_sub,
                    pool_total=pool_tot,
                )
            )

        live_pools.append(
            LivePoolOut(
                id=pool.id,
                code=pool.code,
                title=pool.title,
                restaurant_id=pool.restaurant_id,
                restaurant_name=pool.restaurant.name,
                restaurant_image=pool.restaurant.image_url,
                pickup_point=pool.pickup_point,
                status=pool.status,
                participant_count=p_count,
                min_participants=pool.min_participants,
                max_capacity=pool.max_capacity,
                spots_left=spots_left,
                total_items_count=pool_items_count,
                solo_delivery_fee=solo_fee,
                current_shared_delivery_fee=shared_fee,
                aggregate_order_value=pool_agg_value,
                closes_at=pool.closes_at,
                seconds_remaining=seconds_remaining,
                members=members_out,
            )
        )

    individual_orders.sort(key=lambda o: o.updated_at, reverse=True)

    return LiveOrderingSummaryOut(
        total_students_ordering=len(ordering_student_ids),
        active_pools_count=len(pools),
        open_pools_count=open_pools_count,
        total_available_slots=total_available_slots,
        active_orders_count=active_orders_count,
        orders_with_items_count=orders_with_items_count,
        total_food_items_count=total_food_items_count,
        aggregate_order_value=round(aggregate_order_value, 2),
        total_food_value=round(total_food_value, 2),
        pools=live_pools,
        individual_orders=individual_orders[:30],
        updated_at=now,
    )


class LiveConnectionManager:
    """Tracks connected WebSocket clients and broadcasts live ordering snapshots."""

    def __init__(self) -> None:
        self._connections: set[WebSocket] = set()
        self._loop: asyncio.AbstractEventLoop | None = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.add(websocket)
        if self._loop is None:
            self._loop = asyncio.get_running_loop()

    def disconnect(self, websocket: WebSocket) -> None:
        self._connections.discard(websocket)

    async def broadcast_json(self, payload: dict[str, Any]) -> None:
        if not self._connections:
            return
        stale: list[WebSocket] = []
        for ws in list(self._connections):
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self._connections.discard(ws)

    def broadcast_summary(self, db: Session, reason: str = "update") -> None:
        if not self._connections:
            return
        summary = compute_live_ordering_summary(db)
        payload = {
            "event": "live_update",
            "reason": reason,
            "summary": summary.model_dump(mode="json"),
        }
        try:
            running_loop = asyncio.get_running_loop()
            running_loop.create_task(self.broadcast_json(payload))
        except RuntimeError:
            if self._loop and self._loop.is_running():
                asyncio.run_coroutine_threadsafe(self.broadcast_json(payload), self._loop)


live_manager = LiveConnectionManager()
