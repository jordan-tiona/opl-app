"""Create all tables (empty) and seed the admin user."""
import argparse
import sys
from pathlib import Path

from alembic.config import Config
from sqlmodel import Session

from alembic import command

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from models import User
from services.database import engine
from _db_guard import require_local_db

if __name__ == "__main__":
    require_local_db(engine)
    parser = argparse.ArgumentParser(description="Initialize an empty OPL database")
    parser.add_argument("--admin-email", type=str, default="admin@csopl.com", help="Admin user email")
    args = parser.parse_args()

    print(f"Database URL: {engine.url}", flush=True)
    confirm = input("This will create tables in the database above. Type 'yes' to confirm: ")
    if confirm.strip().lower() != "yes":
        print("Aborted.", flush=True)
        sys.exit(1)
    print("Creating tables...", flush=True)
    alembic_cfg = Config(str(Path(__file__).resolve().parent.parent / "alembic.ini"))
    command.upgrade(alembic_cfg, "head")
    print("  Done.\n", flush=True)

    print(f"Creating admin user ({args.admin_email})...", flush=True)
    with Session(engine) as session:
        session.add(User(email=args.admin_email, is_admin=True))
        session.commit()
    print("  Done.", flush=True)
