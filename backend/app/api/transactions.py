
import json

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.api.deps import get_current_user
from app.schemas.transaction import TransactionCreate, TransactionOut
from app.schemas.risk import RiskAssessmentOut, RiskAssessmentRecord, RiskFactor
from app.services.transaction_service import ingest_transaction
from app.services.risk_engine import score_transaction
from app import models

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


@router.post("/analyze", response_model=RiskAssessmentOut)
def analyze_transaction(
    payload: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """
    Ingest a transaction for the authenticated user and return its risk assessment.
    The user ID is obtained from the login token, never from the request body.
    """
    target_user_id = current_user.id
    if current_user.role in ("analyst", "admin") and payload.user_id:
        target_user = db.query(models.User).filter_by(id=payload.user_id).first()
        if target_user is None:
            raise HTTPException(status_code=404, detail="Target customer not found")
        target_user_id = target_user.id

    # Customer-supplied user_id is deliberately ignored; ownership comes from JWT.
    txn = ingest_transaction(db, payload, user_id=target_user_id)
    assessment = score_transaction(db, txn)
    return assessment


@router.get("", response_model=list[TransactionOut])
def list_transactions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
    limit: int = Query(default=50, ge=1, le=500),
):
    query = db.query(models.Transaction)
    if current_user.role == "customer":
        query = query.filter(models.Transaction.user_id == current_user.id)
    return query.order_by(models.Transaction.timestamp.desc()).limit(limit).all()


@router.get("/{transaction_id}", response_model=TransactionOut)
def get_transaction(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    txn = db.query(models.Transaction).filter_by(id=transaction_id).first()
    if not txn:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Transaction not found")

    if current_user.role == "customer" and txn.user_id != current_user.id:
        from fastapi import HTTPException
        raise HTTPException(status_code=403, detail="Cannot view another user's transaction")

    return txn


@router.get("/{transaction_id}/assessments", response_model=list[RiskAssessmentRecord])
def get_transaction_assessments(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Read-only history of risk assessments for one transaction, newest first."""
    txn = db.query(models.Transaction).filter_by(id=transaction_id).first()
    if not txn:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Transaction not found")

    if current_user.role == "customer" and txn.user_id != current_user.id:
        from fastapi import HTTPException
        raise HTTPException(status_code=403, detail="Cannot view another user's transaction")

    rows = (
        db.query(models.RiskAssessment)
        .filter_by(transaction_id=transaction_id)
        .order_by(models.RiskAssessment.created_at.desc())
        .all()
    )

    out = []
    for r in rows:
        try:
            factors = [RiskFactor(**f) for f in json.loads(r.explanation_json or "[]")]
        except (ValueError, TypeError):
            factors = []

        category = (
            r.risk_category.value
            if hasattr(r.risk_category, "value")
            else str(r.risk_category)
        )

        out.append(
            RiskAssessmentRecord(
                id=r.id,
                transaction_id=r.transaction_id,
                final_risk_score=r.final_risk_score,
                risk_category=category,
                recommended_action=r.recommended_action,
                contributing_factors=factors,
                component_scores={
                    "transaction_risk": r.transaction_risk_score,
                    "behavioral_risk": r.behavioral_risk_score,
                    "device_location_risk": r.device_location_risk_score,
                    "scam_language_risk": r.scam_language_risk_score or 0.0,
                    "network_risk": r.network_risk_score or 0.0,
                    "rule_engine_risk": r.behavioral_risk_score,
                    **(
                        {"ml_model_risk": r.transaction_risk_score}
                        if any(f.label.startswith("Experimental XGBoost") for f in factors)
                        else {}
                    ),
                },
                created_at=r.created_at,
            )
        )

    return out
