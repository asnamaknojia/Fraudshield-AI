# FraudShield AI

**An experimental transaction-fraud risk analysis platform** combining a FastAPI backend, role-based authentication, a relational data model, a combined transparent rule scorer and experimental Phase 2 XGBoost model.

> **Research/demo only.** The Phase 2 model is trained on synthetic data. Its reported metrics are not evidence of real-world banking performance. Do not use it to approve, block, or make decisions about real financial transactions.

## One project, delivered in milestones

| Milestone | Included capabilities | Status |
|---|---|---|
| Phase 1 — Foundation | FastAPI application, SQLite/SQLAlchemy models, JWT authentication, public customer registration, role-based access, transaction and alert APIs, transparent rule scoring | Included |
| Phase 2 — ML baseline | Reproducible synthetic transaction data, feature preparation, XGBoost training/evaluation, saved model artifact, authenticated prediction endpoint | Included |
| Phase 3 — Behavioural modelling | User behaviour profiles and time-aware behavioural features | Planned |
| Phase 4 — Scam-language analysis | NLP analysis of scam messages and text signals | Planned |
| Phase 5 — Fraud network analysis | Relationships among accounts, devices, merchants and beneficiaries | Planned |
| Phase 6 — Explainability | Model explanations and analyst-facing evidence | Planned |
| Phase 7 — Unified risk engine MVP | Combine rule and XGBoost signals behind a consistent risk response; NLP and network signals remain future work | MVP included |
| Phase 8 — Frontend | React analyst/customer interface, role-aware navigation, transactions, alerts, analytics and model prediction (see `frontend/README.md`) | Included |

Phases are milestones within this single repository, not separate applications. The transaction-analysis endpoint now stores each user-submitted transaction, evaluates it with the Phase 2 XGBoost artifact when available, combines that signal with transparent rules, persists the assessment, and raises medium/high alerts. The separate `/api/ml/predict` endpoint remains available for standalone model experiments.

## Repository layout

```text
FraudShield_AI/
├── README.md
├── .env.example
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── api/                 # auth, users, transactions, alerts, ML prediction
│   │   ├── database/            # SQLAlchemy session and DB initialization
│   │   ├── models/              # relational database models
│   │   ├── schemas/             # API request/response schemas
│   │   ├── services/            # auth, transaction service, Phase 1 risk stub
│   │   ├── engine_config/       # configurable rule weights
│   │   └── ml/                  # Phase 2 data, features, training and inference
│   └── tests/                   # Phase 1 API and Phase 2 ML tests
├── data/
│   ├── raw/
│   ├── processed/
│   └── synthetic/               # generated demonstration CSV
├── models/                      # trained model and evaluation metrics
├── frontend/                    # React + Vite + TypeScript console (see frontend/README.md)
├── notebooks/
└── docs/
```

## Requirements

- Python 3.10 or newer recommended
- pip
- Dependencies listed in `backend/requirements.txt`

## Setup

Run commands from the repository root unless a command says otherwise.

### 1. Create and activate a virtual environment

macOS/Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Windows PowerShell:

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
```

### 2. Install backend dependencies

```bash
pip install -r backend/requirements.txt
```

### 3. Configure environment

```bash
cp .env.example backend/.env
```

On Windows, copy `.env.example` to `backend/.env` manually. Review the development defaults and set a new strong `JWT_SECRET_KEY` before any deployment. Never commit `.env` or production secrets.

### 4. Initialize the database

```bash
cd backend
python -m app.database.init_db
```

This initializes the local SQLite database and creates demo accounts as defined by the Phase 1 initializer. Demo credentials are for local testing only; change or remove them before sharing or deploying the project.

### 5. Start the API

From `backend/`:

```bash
uvicorn app.main:app --reload --port 8000
```

Open:

- API health: http://localhost:8000/api/health
- Swagger documentation: http://localhost:8000/docs

## Phase 2 — Generate data and train the baseline

Keep the terminal in `backend/` for these commands.

Generate 30,000 reproducible synthetic transaction rows:

```bash
python -m app.ml.synthetic_data --rows 30000
```

Train and evaluate the XGBoost baseline:

```bash
python -m app.ml.train_model
```

The default paths are relative to `backend/`:

- Dataset: `../data/synthetic/transactions.csv`
- Model artifact: `../models/xgboost_phase2.joblib`
- Metrics: `../models/phase2_metrics.json`

The model training script uses a stratified train/test split and reports precision, recall, F1, ROC-AUC, PR-AUC, a confusion matrix and a classification report. The saved model includes its preprocessing pipeline and decision threshold.

## API overview

The Phase 1 endpoints include authentication, transaction analysis/listing, alerts and user profile routes. The exact request/response schemas are documented in Swagger at `/docs` when the server is running.

Phase 2 adds an authenticated experimental prediction endpoint:

`POST /api/ml/predict`

Example JSON body:

```json
{
  "amount": 1250.50,
  "transaction_type": "transfer",
  "device_type": "mobile",
  "location": "unknown",
  "hour": 2,
  "day_of_week": 6,
  "is_weekend": 1,
  "is_new_device": 1,
  "is_new_beneficiary": 1,
  "transaction_velocity": 6,
  "user_avg_amount": 150,
  "user_avg_velocity": 1.2,
  "location_mismatch": 1
}
```

Send a valid bearer token in the `Authorization` header. The endpoint returns a fraud probability, binary model prediction, threshold and model version. This standalone endpoint does **not** create a transaction record. The main `/api/transactions/analyze` workflow uses the model artifact plus rule signals when the artifact is available.

## Synthetic demo data

The bundled `data/synthetic/transactions.csv` contains synthetic examples with generated labels. Import them into the separate demo table (not the real customer transaction table):

```bash
cd backend
python scripts/seed_demo_transactions.py
```

The import is idempotent. To replace the existing synthetic demo rows, use `python scripts/seed_demo_transactions.py --replace`. Analyst-only endpoints are available at `/api/demo/summary` and `/api/demo/transactions`. Customer transaction records remain associated with the authenticated account; a customer cannot select another user ID.

## Tests

From `backend/`:

```bash
pytest tests/ -v
```

The suite contains Phase 1 API tests and Phase 2 ML tests. Install development dependencies with `pip install -r requirements-dev.txt` from `backend/` first. If a test fails, use the traceback as the source of truth; do not assume a historical test count guarantees the current environment will pass.

## Current limitations and next engineering steps

- Synthetic labels and patterns are simulated; validate with a suitable public, properly licensed real-world dataset before making claims about model performance.
- The XGBoost artifact is trained on synthetic data and is experimental. The integrated transaction score uses the higher of the model probability (scaled to 0–100) and the transparent rule score, so a low experimental model probability cannot cancel a strong rule warning.
- Review model threshold selection, calibration, data leakage, temporal validation and class-imbalance handling before any real-world evaluation.
- Add calibrated model thresholds and production-grade model-loading lifecycle management.
- The frontend is a functional prototype, but still needs full browser-level acceptance testing and deployment hardening.
- This is not production-ready financial software; security, privacy, monitoring, auditability and regulatory requirements need substantial work.

## Development principle

Keep all future work in this repository. Add new phase capabilities as modules and tests, update this README, and preserve backward compatibility of existing APIs unless a documented migration is introduced.


## Running the full stack (backend + frontend)

Two terminals, from the repository root.

Terminal 1, backend:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m app.database.init_db                         # first run only: tables + demo users
uvicorn app.main:app --reload --port 8000
```

Terminal 2, frontend:

```bash
cd frontend
cp .env.example .env                                   # Windows: copy .env.example .env
npm install
npm run dev
```

Open http://localhost:5173 and sign in as `analyst@fraudshield.demo` / `demo1234`. For sample data, run `python scripts/seed_demo_transactions.py` from `backend/`. This imports the bundled CSV into the separate `demo_transactions` table; it does not create customer transactions or fraud alerts. Use `--replace` to reload the synthetic dataset. Analyst dashboards show these synthetic figures in a separately labelled panel. Customer registrations are public and create customer-role accounts; customers can only see their own transactions and alerts. Dashboard transaction/alert data auto-refreshes every five seconds while the tab is visible. This is user-submitted transaction data, not a live bank-account feed or bank API integration.


See [`docs/COMPLETION_NOTES.md`](docs/COMPLETION_NOTES.md) for the implementation handoff, validation notes and local run commands.
