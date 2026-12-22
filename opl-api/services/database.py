import os

from sqlmodel import Session, create_engine

import config  # noqa: F401  (loads .env before the env reads below)

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///opl_db.db")
# Fly Postgres uses postgres:// but SQLAlchemy requires postgresql://
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

if DATABASE_URL.startswith("sqlite"):
    engine_args = {"connect_args": {"check_same_thread": False}}
else:
    # Fly closes long-lived connections when it restarts its proxy, and a paused database
    # takes up to 25 seconds to wake
    engine_args = {
        "pool_pre_ping": True,
        "pool_recycle": 600,
        "connect_args": {"connect_timeout": 30},
    }

engine = create_engine(DATABASE_URL, **engine_args)


def get_session():
    with Session(engine) as session:
        yield session
