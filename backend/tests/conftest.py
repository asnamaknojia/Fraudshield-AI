import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.database.session import Base, get_db
from app.main import app
from app import models


@pytest.fixture()
def db_session():
    """Fresh in-memory SQLite DB for every test — fully isolated, no
    dependency on a dev fraudshield.db file existing.

    StaticPool is required here: without it, SQLAlchemy would open a new
    connection (and therefore a brand-new, empty in-memory DB) per
    checkout, so the tables created in this fixture would appear to
    vanish inside the request handlers."""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    yield session
    session.close()


@pytest.fixture()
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


@pytest.fixture()
def registered_customer(client):
    resp = client.post(
        "/api/auth/register",
        json={
            "email": "test.customer@example.com",
            "password": "testpass123",
            "full_name": "Test Customer",
            "role": "customer",
        },
    )
    assert resp.status_code == 201
    return resp.json()


@pytest.fixture()
def customer_token(client, registered_customer):
    resp = client.post(
        "/api/auth/login",
        json={"email": "test.customer@example.com", "password": "testpass123"},
    )
    assert resp.status_code == 200
    return resp.json()["access_token"]
