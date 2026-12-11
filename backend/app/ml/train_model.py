"""Train and evaluate the Phase 2 XGBoost baseline."""
from __future__ import annotations
import argparse, json
from pathlib import Path
import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.metrics import (classification_report, confusion_matrix, roc_auc_score,
    average_precision_score, precision_score, recall_score, f1_score)
from xgboost import XGBClassifier
from app.ml.feature_pipeline import NUMERIC_FEATURES, CATEGORICAL_FEATURES, TARGET_COLUMN, prepare_features


def train(input_path: str, model_path: str, metrics_path: str, seed: int = 42):
    df = pd.read_csv(input_path)
    if TARGET_COLUMN not in df or df[TARGET_COLUMN].nunique() != 2:
        raise ValueError("Input CSV must contain a binary is_fraud target with both classes")
    y = df[TARGET_COLUMN].astype(int)
    if not set(y.unique()).issubset({0,1}): raise ValueError("is_fraud must contain only 0/1")
    X = prepare_features(df)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=.2, random_state=seed, stratify=y)
    numeric = Pipeline([("imputer", SimpleImputer(strategy="median")), ("scale", StandardScaler())])
    categorical = Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("onehot", OneHotEncoder(handle_unknown="ignore"))])
    preprocessor = ColumnTransformer([("num", numeric, NUMERIC_FEATURES), ("cat", categorical, CATEGORICAL_FEATURES)])
    neg, pos = (y_train == 0).sum(), (y_train == 1).sum()
    clf = XGBClassifier(n_estimators=350, max_depth=5, learning_rate=.05, subsample=.85,
        colsample_bytree=.85, reg_lambda=2, objective="binary:logistic", eval_metric="aucpr",
        scale_pos_weight=float(neg / max(pos, 1)), random_state=seed, n_jobs=4)
    pipeline = Pipeline([("preprocessor", preprocessor), ("classifier", clf)])
    pipeline.fit(X_train, y_train)
    probabilities = pipeline.predict_proba(X_test)[:,1]
    # A 0.5 threshold is retained as the transparent baseline; threshold tuning is a later task.
    predictions = (probabilities >= .5).astype(int)
    metrics = {
        "model": "xgboost_baseline", "model_version": "phase2.0.0",
        "rows": int(len(df)), "train_rows": int(len(X_train)), "test_rows": int(len(X_test)),
        "fraud_rate": float(y.mean()), "threshold": .5,
        "precision": float(precision_score(y_test, predictions, zero_division=0)),
        "recall": float(recall_score(y_test, predictions, zero_division=0)),
        "f1": float(f1_score(y_test, predictions, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_test, probabilities)),
        "pr_auc": float(average_precision_score(y_test, probabilities)),
        "confusion_matrix": confusion_matrix(y_test, predictions).tolist(),
        "classification_report": classification_report(y_test, predictions, output_dict=True, zero_division=0),
        "features": NUMERIC_FEATURES + CATEGORICAL_FEATURES,
        "data_note": "Synthetic demonstration data; metrics are not evidence of real-world bank fraud performance.",
    }
    Path(model_path).parent.mkdir(parents=True, exist_ok=True)
    Path(metrics_path).parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"pipeline": pipeline, "threshold": .5, "version": "phase2.0.0", "features": metrics["features"]}, model_path)
    Path(metrics_path).write_text(json.dumps(metrics, indent=2))
    print(json.dumps({k:v for k,v in metrics.items() if k not in ("classification_report",)}, indent=2))
    return metrics

if __name__ == "__main__":
    p=argparse.ArgumentParser(); p.add_argument("--input",default="../data/synthetic/transactions.csv"); p.add_argument("--model",default="../models/xgboost_phase2.joblib"); p.add_argument("--metrics",default="../models/phase2_metrics.json"); p.add_argument("--seed",type=int,default=42)
    a=p.parse_args(); train(a.input,a.model,a.metrics,a.seed)
