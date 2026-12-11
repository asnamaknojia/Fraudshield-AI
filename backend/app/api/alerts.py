from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, ConfigDict
from datetime import datetime

from app.database.session import get_db
from app.api.deps import get_current_user, require_analyst
from app import models

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


class FraudAlertOut(BaseModel):
    id: str
    transaction_id: str
    risk_assessment_id: str
    severity: str
    reason_summary: str
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


@router.get("", response_model=list[FraudAlertOut])
def list_alerts(
    db: Session = Depends(get_db),
    _analyst: models.User = Depends(require_analyst),
    limit: int = Query(default=50, ge=1, le=500),
):
    return (
        db.query(models.FraudAlert)
        .order_by(models.FraudAlert.created_at.desc())
        .limit(limit)
        .all()
    )


@router.get("/mine", response_model=list[FraudAlertOut])
def list_my_alerts(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
    limit: int = Query(default=50, ge=1, le=500),
):
    """Return only alerts linked to the authenticated user's own transactions."""
    return (
        db.query(models.FraudAlert)
        .join(models.Transaction, models.FraudAlert.transaction_id == models.Transaction.id)
        .filter(models.Transaction.user_id == current_user.id)
        .order_by(models.FraudAlert.created_at.desc())
        .limit(limit)
        .all()
    )
