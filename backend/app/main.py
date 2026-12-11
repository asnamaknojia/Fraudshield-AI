"""
FraudShield backend entrypoint.

Run with:
    cd backend
    uvicorn app.main:app --reload --port 8000

Interactive API docs then available at http://localhost:8000/docs
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.api import auth, users, transactions, alerts, ml, demo

app = FastAPI(
    title="FraudShield API",
    description=(
        "Adaptive multimodal AI system for real-time scam and fraud "
        "risk-layer prototyping. Research/demo system — complements, "
        "does not replace, OTP/3-D Secure and existing bank fraud controls."
    ),
    version="0.2.0-phase2",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(transactions.router)
app.include_router(alerts.router)
app.include_router(ml.router)
app.include_router(demo.router)

@app.get("/api/health", tags=["health"])
def health_check():
    return {"status": "ok", "env": settings.app_env}


# Endpoints from the full spec that are intentionally NOT yet implemented
# (arrive in later phases): POST /scam/analyze (Phase 4), GET /network/{id}
# (Phase 5), POST /feedback and GET /analytics and GET /model/performance
# (Phase 6/10). Listed here so the API surface being built toward is visible
# in the codebase, not just in planning docs.
