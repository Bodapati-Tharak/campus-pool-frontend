from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import MenuItem, Pool, Restaurant
from app.schemas.all_schemas import MenuItemOut, RestaurantDetailOut, RestaurantOut

router = APIRouter(tags=["Restaurants & Menus"])


def _active_pool_counts(db: Session, campus_id: Optional[int] = None) -> dict[int, int]:
    q = db.query(Pool).filter(Pool.status == "open")
    if campus_id is not None:
        q = q.filter(Pool.campus_id == campus_id)
    counts: dict[int, int] = {}
    for pool in q.all():
        counts[pool.restaurant_id] = counts.get(pool.restaurant_id, 0) + 1
    return counts


@router.get("/restaurants", response_model=list[RestaurantOut])
def list_restaurants(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    veg_only: bool = Query(default=False),
    max_distance_km: Optional[float] = Query(default=None),
    campus_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Restaurant).filter(Restaurant.is_active == True)
    if veg_only:
        q = q.filter(Restaurant.is_veg_only == True)
    if max_distance_km is not None:
        q = q.filter(Restaurant.campus_distance_km <= max_distance_km)

    restaurants = q.order_by(Restaurant.campus_distance_km.asc()).all()
    if category and category.strip().lower() != "all":
        cat = category.strip().lower()
        restaurants = [
            r
            for r in restaurants
            if cat in r.cuisine_type.lower()
            or any(cat in str(t).lower() for t in (r.compatible_tags or []))
            or any(cat in mi.category.lower() for mi in r.menu_items)
        ]
    if search:
        s = search.lower().strip()
        restaurants = [
            r
            for r in restaurants
            if s in r.name.lower()
            or s in r.cuisine_type.lower()
            or s in r.description.lower()
            or any(s in mi.name.lower() or s in mi.category.lower() for mi in r.menu_items)
        ]

    pool_counts = _active_pool_counts(db, campus_id)
    return [
        RestaurantOut(
            id=r.id,
            name=r.name,
            slug=r.slug,
            cuisine_type=r.cuisine_type,
            description=r.description,
            image_url=r.image_url,
            rating=r.rating,
            prep_time_mins=r.prep_time_mins,
            delivery_fee_solo=r.delivery_fee_solo,
            platform_fee=r.platform_fee,
            min_order_value=r.min_order_value,
            campus_distance_km=r.campus_distance_km,
            is_veg_only=r.is_veg_only,
            is_active=r.is_active,
            compatible_tags=r.compatible_tags or [],
            active_pool_count=pool_counts.get(r.id, 0),
        )
        for r in restaurants
    ]


@router.get("/restaurants/{restaurant_id}", response_model=RestaurantDetailOut)
def get_restaurant_detail(
    restaurant_id: int,
    campus_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id, Restaurant.is_active == True).first()
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found.")

    pool_counts = _active_pool_counts(db, campus_id)
    return RestaurantDetailOut(
        id=r.id,
        name=r.name,
        slug=r.slug,
        cuisine_type=r.cuisine_type,
        description=r.description,
        image_url=r.image_url,
        rating=r.rating,
        prep_time_mins=r.prep_time_mins,
        delivery_fee_solo=r.delivery_fee_solo,
        platform_fee=r.platform_fee,
        min_order_value=r.min_order_value,
        campus_distance_km=r.campus_distance_km,
        is_veg_only=r.is_veg_only,
        is_active=r.is_active,
        compatible_tags=r.compatible_tags or [],
        active_pool_count=pool_counts.get(r.id, 0),
        menu_items=[MenuItemOut.model_validate(mi) for mi in r.menu_items if mi.is_available],
    )


@router.get("/menu/search", response_model=list[dict])
def search_menu_items(
    q: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    veg_only: bool = Query(default=False),
    max_price: Optional[float] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(MenuItem).join(Restaurant).filter(
        Restaurant.is_active == True,
        MenuItem.is_available == True,
    )
    if veg_only:
        query = query.filter(MenuItem.is_veg == True)
    if max_price is not None:
        query = query.filter(MenuItem.price <= max_price)
    if category:
        query = query.filter(MenuItem.category.ilike(f"%{category.strip()}%"))

    items = query.order_by(MenuItem.price.asc()).all()
    if q:
        ql = q.lower().strip()
        items = [
            it
            for it in items
            if ql in it.name.lower()
            or ql in it.description.lower()
            or ql in it.category.lower()
            or ql in it.restaurant.name.lower()
        ]

    return [
        {
            "item": MenuItemOut.model_validate(it).model_dump(),
            "restaurant_id": it.restaurant.id,
            "restaurant_name": it.restaurant.name,
            "restaurant_image": it.restaurant.image_url,
        }
        for it in items
    ]
