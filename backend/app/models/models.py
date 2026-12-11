
"""
ORM models for FraudShield AI.

Real customer transactions and synthetic demo transactions
are stored in separate database tables.
"""

import uuid
import enum
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    String,
    Float,
    Integer,
    Boolean,
    DateTime,
    ForeignKey,
    Text,
    Enum,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def gen_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def utcnow():
    return datetime.now(timezone.utc)


class RiskCategory(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class FeedbackLabel(str, enum.Enum):
    CONFIRMED_FRAUD = "CONFIRMED_FRAUD"
    LEGITIMATE = "LEGITIMATE"
    FALSE_POSITIVE = "FALSE_POSITIVE"
    NEEDS_REVIEW = "NEEDS_REVIEW"


class AlertSeverity(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


# ---------------------------------------------------------------------------
# Core identity / actors
# ---------------------------------------------------------------------------

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=lambda: gen_id("user"))
    email = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(String, nullable=False, default="customer")
    created_at = Column(DateTime, default=utcnow)

    avg_transaction_amount = Column(Float, default=0.0)
    avg_transaction_velocity = Column(Float, default=0.0)
    common_transaction_hour = Column(Integer, nullable=True)
    profile_updated_at = Column(DateTime, nullable=True)

    transactions = relationship("Transaction", back_populates="user")
    devices = relationship("UserDevice", back_populates="user")


class Device(Base):
    __tablename__ = "devices"

    id = Column(String, primary_key=True, default=lambda: gen_id("dev"))
    device_fingerprint = Column(String, unique=True, nullable=False)
    device_type = Column(String, nullable=True)
    os = Column(String, nullable=True)
    first_seen_at = Column(DateTime, default=utcnow)

    users = relationship("UserDevice", back_populates="device")


class UserDevice(Base):
    __tablename__ = "user_devices"

    id = Column(String, primary_key=True, default=lambda: gen_id("ud"))
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    device_id = Column(String, ForeignKey("devices.id"), nullable=False)
    first_used_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="devices")
    device = relationship("Device", back_populates="users")


class Merchant(Base):
    __tablename__ = "merchants"

    id = Column(String, primary_key=True, default=lambda: gen_id("mch"))
    name = Column(String, nullable=False)
    category = Column(String, nullable=True)


class Beneficiary(Base):
    __tablename__ = "beneficiaries"

    id = Column(String, primary_key=True, default=lambda: gen_id("ben"))
    masked_account_id = Column(String, nullable=False)
    bank_name = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow)


# ---------------------------------------------------------------------------
# Real customer transactions
# ---------------------------------------------------------------------------

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(String, primary_key=True, default=lambda: gen_id("txn"))
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    device_id = Column(String, ForeignKey("devices.id"), nullable=True)
    merchant_id = Column(String, ForeignKey("merchants.id"), nullable=True)
    beneficiary_id = Column(String, ForeignKey("beneficiaries.id"), nullable=True)

    amount = Column(Float, nullable=False)
    transaction_type = Column(String, nullable=False)
    location = Column(String, nullable=True)
    timestamp = Column(DateTime, default=utcnow, index=True)

    is_new_device = Column(Boolean, default=False)
    is_new_beneficiary = Column(Boolean, default=False)
    transaction_velocity = Column(Float, default=0.0)

    is_fraud = Column(Boolean, nullable=True)

    user = relationship("User", back_populates="transactions")
    risk_assessments = relationship(
        "RiskAssessment",
        back_populates="transaction",
    )


# ---------------------------------------------------------------------------
# Synthetic demo transactions (separate from real customer data)
# ---------------------------------------------------------------------------

class DemoTransaction(Base):
    __tablename__ = "demo_transactions"

    id = Column(String, primary_key=True, default=lambda: gen_id("demo"))

    amount = Column(Float, nullable=False)
    transaction_type = Column(String, nullable=False)
    merchant_name = Column(String, nullable=True)
    location = Column(String, nullable=True)
    timestamp = Column(DateTime, default=utcnow, index=True)

    is_new_device = Column(Boolean, default=False)
    is_new_beneficiary = Column(Boolean, default=False)
    transaction_velocity = Column(Float, default=0.0)

    # Synthetic ground-truth label.
    is_fraud = Column(Boolean, nullable=False)

    # Every record is explicitly identified as synthetic.
    dataset_label = Column(
        String,
        nullable=False,
        default="SYNTHETIC_DEMO",
    )

    created_at = Column(DateTime, default=utcnow)


# ---------------------------------------------------------------------------
# Risk assessments
# ---------------------------------------------------------------------------

class RiskAssessment(Base):
    __tablename__ = "risk_assessments"

    id = Column(String, primary_key=True, default=lambda: gen_id("risk"))
    transaction_id = Column(
        String,
        ForeignKey("transactions.id"),
        nullable=False,
        index=True,
    )

    transaction_risk_score = Column(Float, nullable=False)
    behavioral_risk_score = Column(Float, nullable=False)
    device_location_risk_score = Column(Float, nullable=False)
    scam_language_risk_score = Column(Float, default=0.0)
    network_risk_score = Column(Float, default=0.0)

    final_risk_score = Column(Float, nullable=False)
    risk_category = Column(Enum(RiskCategory), nullable=False)

    explanation_json = Column(Text, nullable=False)
    recommended_action = Column(String, nullable=False)

    model_version_id = Column(
        String,
        ForeignKey("model_versions.id"),
        nullable=True,
    )
    created_at = Column(DateTime, default=utcnow)

    transaction = relationship(
        "Transaction",
        back_populates="risk_assessments",
    )


# ---------------------------------------------------------------------------
# Fraud alerts
# ---------------------------------------------------------------------------

class FraudAlert(Base):
    __tablename__ = "fraud_alerts"

    id = Column(String, primary_key=True, default=lambda: gen_id("alrt"))
    transaction_id = Column(String, ForeignKey("transactions.id"), nullable=False)
    risk_assessment_id = Column(
        String,
        ForeignKey("risk_assessments.id"),
        nullable=False,
    )
    severity = Column(Enum(AlertSeverity), nullable=False)
    reason_summary = Column(Text, nullable=False)
    status = Column(String, default="OPEN")
    created_at = Column(DateTime, default=utcnow)


# ---------------------------------------------------------------------------
# Scam / NLP
# ---------------------------------------------------------------------------

class ScamMessage(Base):
    __tablename__ = "scam_messages"

    id = Column(String, primary_key=True, default=lambda: gen_id("msg"))
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    raw_text = Column(Text, nullable=False)
    source_channel = Column(String, nullable=True)

    scam_risk_score = Column(Float, nullable=True)
    detected_categories_json = Column(Text, nullable=True)
    explanation = Column(Text, nullable=True)

    created_at = Column(DateTime, default=utcnow)


# ---------------------------------------------------------------------------
# Feedback
# ---------------------------------------------------------------------------

class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(String, primary_key=True, default=lambda: gen_id("fb"))
    risk_assessment_id = Column(
        String,
        ForeignKey("risk_assessments.id"),
        nullable=False,
    )
    label = Column(Enum(FeedbackLabel), nullable=False)
    notes = Column(Text, nullable=True)
    submitted_by = Column(String, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    consumed_in_retraining = Column(Boolean, default=False)


# ---------------------------------------------------------------------------
# Model lifecycle
# ---------------------------------------------------------------------------

class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(String, primary_key=True, default=lambda: gen_id("mv"))
    name = Column(String, nullable=False)
    trained_at = Column(DateTime, default=utcnow)
    metrics_json = Column(Text, nullable=True)
    is_active = Column(Boolean, default=False)
    notes = Column(Text, nullable=True)
