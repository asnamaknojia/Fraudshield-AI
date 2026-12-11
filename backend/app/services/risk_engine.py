"""Combined transaction risk scoring for the current FraudShield prototype.

The Phase 2 XGBoost model is used when its trained artifact is available.
Transparent behavioural rules remain in the score so users can inspect why a
transaction was flagged. The ML artifact was trained on synthetic data and is
experimental; this is not a production banking decision system.
"""
from __future__ import annotations

import json
from functools import lru_cache

from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models
from app.ml.predict import FraudModel
from app.schemas.risk import RiskAssessmentOut, RiskFactor


@lru_cache(maxsize=1)
def _load_model() -> FraudModel:
    return FraudModel()


def _ml_probability(txn: models.Transaction, user: models.User, db: Session) -> float | None:
    """Return model fraud probability (0..1), or None when model inference is unavailable."""
    try:
        device = db.query(models.Device).filter_by(id=txn.device_id).first() if txn.device_id else None
        ts = txn.timestamp
        features = {
            "amount": txn.amount,
            "transaction_type": txn.transaction_type or "purchase",
            "device_type": (device.device_type if device and device.device_type else "mobile"),
            "location": txn.location or "unknown",
            "hour": ts.hour if ts else 12,
            "day_of_week": ts.weekday() if ts else 0,
            "is_weekend": int(bool(ts and ts.weekday() >= 5)),
            "is_new_device": int(bool(txn.is_new_device)),
            "is_new_beneficiary": int(bool(txn.is_new_beneficiary)),
            "transaction_velocity": float(txn.transaction_velocity or 0),
            "user_avg_amount": float(
                user.avg_transaction_amount
                or db.query(func.avg(models.Transaction.amount))
                    .filter(models.Transaction.user_id == user.id, models.Transaction.id != txn.id)
                    .scalar()
                or txn.amount or 1
            ),
            "user_avg_velocity": float(user.avg_transaction_velocity or 1),
            # No trusted historical location baseline is stored yet.
            "location_mismatch": 0,
        }
        return float(_load_model().predict(features)["fraud_probability"])
    except Exception:  # keep transaction submission available if the experimental model cannot load
        return None


def score_transaction(db: Session, txn: models.Transaction) -> RiskAssessmentOut:
    """Persist a combined ML + rules assessment and create an alert when warranted."""
    user = db.query(models.User).filter_by(id=txn.user_id).first()
    factors: list[RiskFactor] = []
    rule_score = 0.0

    historical_average = (
        db.query(func.avg(models.Transaction.amount))
        .filter(models.Transaction.user_id == txn.user_id, models.Transaction.id != txn.id)
        .scalar()
    )
    avg_amount = (
        (user.avg_transaction_amount if user and user.avg_transaction_amount else None)
        or historical_average
        or txn.amount
    )
    if avg_amount > 0 and txn.amount > avg_amount * 3:
        pts = 30.0
        rule_score += pts
        factors.append(RiskFactor(label="Amount far exceeds user's average", points=pts))

    if txn.is_new_device:
        pts = 20.0
        rule_score += pts
        factors.append(RiskFactor(label="Transaction from a new/unrecognized device", points=pts))

    if txn.is_new_beneficiary:
        pts = 15.0
        rule_score += pts
        factors.append(RiskFactor(label="New beneficiary, no prior transaction history", points=pts))

    if txn.transaction_velocity >= 5:
        pts = 15.0
        rule_score += pts
        factors.append(RiskFactor(label="High transaction velocity in past 24h", points=pts))

    rule_score = min(rule_score, 100.0)
    ml_probability = _ml_probability(txn, user, db) if user else None
    ml_score = round(ml_probability * 100, 2) if ml_probability is not None else None

    if ml_score is not None:
        # Use the more cautious signal so a low experimental model probability
        # cannot cancel a strong, explainable rule-based warning.
        score = max(rule_score, ml_score)
        factors.append(RiskFactor(
            label=f"Experimental XGBoost fraud probability ({ml_probability:.1%})",
            points=ml_score,
        ))
    else:
        score = rule_score
        factors.append(RiskFactor(
            label="ML model unavailable; transparent rule score used",
            points=0.0,
        ))

    if score <= 30:
        category, action = "LOW", "Continue normal authentication"
    elif score <= 70:
        category, action = "MEDIUM", "Request additional verification / flag for review"
    else:
        category, action = "HIGH", "Recommend hold/block and generate analyst alert"

    if not factors:
        factors.append(RiskFactor(label="No anomaly indicators detected", points=0.0))

    component_scores = {
        "transaction_risk": ml_score if ml_score is not None else rule_score,
        "behavioral_risk": rule_score,
        "device_location_risk": 0.0,
        "scam_language_risk": 0.0,
        "network_risk": 0.0,
        "rule_engine_risk": rule_score,
    }
    if ml_score is not None:
        component_scores["ml_model_risk"] = ml_score

    assessment = models.RiskAssessment(
        transaction_id=txn.id,
        transaction_risk_score=component_scores["transaction_risk"],
        behavioral_risk_score=rule_score,
        device_location_risk_score=0.0,
        scam_language_risk_score=0.0,
        network_risk_score=0.0,
        final_risk_score=score,
        risk_category=category,
        explanation_json=json.dumps([f.model_dump() for f in factors]),
        recommended_action=action,
    )
    db.add(assessment)
    db.flush()

    if category in ("MEDIUM", "HIGH"):
        db.add(models.FraudAlert(
            transaction_id=txn.id,
            risk_assessment_id=assessment.id,
            severity=category,
            reason_summary="; ".join(f.label for f in factors),
        ))

    db.commit()

    return RiskAssessmentOut(
        transaction_id=txn.id,
        final_risk_score=score,
        risk_category=category,
        recommended_action=action,
        contributing_factors=factors,
        component_scores=component_scores,
    )
