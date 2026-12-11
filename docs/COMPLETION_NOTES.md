# FraudShield AI — Completion Notes

## Changes in this handoff

- Kept the existing FastAPI, SQLAlchemy, XGBoost and React/Vite architecture.
- Made `user_id` optional for transaction ingestion. Customer ownership is derived from the authenticated JWT; analyst/admin users may select an existing customer, and invalid target IDs return 404.
- Kept synthetic examples in the dedicated `demo_transactions` table. The importer reads `data/synthetic/transactions.csv` directly and never sends synthetic rows through the real transaction endpoint.
- Made the synthetic import idempotent. Use `--replace` to reload it, and `--count N` to import a smaller sample.
- Added analyst/admin-only endpoints for synthetic transaction rows and dataset summary.
- Added a separately labelled synthetic dataset summary and recent-example table to the analyst overview. Synthetic rows are not mixed into customer transaction charts or customer records.
- Bounded transaction and alert list limits to 1–500.
- Integrated the checked-in Phase 2 XGBoost artifact into `POST /api/transactions/analyze`, alongside transparent risk rules. The final score uses the higher of the two signals so a low experimental model probability cannot suppress a strong rule warning.
- Added a customer-scoped `/api/alerts/mine` endpoint. Customers see only alerts joined to their own transactions; the analyst alert endpoint remains analyst/admin-only.
- Added automatic dashboard and alert refresh every five seconds while the browser tab is visible. Synthetic analyst summary refreshes every 15 seconds.
- Updated transaction detail, alert and settings copy to distinguish the integrated experimental model from future NLP/network components.
- Updated test setup so analyst-only API tests use a true analyst role, added ownership/demo-data tests, added development test dependencies, and modernized Pydantic ORM configuration.
- Updated README and roadmap descriptions.

## Validation performed in the handoff environment

- Python syntax compilation: passed for backend app, scripts and tests.
- Backend test suite: **20 passed** in the handoff environment. This environment did not have `python-jose` or `passlib` installed and network package installation was unavailable. Tests were run with temporary test-only compatibility shims for those two authentication packages; those shims are not part of this project and do not replace the declared dependencies; the XGBoost artifact itself was loaded for model-integration tests. Re-run the suite with the actual packages installed on the target machine.
- Synthetic CSV validation: 3,000 rows with both fraud labels present.
- Importer integration: imported all 3,000 rows, verified repeat execution skips duplicates, and verified `--replace --count 25` leaves exactly 25 rows.
- Synthetic summary SQL query: passed.
- Direct transaction-scoring smoke test: model probability and rule factors persisted; a medium-risk transaction generated one stored alert.
- TypeScript/TSX syntax transpilation: passed for all 52 frontend source files. Full semantic type-check and Vite production build could not run because npm dependencies are not installed and the package registry was unavailable in this environment. Run `npm ci && npm run build` on the target machine.

## Run locally on macOS

### Backend

```bash
cd backend
source ../.venv/bin/activate
pip install -r requirements-dev.txt
python -m app.database.init_db
python scripts/seed_demo_transactions.py
uvicorn app.main:app --reload --port 8000
```

The demo account is `analyst@fraudshield.demo` with password `demo1234` for local development only.

### Frontend (second terminal)

```bash
cd frontend
npm ci
npm run build
npm run dev
```

Open `http://localhost:5173`.

## Remaining limitations

- The XGBoost model was trained on synthetic data and must be treated as experimental. This project does not connect to bank accounts or receive bank transactions automatically; real transaction records are submitted through the application form/API.
- Behavioural modelling, scam-language NLP and fraud-network analysis remain roadmap work. The current combined risk scorer includes only XGBoost and transparent rules.
- The frontend needs a full browser-level acceptance pass on the target machine after `npm ci`.
- This is a research/demo project, not production-ready banking software. Do not use it to approve, block or make decisions about real financial transactions.
