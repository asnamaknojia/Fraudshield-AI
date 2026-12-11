
"""
Import all models here so that a single `import app.models` registers every
table on Base.metadata — this is what create_all() in database/init_db.py
relies on.
"""

from app.models.models import (
    User,
    Device,
    UserDevice,
    Merchant,
    Beneficiary,
    Transaction,
    DemoTransaction,
    RiskAssessment,
    FraudAlert,
    ScamMessage,
    Feedback,
    ModelVersion,
    RiskCategory,
    FeedbackLabel,
    AlertSeverity,
)

__all__ = [
    "User",
    "Device",
    "UserDevice",
    "Merchant",
    "Beneficiary",
    "Transaction",
    "DemoTransaction",
    "RiskAssessment",
    "FraudAlert",
    "ScamMessage",
    "Feedback",
    "ModelVersion",
    "RiskCategory",
    "FeedbackLabel",
    "AlertSeverity",
]
