"""
Transaction ingestion service.

Responsible for:
1. Resolving (or creating) Device / Merchant / Beneficiary rows from the
   raw identifiers a client sends.
2. Computing point-in-time snapshot flags (is_new_device, is_new_beneficiary,
   transaction_velocity) BEFORE the new transaction is committed, since these
   flags are meant to describe the world as it looked walking into this
   transaction — not after.
3. Persisting the Transaction row.

This is deliberately kept separate from risk scoring (app.services.risk_engine,
built in Phase 7) — this module only ever answers "what happened", never
"how risky was it".
"""
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app import models
from app.schemas.transaction import TransactionCreate


def _get_or_create_device(db: Session, fingerprint: str | None) -> models.Device | None:
    if not fingerprint:
        return None
    device = db.query(models.Device).filter_by(device_fingerprint=fingerprint).first()
    if not device:
        device = models.Device(device_fingerprint=fingerprint)
        db.add(device)
        db.flush()
    return device


def _get_or_create_merchant(db: Session, name: str | None) -> models.Merchant | None:
    if not name:
        return None
    merchant = db.query(models.Merchant).filter_by(name=name).first()
    if not merchant:
        merchant = models.Merchant(name=name)
        db.add(merchant)
        db.flush()
    return merchant


def _get_or_create_beneficiary(db: Session, masked_account_id: str | None) -> models.Beneficiary | None:
    if not masked_account_id:
        return None
    beneficiary = db.query(models.Beneficiary).filter_by(masked_account_id=masked_account_id).first()
    if not beneficiary:
        beneficiary = models.Beneficiary(masked_account_id=masked_account_id)
        db.add(beneficiary)
        db.flush()
    return beneficiary


def _is_new_device_for_user(db: Session, user_id: str, device: models.Device | None) -> bool:
    if device is None:
        return False
    link = (
        db.query(models.UserDevice)
        .filter_by(user_id=user_id, device_id=device.id)
        .first()
    )
    if link is None:
        db.add(models.UserDevice(user_id=user_id, device_id=device.id))
        db.flush()
        return True
    return False


def _is_new_beneficiary_for_user(db: Session, user_id: str, beneficiary: models.Beneficiary | None) -> bool:
    if beneficiary is None:
        return False
    prior = (
        db.query(models.Transaction)
        .filter_by(user_id=user_id, beneficiary_id=beneficiary.id)
        .first()
    )
    return prior is None


def _compute_velocity(db: Session, user_id: str, as_of: datetime) -> float:
    """Number of this user's transactions in the 24h preceding `as_of`."""
    window_start = as_of - timedelta(hours=24)
    count = (
        db.query(models.Transaction)
        .filter(
            models.Transaction.user_id == user_id,
            models.Transaction.timestamp >= window_start,
            models.Transaction.timestamp < as_of,
        )
        .count()
    )
    return float(count)



def ingest_transaction(
    db: Session,
    payload: TransactionCreate,
    user_id: str,
) -> models.Transaction:
    ts = payload.timestamp or datetime.now(timezone.utc)

    device = _get_or_create_device(db, payload.device_fingerprint)
    merchant = _get_or_create_merchant(db, payload.merchant_name)
    beneficiary = _get_or_create_beneficiary(
        db, payload.beneficiary_account_masked
    )

    is_new_device = _is_new_device_for_user(db, user_id, device)
    is_new_beneficiary = _is_new_beneficiary_for_user(
        db, user_id, beneficiary
    )
    velocity = _compute_velocity(db, user_id, ts)

    txn = models.Transaction(
        user_id=user_id,
        device_id=device.id if device else None,
        merchant_id=merchant.id if merchant else None,
        beneficiary_id=beneficiary.id if beneficiary else None,
        amount=payload.amount,
        transaction_type=payload.transaction_type,
        location=payload.location,
        timestamp=ts,
        is_new_device=is_new_device,
        is_new_beneficiary=is_new_beneficiary,
        transaction_velocity=velocity,
    )

    db.add(txn)
    db.commit()
    db.refresh(txn)
    return txn

