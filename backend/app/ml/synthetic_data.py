"""Create reproducible, explicitly synthetic transaction data for experiments."""
from __future__ import annotations
import argparse
from pathlib import Path
import numpy as np
import pandas as pd


def generate_transactions(n_rows: int = 30000, fraud_rate: float = 0.035, seed: int = 42) -> pd.DataFrame:
    if n_rows < 100 or not 0.001 <= fraud_rate <= 0.30:
        raise ValueError("n_rows must be >=100 and fraud_rate must be between 0.001 and 0.30")
    rng = np.random.default_rng(seed)
    n_users = max(100, n_rows // 30)
    user_ids = rng.integers(0, n_users, n_rows)
    user_avg = rng.lognormal(mean=4.2, sigma=0.75, size=n_users)
    user_velocity = rng.gamma(shape=1.5, scale=1.2, size=n_users)
    amount = np.clip(rng.lognormal(3.7, 1.0, n_rows), 1, 50000)
    hour = rng.integers(0, 24, n_rows)
    dow = rng.integers(0, 7, n_rows)
    types = rng.choice(["purchase", "transfer", "withdrawal", "bill_payment"], n_rows, p=[.48,.27,.12,.13])
    device = rng.choice(["mobile", "desktop", "tablet"], n_rows, p=[.72,.23,.05])
    location = rng.choice(["home", "work", "other", "unknown"], n_rows, p=[.55,.22,.18,.05])
    new_device = rng.binomial(1, .075, n_rows)
    new_beneficiary = rng.binomial(1, .11, n_rows)
    velocity = np.maximum(0, rng.poisson(1.2, n_rows) + rng.binomial(1, .08, n_rows) * rng.integers(3, 9, n_rows))
    location_mismatch = rng.binomial(1, .035, n_rows)
    # Fraud patterns are injected as latent scenarios, not copied from real people/data.
    fraud = rng.binomial(1, fraud_rate, n_rows)
    fraud_idx = np.flatnonzero(fraud)
    # Fraud-ring-like bursts: subsets share elevated velocity/new beneficiary patterns.
    ring = rng.binomial(1, .28, n_rows) * fraud
    amount[fraud_idx] *= rng.uniform(2.5, 9.0, len(fraud_idx))
    new_device[fraud_idx] = rng.binomial(1, .68, len(fraud_idx))
    new_beneficiary[fraud_idx] = rng.binomial(1, .76, len(fraud_idx))
    velocity[fraud_idx] += rng.integers(2, 8, len(fraud_idx))
    location_mismatch[fraud_idx] = rng.binomial(1, .55, len(fraud_idx))
    hour[fraud_idx] = rng.choice([0,1,2,3,4,23], len(fraud_idx))
    # A minority of legitimate transactions are unusual to create realistic overlap.
    legit_idx = np.flatnonzero(fraud == 0)
    noisy = rng.choice(legit_idx, size=max(1, int(.035 * n_rows)), replace=False)
    amount[noisy] *= rng.uniform(2, 4, len(noisy))
    new_device[noisy] = rng.binomial(1, .45, len(noisy))
    timestamps = pd.Timestamp("2025-01-01", tz="UTC") + pd.to_timedelta(rng.integers(0, 365*24*60, n_rows), unit="m")
    frame = pd.DataFrame({
        "synthetic_transaction_id": [f"syn_{i:08d}" for i in range(n_rows)],
        "synthetic_user_id": [f"user_{u:06d}" for u in user_ids],
        "timestamp": timestamps.astype(str), "amount": amount.round(2),
        "transaction_type": types, "device_type": device, "location": location,
        "hour": hour, "day_of_week": dow, "is_weekend": (dow >= 5).astype(int),
        "is_new_device": new_device, "is_new_beneficiary": new_beneficiary,
        "transaction_velocity": velocity, "user_avg_amount": user_avg[user_ids].round(2),
        "user_avg_velocity": user_velocity[user_ids].round(2),
        "location_mismatch": location_mismatch, "fraud_ring_pattern": ring,
        "is_fraud": fraud,
    })
    return frame


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rows", type=int, default=30000)
    parser.add_argument("--fraud-rate", type=float, default=.035)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output", default="../data/synthetic/transactions.csv")
    args = parser.parse_args()
    out = Path(args.output); out.parent.mkdir(parents=True, exist_ok=True)
    df = generate_transactions(args.rows, args.fraud_rate, args.seed)
    df.to_csv(out, index=False)
    print(f"Wrote {len(df):,} synthetic rows to {out}; fraud rate={df.is_fraud.mean():.3%}")

if __name__ == "__main__": main()
