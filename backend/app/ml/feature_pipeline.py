"""Feature definitions shared by training and inference. Never include IDs or labels."""
from __future__ import annotations
import pandas as pd

NUMERIC_FEATURES = [
    "amount", "hour", "day_of_week", "is_weekend", "is_new_device",
    "is_new_beneficiary", "transaction_velocity", "user_avg_amount",
    "amount_to_avg_ratio", "user_avg_velocity", "location_mismatch",
]
CATEGORICAL_FEATURES = ["transaction_type", "device_type", "location"]
FEATURE_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES
TARGET_COLUMN = "is_fraud"


def prepare_features(frame: pd.DataFrame) -> pd.DataFrame:
    """Normalize a raw feature frame into the stable Phase 2 model schema."""
    x = frame.copy()
    defaults = {
        "amount": 0.0, "hour": 12, "day_of_week": 0, "is_weekend": 0,
        "is_new_device": 0, "is_new_beneficiary": 0,
        "transaction_velocity": 0.0, "user_avg_amount": 100.0,
        "user_avg_velocity": 1.0, "location_mismatch": 0,
        "transaction_type": "purchase", "device_type": "mobile", "location": "unknown",
    }
    for col, default in defaults.items():
        if col not in x.columns:
            x[col] = default
    x["amount"] = pd.to_numeric(x["amount"], errors="coerce").fillna(0).clip(lower=0)
    x["user_avg_amount"] = pd.to_numeric(x["user_avg_amount"], errors="coerce").fillna(100).clip(lower=1)
    x["amount_to_avg_ratio"] = (x["amount"] / x["user_avg_amount"]).clip(upper=100)
    for col in NUMERIC_FEATURES:
        x[col] = pd.to_numeric(x[col], errors="coerce").fillna(0)
    for col in CATEGORICAL_FEATURES:
        x[col] = x[col].fillna("unknown").astype(str).str.lower()
    return x[FEATURE_COLUMNS]
