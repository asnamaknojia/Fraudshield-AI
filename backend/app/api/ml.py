import json
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.api.deps import get_current_user
from app import models
from app.ml.predict import FraudModel

router = APIRouter(prefix="/api/ml", tags=["machine-learning"])

class TransactionFeatures(BaseModel):
    amount: float = Field(gt=0)
    transaction_type: str = "purchase"
    device_type: str = "mobile"
    location: str = "unknown"
    hour: int = Field(default=12, ge=0, le=23)
    day_of_week: int = Field(default=0, ge=0, le=6)
    is_weekend: int = Field(default=0, ge=0, le=1)
    is_new_device: int = Field(default=0, ge=0, le=1)
    is_new_beneficiary: int = Field(default=0, ge=0, le=1)
    transaction_velocity: float = Field(default=0, ge=0)
    user_avg_amount: float = Field(default=100, gt=0)
    user_avg_velocity: float = Field(default=1, ge=0)
    location_mismatch: int = Field(default=0, ge=0, le=1)

@router.post("/predict")
def predict_transaction(payload: TransactionFeatures, _: models.User = Depends(get_current_user)):
    """Experimental model endpoint. Does not create DB records or replace Phase 1 scoring."""
    try:
        model = FraudModel()
        return model.predict(payload.model_dump())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


METRICS_PATH = Path(__file__).resolve().parents[3] / "models" / "phase2_metrics.json"


@router.get("/metrics")
def model_metrics(_: models.User = Depends(get_current_user)):
    """Read-only: offline evaluation metrics written by train_model.py.
    These are static test-set metrics on synthetic data, not live performance."""
    if not METRICS_PATH.exists():
        raise HTTPException(status_code=404, detail="Model metrics not found. Run train_model.py first.")
    try:
        return json.loads(METRICS_PATH.read_text())
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Model metrics file is not valid JSON.")
