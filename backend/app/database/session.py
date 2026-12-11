"""
SQLAlchemy engine + session factory.

Uses SQLite for local development (per project spec, section 8). Swapping
to PostgreSQL later only requires changing DATABASE_URL in .env — no code
changes needed since SQLAlchemy abstracts the dialect.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from app.config import settings

connect_args = {}
if settings.database_url.startswith("sqlite"):
    # Needed because FastAPI can hand requests to different threads,
    # and SQLite by default only allows the thread that created a
    # connection to use it.
    connect_args = {"check_same_thread": False}

engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency: yields a DB session and always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
