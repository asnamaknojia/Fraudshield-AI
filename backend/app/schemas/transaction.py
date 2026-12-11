from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class TransactionCreate(BaseModel):
    """Input for POST /transactions/analyze.
    Identifiers for device/merchant/beneficiary are accepted as raw
    fingerprints/names rather than internal IDs — the service layer
    resolves-or-creates them, since a real client (or synthetic generator)
    won't know our internal primary keys."""
    # Optional target account: only analyst/admin callers may choose another user.
    user_id: Optional[str] = None
    amount: float = Field(gt=0)
    transaction_type: str
    merchant_name: Optional[str] = None
    beneficiary_account_masked: Optional[str] = None
    device_fingerprint: Optional[str] = None
    location: Optional[str] = None
    timestamp: Optional[datetime] = None


class TransactionOut(BaseModel):
    id: str
    # Optional target account: only analyst/admin callers may choose another user.
    user_id: Optional[str] = None
    amount: float
    transaction_type: str
    location: Optional[str]
    timestamp: datetime
    is_new_device: bool
    is_new_beneficiary: bool
    transaction_velocity: float
    is_fraud: Optional[bool]

    model_config = ConfigDict(from_attributes=True)


class UserProfileOut(BaseModel):
    id: str
    email: str
    full_name: str
    avg_transaction_amount: float
    avg_transaction_velocity: float
    common_transaction_hour: Optional[int]
    profile_updated_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)
