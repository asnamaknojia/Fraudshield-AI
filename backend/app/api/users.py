from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.api.deps import get_current_user
from app.schemas.transaction import UserProfileOut
from app import models

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/{user_id}/profile", response_model=UserProfileOut)
def get_user_profile(
    user_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    # Customers may only view their own profile; analysts/admins may view any.
    if current_user.role == "customer" and current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Cannot view another user's profile")

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user
