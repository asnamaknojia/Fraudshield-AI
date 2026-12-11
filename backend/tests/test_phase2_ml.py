import pandas as pd
from app.ml.synthetic_data import generate_transactions
from app.ml.feature_pipeline import prepare_features, FEATURE_COLUMNS


def test_generator_is_reproducible_and_labeled():
    a = generate_transactions(500, seed=7)
    b = generate_transactions(500, seed=7)
    pd.testing.assert_frame_equal(a, b)
    assert set(a.is_fraud.unique()) == {0, 1}
    assert len(a) == 500


def test_features_exclude_identifiers_and_target():
    df = generate_transactions(500, seed=8)
    x = prepare_features(df)
    assert list(x.columns) == FEATURE_COLUMNS
    assert "is_fraud" not in x.columns
    assert "synthetic_user_id" not in x.columns
    assert x.amount_to_avg_ratio.notna().all()
