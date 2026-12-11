"""Import the bundled synthetic CSV into the separate demo_transactions table.

This script never creates real customer transactions and never calls the
transaction-analysis endpoint. It is safe to run repeatedly: existing demo
rows are left untouched unless --replace is supplied.

Usage (from backend/):
    python scripts/seed_demo_transactions.py
    python scripts/seed_demo_transactions.py --replace
"""
import argparse
import csv
import sys
from datetime import datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app import models  # noqa: F401
from app.database.session import Base, SessionLocal, engine


DATASET = Path(__file__).resolve().parents[2] / "data" / "synthetic" / "transactions.csv"


def main() -> None:
    parser = argparse.ArgumentParser(description="Import synthetic demo transactions")
    parser.add_argument("--replace", action="store_true", help="replace existing synthetic demo rows")
    parser.add_argument("--count", type=int, default=0, help="maximum rows to import (0 imports all)")
    args = parser.parse_args()

    if not DATASET.exists():
        raise SystemExit(f"Synthetic dataset not found: {DATASET}")

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        existing = db.query(models.DemoTransaction).filter_by(dataset_label="SYNTHETIC_DEMO").count()
        if existing and not args.replace:
            print(f"Found {existing} synthetic demo transactions; skipping. Use --replace to reload.")
            return
        if args.replace:
            db.query(models.DemoTransaction).filter_by(dataset_label="SYNTHETIC_DEMO").delete(synchronize_session=False)
            db.commit()

        imported = 0
        with DATASET.open("r", newline="", encoding="utf-8") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                if args.count and imported >= args.count:
                    break
                db.add(models.DemoTransaction(
                    amount=float(row["amount"]),
                    transaction_type=row["transaction_type"],
                    location=row.get("location") or None,
                    timestamp=datetime.fromisoformat(row["timestamp"]),
                    is_new_device=bool(int(row.get("is_new_device") or 0)),
                    is_new_beneficiary=bool(int(row.get("is_new_beneficiary") or 0)),
                    transaction_velocity=float(row.get("transaction_velocity") or 0),
                    is_fraud=bool(int(row["is_fraud"])),
                    dataset_label="SYNTHETIC_DEMO",
                ))
                imported += 1
                if imported % 500 == 0:
                    db.flush()
        db.commit()
        print(f"Imported {imported} SYNTHETIC_DEMO transactions into demo_transactions.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
