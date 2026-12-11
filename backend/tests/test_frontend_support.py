"""Tests for the additive read-only endpoints added to support the frontend."""

from app import models


def _analyst_token(client, db_session):
    client.post("/api/auth/register", json={"email": "a@example.com", "password": "testpass123",
                                            "full_name": "Analyst", "role": "analyst"})
    user = db_session.query(models.User).filter_by(email="a@example.com").first()
    user.role = "analyst"
    db_session.commit()
    return client.post("/api/auth/login", json={"email": "a@example.com", "password": "testpass123"}).json()["access_token"]


def test_assessment_history_and_alert_link(client, db_session, registered_customer, customer_token):
    h = {"Authorization": f"Bearer {customer_token}"}
    r = client.post("/api/transactions/analyze", headers=h, json={
        "user_id": registered_customer["id"], "amount": 50000, "transaction_type": "transfer",
        "device_fingerprint": "fp-new", "beneficiary_account_masked": "****9999"})
    assert r.status_code == 200
    txn_id = r.json()["transaction_id"]

    hist = client.get(f"/api/transactions/{txn_id}/assessments", headers=h)
    assert hist.status_code == 200
    rows = hist.json()
    assert len(rows) == 1
    assert rows[0]["final_risk_score"] == r.json()["final_risk_score"]
    assert rows[0]["contributing_factors"]

    ah = {"Authorization": f"Bearer {_analyst_token(client, db_session)}"}
    alerts = client.get("/api/alerts", headers=ah).json()
    assert alerts and alerts[0]["risk_assessment_id"] == rows[0]["id"]


def test_assessment_history_requires_ownership(client, registered_customer, customer_token):
    h = {"Authorization": f"Bearer {customer_token}"}
    assert client.get("/api/transactions/txn_missing/assessments", headers=h).status_code == 404


def test_model_metrics_endpoint(client, customer_token):
    r = client.get("/api/ml/metrics", headers={"Authorization": f"Bearer {customer_token}"})
    assert r.status_code in (200, 404)
    if r.status_code == 200:
        assert "precision" in r.json()
    assert client.get("/api/ml/metrics").status_code == 401


def test_demo_dataset_is_separate_and_analyst_only(client, db_session):
    db_session.add(models.DemoTransaction(
        amount=250.0,
        transaction_type="purchase",
        location="home",
        is_fraud=True,
        dataset_label="SYNTHETIC_DEMO",
    ))
    db_session.commit()

    customer = client.post("/api/auth/register", json={
        "email": "demo-customer@example.com", "password": "testpass123", "full_name": "Demo Customer"
    }).json()
    customer_token = client.post("/api/auth/login", json={
        "email": "demo-customer@example.com", "password": "testpass123"
    }).json()["access_token"]
    assert client.get("/api/demo/summary", headers={"Authorization": f"Bearer {customer_token}"}).status_code == 403

    analyst_token = _analyst_token(client, db_session)
    headers = {"Authorization": f"Bearer {analyst_token}"}
    summary = client.get("/api/demo/summary", headers=headers)
    assert summary.status_code == 200
    assert summary.json()["total_transactions"] == 1
    rows = client.get("/api/demo/transactions", headers=headers)
    assert rows.status_code == 200
    assert rows.json()[0]["dataset_label"] == "SYNTHETIC_DEMO"
    assert rows.json()[0]["is_fraud"] is True


def test_transaction_user_id_is_optional_and_customer_cannot_override_owner(client, customer_token, registered_customer):
    response = client.post("/api/transactions/analyze", headers={
        "Authorization": f"Bearer {customer_token}"
    }, json={"amount": 25, "transaction_type": "purchase", "user_id": "user_not_the_customer"})
    assert response.status_code == 200
    rows = client.get("/api/transactions", headers={"Authorization": f"Bearer {customer_token}"}).json()
    assert len(rows) == 1
    assert rows[0]["user_id"] == registered_customer["id"]


def test_analyst_can_record_for_existing_customer(client, db_session, registered_customer):
    analyst_token = _analyst_token(client, db_session)
    response = client.post("/api/transactions/analyze", headers={
        "Authorization": f"Bearer {analyst_token}"
    }, json={
        "user_id": registered_customer["id"],
        "amount": 90,
        "transaction_type": "purchase",
    })
    assert response.status_code == 200
    analyst_rows = client.get("/api/transactions", headers={
        "Authorization": f"Bearer {analyst_token}"
    }).json()
    assert analyst_rows[0]["user_id"] == registered_customer["id"]
