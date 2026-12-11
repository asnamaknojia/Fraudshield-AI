"""Load a trained Phase 2 model and score one or more transaction feature rows."""
from pathlib import Path
import joblib
import pandas as pd
from app.ml.feature_pipeline import prepare_features

class FraudModel:
    def __init__(self, model_path: str = "../models/xgboost_phase2.joblib"):
        path = Path(model_path)
        if not path.is_absolute(): path = Path(__file__).resolve().parents[2] / path
        if not path.exists(): raise FileNotFoundError(f"Trained model not found: {path}. Run train_model.py first.")
        artifact = joblib.load(path)
        self.pipeline, self.threshold, self.version = artifact["pipeline"], artifact["threshold"], artifact["version"]

    def predict(self, payload: dict) -> dict:
        features = prepare_features(pd.DataFrame([payload]))
        probability = float(self.pipeline.predict_proba(features)[0, 1])
        label = int(probability >= self.threshold)
        return {"fraud_probability": round(probability, 6), "predicted_is_fraud": label,
                "threshold": self.threshold, "model_version": self.version,
                "disclaimer": "Experimental model trained on synthetic data; not for real financial decisions."}
