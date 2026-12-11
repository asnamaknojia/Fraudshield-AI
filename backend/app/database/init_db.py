"""
Run this once to create all tables (and, optionally, seed a demo user)
for local development. Real deployments would use Alembic migrations
instead (see backend/alembic/ once Phase 9 wires it up) — this script is
the fast path for getting the prototype running immediately.

Usage:
    cd backend
    python -m app.database.init_db
"""
from app.database.session import engine, Base, SessionLocal
from app import models  # noqa: F401  (import registers all tables on Base.metadata)
from app.services.auth import hash_password


def create_tables():
    Base.metadata.create_all(bind=engine)
    print("Tables created:", list(Base.metadata.tables.keys()))


def seed_demo_users():
    db = SessionLocal()
    try:
        existing = db.query(models.User).filter_by(email="analyst@fraudshield.demo").first()
        if existing:
            print("Demo users already seeded, skipping.")
            return

        analyst = models.User(
            email="analyst@fraudshield.demo",
            hashed_password=hash_password("demo1234"),
            full_name="Demo Fraud Analyst",
            role="analyst",
        )
        customer = models.User(
            email="customer@fraudshield.demo",
            hashed_password=hash_password("demo1234"),
            full_name="Demo Customer",
            role="customer",
            avg_transaction_amount=4500.0,
            avg_transaction_velocity=1.2,
            common_transaction_hour=14,
        )
        db.add_all([analyst, customer])
        db.commit()
        print("Seeded demo users: analyst@fraudshield.demo / customer@fraudshield.demo (password: demo1234)")
    finally:
        db.close()


if __name__ == "__main__":
    create_tables()
    seed_demo_users()
