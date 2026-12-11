from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class RiskFactor(BaseModel):
    label: str
    points: float  # signed contribution, e.g. +20, -5


class RiskAssessmentOut(BaseModel):
    transaction_id: str
    final_risk_score: float
    risk_category: str
    recommended_action: str
    contributing_factors: list[RiskFactor]
    component_scores: dict[str, float]

    model_config = ConfigDict(from_attributes=True)


class RiskAssessmentRecord(BaseModel):
    """A stored scoring event for a transaction (read-only view)."""
    id: str
    transaction_id: str
    final_risk_score: float
    risk_category: str
    recommended_action: str
    contributing_factors: list[RiskFactor]
    component_scores: dict[str, float]
    created_at: Optional[datetime]
