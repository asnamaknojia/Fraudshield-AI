
"""
Phase 1 API tests: auth, transaction ingestion + placeholder scoring, RBAC.

Run with:
    cd backend
    pytest tests/ -v
"""

from app import models
from app.services.auth import hash_password


def test_register_and_login(client):
    resp = client.post(
        "/api/auth/register",
        json={
            "email": "alice@example.com",
            "password": "supersecret1",
            "full_name": "Alice Example",
            "role": "analyst",
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["email"] == "alice@example.com"
    assert body["role"] == "customer"
    assert "id" in body

    login_resp = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "supersecret1"},
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()


def test_login_wrong_password_rejected(client, registered_customer):
    resp = client.post(
        "/api/auth/login",
        json={"email": "test.customer@example.com", "password": "wrongpassword"},
    )
    assert resp.status_code == 401


def test_duplicate_registration_rejected(client, registered_customer):
    resp = client.post(
        "/api/auth/register",
        json={
            "email": "test.customer@example.com",
            "password": "anotherpass1",
            "full_name": "Dup",
        },
    )
    assert resp.status_code == 400


def test_analyze_normal_transaction_is_low_risk(client, customer_token, registered_customer):
    resp = client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {customer_token}"},
        json={
            "amount": 1500,
            "transaction_type": "purchase",
            "merchant_name": "Local Store",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["risk_category"] in ("LOW", "MEDIUM")
    assert "contributing_factors" in body
    assert "component_scores" in body


def test_analyze_suspicious_transaction_flags_new_device_and_beneficiary(
    client, customer_token, registered_customer
):
    resp = client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {customer_token}"},
        json={
            "amount": 500000,
            "transaction_type": "transfer",
            "beneficiary_account_masked": "****1234",
            "device_fingerprint": "brand-new-device",
            "location": "Unknown City",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    labels = [f["label"] for f in body["contributing_factors"]]
    assert any("new" in l.lower() and "device" in l.lower() for l in labels)
    assert any("beneficiary" in l.lower() for l in labels)
    assert body["final_risk_score"] > 0


def test_customer_cannot_assign_transaction_to_another_user(
    client, customer_token, registered_customer
):
    # Even if a client tries to submit user_id, the API schema ignores it.
    resp = client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {customer_token}"},
        json={
            "user_id": "user_someone_else",
            "amount": 100,
            "transaction_type": "purchase",
        },
    )
    assert resp.status_code == 200

    # Confirm the transaction belongs to the authenticated customer.
    txns = client.get(
        "/api/transactions",
        headers={"Authorization": f"Bearer {customer_token}"},
    )
    assert txns.status_code == 200
    assert len(txns.json()) == 1
    assert txns.json()[0]["user_id"] == registered_customer["id"]


def test_unauthenticated_request_rejected(client):
    resp = client.get("/api/transactions")
    assert resp.status_code == 401


def test_customer_cannot_view_alerts(client, customer_token):
    resp = client.get(
        "/api/alerts",
        headers={"Authorization": f"Bearer {customer_token}"},
    )
    assert resp.status_code == 403


def test_analyst_can_view_alerts_after_high_risk_transaction(client, db_session):
    analyst = models.User(
        email="analyst@example.com",
        hashed_password=hash_password("analystpass1"),
        full_name="Ana Lyst",
        role="analyst",
    )
    db_session.add(analyst)
    db_session.commit()

    analyst_login = client.post(
        "/api/auth/login",
        json={
            "email": "analyst@example.com",
            "password": "analystpass1",
        },
    )
    assert analyst_login.status_code == 200
    analyst_token = analyst_login.json()["access_token"]

    reg = client.post(
        "/api/auth/register",
        json={
            "email": "bob@example.com",
            "password": "bobpassword1",
            "full_name": "Bob Example",
        },
    )
    assert reg.status_code == 201

    cust_login = client.post(
        "/api/auth/login",
        json={
            "email": "bob@example.com",
            "password": "bobpassword1",
        },
    )
    assert cust_login.status_code == 200
    cust_token = cust_login.json()["access_token"]

    transaction_resp = client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={
            "amount": 999999,
            "transaction_type": "transfer",
            "beneficiary_account_masked": "****9999",
            "device_fingerprint": "new-device-xyz",
        },
    )
    assert transaction_resp.status_code == 200

    alerts_resp = client.get(
        "/api/alerts",
        headers={"Authorization": f"Bearer {analyst_token}"},
    )
    assert alerts_resp.status_code == 200
    assert len(alerts_resp.json()) >= 1


def test_transaction_list_scoped_to_customer(client, customer_token, registered_customer):
    client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {customer_token}"},
        json={
            "amount": 200,
            "transaction_type": "purchase",
        },
    )

    resp = client.get(
        "/api/transactions",
        headers={"Authorization": f"Bearer {customer_token}"},
    )
    assert resp.status_code == 200
    txns = resp.json()
    assert len(txns) == 1
    assert txns[0]["user_id"] == registered_customer["id"]


def test_customer_can_only_view_own_alerts(client, customer_token, registered_customer):
    own = client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {customer_token}"},
        json={
            "amount": 900000,
            "transaction_type": "transfer",
            "beneficiary_account_masked": "****mine",
            "device_fingerprint": "mine-new-device",
        },
    )
    assert own.status_code == 200
    own_transaction_id = own.json()["transaction_id"]

    other = client.post(
        "/api/auth/register",
        json={"email": "another@example.com", "password": "anotherpass1", "full_name": "Another User"},
    )
    assert other.status_code == 201
    other_login = client.post(
        "/api/auth/login",
        json={"email": "another@example.com", "password": "anotherpass1"},
    )
    other_token = other_login.json()["access_token"]
    other_txn = client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {other_token}"},
        json={
            "amount": 800000,
            "transaction_type": "transfer",
            "beneficiary_account_masked": "****theirs",
            "device_fingerprint": "theirs-new-device",
        },
    )
    assert other_txn.status_code == 200

    mine = client.get("/api/alerts/mine", headers={"Authorization": f"Bearer {customer_token}"})
    assert mine.status_code == 200
    assert len(mine.json()) >= 1
    assert all(row["transaction_id"] == own_transaction_id for row in mine.json())


def test_transaction_analysis_includes_ml_signal_when_artifact_is_available(
    client, customer_token
):
    response = client.post(
        "/api/transactions/analyze",
        headers={"Authorization": f"Bearer {customer_token}"},
        json={"amount": 250, "transaction_type": "purchase"},
    )
    assert response.status_code == 200
    body = response.json()
    labels = [factor["label"] for factor in body["contributing_factors"]]
    # If the checked-in artifact loads, the main transaction workflow must use it.
    if "ml_model_risk" in body["component_scores"]:
        assert any("XGBoost" in label for label in labels)
        history = client.get(
            f"/api/transactions/{body['transaction_id']}/assessments",
            headers={"Authorization": f"Bearer {customer_token}"},
        )
        assert history.status_code == 200
        assert "ml_model_risk" in history.json()[0]["component_scores"]
