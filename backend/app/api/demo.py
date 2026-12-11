
"""Analyst-only analytics for synthetic demo transactions."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.session import get_db
from app.api.deps import require_analyst
from app import models

router = APIRouter(prefix="/api/demo", tags=["demo"])


@router.get("/transactions")
def demo_transactions(
    db: Session = Depends(get_db),
    _analyst: models.User = Depends(require_analyst),
    limit: int = Query(default=100, ge=1, le=500),
):
    """Return synthetic examples only; never mixes them with customer records."""
    rows = (
        db.query(models.DemoTransaction)
        .filter_by(dataset_label="SYNTHETIC_DEMO")
        .order_by(models.DemoTransaction.timestamp.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": row.id,
            "amount": row.amount,
            "transaction_type": row.transaction_type,
            "merchant_name": row.merchant_name,
            "location": row.location,
            "timestamp": row.timestamp,
            "is_new_device": row.is_new_device,
            "is_new_beneficiary": row.is_new_beneficiary,
            "transaction_velocity": row.transaction_velocity,
            "is_fraud": row.is_fraud,
            "dataset_label": row.dataset_label,
        }
        for row in rows
    ]


@router.get("/summary")
def demo_summary(
    db: Session = Depends(get_db),
    _analyst: models.User = Depends(require_analyst),
):
    """Return analytics for the synthetic demo dataset only."""

    query = db.query(models.DemoTransaction).filter_by(
        dataset_label="SYNTHETIC_DEMO"
    )

    total = query.count()
    fraud_count = query.filter(
        models.DemoTransaction.is_fraud.is_(True)
    ).count()

    legitimate_count = total - fraud_count

    average_amount = (
        db.query(func.avg(models.DemoTransaction.amount))
        .filter(models.DemoTransaction.dataset_label == "SYNTHETIC_DEMO")
        .scalar()
    ) or 0

    transaction_types = (
        db.query(
            models.DemoTransaction.transaction_type,
            func.count(models.DemoTransaction.id),
        )
        .filter_by(dataset_label="SYNTHETIC_DEMO")
        .group_by(models.DemoTransaction.transaction_type)
        .all()
    )

    return {
        "dataset_label": "SYNTHETIC_DEMO",
        "total_transactions": total,
        "fraud_cases": fraud_count,
        "legitimate_transactions": legitimate_count,
        "fraud_rate_percent": round(
            (fraud_count / total * 100) if total else 0, 2
        ),
        "average_transaction_amount": round(float(average_amount), 2),
        "transaction_types": {
            transaction_type: count
            for transaction_type, count in transaction_types
        },
    }
