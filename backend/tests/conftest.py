import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure isolated test SQLite DB before importing app modules
TEST_DB_PATH = Path(__file__).resolve().parent / "test_campus_pool.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH}"

from app.core.database import Base, get_db  # noqa: E402
from app.core.rate_limit import (  # noqa: E402
    admin_reset_rate_limiter,
    otp_rate_limiter,
    payment_rate_limiter,
    pool_write_rate_limiter,
)
from app.main import app  # noqa: E402
from app.services.seed_service import seed_database  # noqa: E402


@pytest.fixture(autouse=True)
def reset_rate_limiters():
    pool_write_rate_limiter.reset()
    payment_rate_limiter.reset()
    otp_rate_limiter.reset()
    admin_reset_rate_limiter.reset()


engine = create_engine(
    f"sqlite:///{TEST_DB_PATH}",
    connect_args={"check_same_thread": False},
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        seed_database(db, force_reset=False)
        yield db
    finally:
        db.close()


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def concurrent_client(db_session):
    """Provides independent SQLAlchemy sessions per HTTP request for real concurrency tests."""
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_db():
    yield
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
