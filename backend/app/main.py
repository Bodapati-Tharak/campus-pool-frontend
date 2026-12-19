from contextlib import asynccontextmanager
import asyncio
import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from app.api import ai_admin, orders, payments_delivery, pools, restaurants, sessions
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.core.live_ws import live_manager
from app.services.seed_service import seed_database


logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("campus_pool")


def _ensure_guest_schema() -> None:
    insp = inspect(engine)
    if "students" in insp.get_table_names():
        cols = {c["name"] for c in insp.get_columns("students")}
        if "guest_id" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE students ADD COLUMN guest_id VARCHAR(64)"))
                conn.execute(
                    text("CREATE UNIQUE INDEX IF NOT EXISTS ix_students_guest_id ON students (guest_id)")
                )


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Campus Pool (%s)", settings.ENVIRONMENT)
    live_manager.set_loop(asyncio.get_running_loop())
    Base.metadata.create_all(bind=engine)
    _ensure_guest_schema()
    db = SessionLocal()
    try:
        res = seed_database(db, force_reset=False)
        logger.info("Database check: %s", res.get("message"))
    finally:
        db.close()
    yield
    logger.info("Shutting down Campus Pool")


app = FastAPI(
    title=settings.APP_NAME,
    description="Campus Pool — AI-powered campus food-order pooling platform (Order Together. Save Together.)",
    version="1.1.0",
    lifespan=lifespan,
)


@app.middleware("http")
async def security_and_request_middleware(request: Request, call_next):
    request_id = str(uuid.uuid4())[:8]
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception as exc:
        logger.exception("[%s] Unhandled error on %s %s: %s", request_id, request.method, request.url.path, exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error. Please try again later.", "request_id": request_id},
        )

    duration_ms = round((time.perf_counter() - start) * 1000, 1)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-Ms"] = str(duration_ms)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


# Register CORS after the HTTP middleware so it wraps outermost (including 500 JSON responses).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-Session-ID", "X-Guest-ID", "X-Guest-Name"],
)


@app.get("/health", tags=["Health"])
def health_check():
    db_ok = False
    counts = {}
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            db_ok = True
        db = SessionLocal()
        try:
            from app.models.entities import Campus, Hostel, MenuItem, Pool, Restaurant, University
            counts = {
                "universities": db.query(University).count(),
                "campuses": db.query(Campus).count(),
                "hostels": db.query(Hostel).count(),
                "restaurants": db.query(Restaurant).count(),
                "menu_items": db.query(MenuItem).count(),
                "pools": db.query(Pool).count(),
            }
        finally:
            db.close()
    except Exception as exc:
        logger.error("Health check DB error: %s", exc)

    ai_key_present = bool(settings.AI_API_KEY or settings.LLM_API_KEY)
    return {
        "status": "ok" if db_ok else "degraded",
        "database_connected": db_ok,
        "environment": settings.ENVIRONMENT,
        "app": settings.APP_NAME,
        "tagline": settings.APP_TAGLINE,
        "integration_mode": settings.INTEGRATION_MODE,
        "auth_required": False,
        "ai_provider_configured": ai_key_present,
        "ai_provider_mode": settings.AI_PROVIDER if ai_key_present else "local_rule_based",
        "counts": counts,
    }


app.include_router(sessions.router, prefix=settings.API_V1_PREFIX)
app.include_router(restaurants.router, prefix=settings.API_V1_PREFIX)
app.include_router(pools.router, prefix=settings.API_V1_PREFIX)
app.include_router(orders.router, prefix=settings.API_V1_PREFIX)
app.include_router(payments_delivery.router, prefix=settings.API_V1_PREFIX)
app.include_router(ai_admin.router, prefix=settings.API_V1_PREFIX)
