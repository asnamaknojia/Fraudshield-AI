# FraudShield AI — Frontend

React + TypeScript analyst/customer console for the FraudShield FastAPI backend. Every number on screen comes from the live API; where the API doesn't expose something, the UI says so instead of inventing it.

## Stack

React 18, Vite 5, TypeScript (strict), Tailwind CSS 3, React Router 6, Recharts, Lucide icons, Axios, React Hook Form and Zod.

## Prerequisites

Node.js 18 or newer (tested on 22), npm, and the backend running on `http://127.0.0.1:8000` (see the root README).

## Install and run

```bash
cd frontend
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

Production build and local preview:

```bash
npm run build               # type-checks, then builds to dist/
npm run preview
```

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Backend base URL, no trailing slash |
| `VITE_ANALYTICS_WINDOW` | `500` | How many recent transactions/alerts the dashboards load and aggregate |

The backend must allow the frontend origin in `CORS_ORIGINS`. The default now includes both `http://localhost:5173` and `http://127.0.0.1:5173`.

## Demo data

A fresh database has no transactions. With the backend running:

```bash
cd backend
python -m app.database.init_db                    # demo users, password demo1234
python scripts/seed_demo_transactions.py          # ~60+ transactions scored via the API
```

Sign in as `analyst@fraudshield.demo` (sees everything) or `customer@fraudshield.demo` (sees own data only). You can also create transactions from **Transactions → Analyze transaction**.

## Structure

```text
src/
├── components/
│   ├── common/      Button, Card, Badges, Modal/ConfirmDialog, Field/Toggle, Pagination, RiskRail, States (skeleton/empty/error/unavailable)
│   ├── layout/      AppLayout, Sidebar, Topbar, route guards, nav config
│   ├── charts/      theme-aware Recharts helpers
│   ├── tables/      TransactionTable
│   └── dashboard/   KpiCard
├── context/         AuthContext (JWT session), ThemeContext
├── hooks/           useAsync (abortable requests), useMonitoringData, useDebounce
├── pages/           auth, dashboard, transactions, alerts, ai-detection, analytics, users, settings, errors
├── services/        apiClient (Axios + interceptors + error normalisation) and one module per API area
├── types/api.ts     Zod schemas mirroring the backend's Pydantic models
└── utils/           formatting, JWT claim reading, risk bands, client-side aggregations
```

## How it talks to the backend

- **Auth**: `POST /api/auth/login` returns only a bearer token. The app reads the token's `sub` and `role` claims (it does not verify them; the server does) and loads name and email from `GET /api/users/{sub}/profile`. The token is kept in `sessionStorage`, attached by an Axios interceptor, and never rendered or logged. A 401 from any endpoint, or reaching the token's `exp`, ends the session.
- **Validation**: every response is parsed with Zod. A contract change shows a clear error rather than a broken screen.
- **Cancellation**: page-level requests use `AbortController` and are cancelled on navigation.
- **Roles**: navigation and routes mirror the backend guards. Fraud alerts and Users are analyst/admin only; customers see a forbidden screen if they navigate there directly.
- **Registration** always creates a `customer` account.

## Pages

| Page | Endpoints | Notes |
|---|---|---|
| Overview | `GET /api/transactions`, `GET /api/alerts` | KPIs and charts aggregated client-side over the loaded window. Customers get KPIs from their own transactions. |
| Transactions | `GET /api/transactions`, `POST /api/transactions/analyze` | ID search, type / alert-level / date filters, amount sort, pagination, and a form that records and scores a transaction. |
| Transaction detail | `GET /api/transactions/{id}`, `GET /api/transactions/{id}/assessments` | Rule-engine score, factors, component scores, recommended action. |
| Fraud alerts | `GET /api/alerts` + assessments | Severity tabs, status filter, search, detail with linked score and action. |
| AI detection | `POST /api/ml/predict` | Form matches the model's feature schema; result shows probability against the model threshold. Labelled experimental. |
| Analytics | transactions, alerts, `GET /api/ml/metrics` | Live patterns plus offline model metrics (clearly labelled as test-set results). |
| Users | transactions, `GET /api/users/{id}/profile` | Customer list derived from transactions; profile lookup by ID. |
| Settings | profile, `GET /api/health`, `/openapi.json` | Profile, session info, theme (saved in this browser), backend status and version. |

## Backend changes made for the frontend

All additive; no existing request or response field was changed or removed, and all original tests still pass.

1. `GET /api/ml/metrics` (authenticated, read-only) serves `models/phase2_metrics.json`, returning 404 if the model hasn't been trained.
2. `GET /api/transactions/{id}/assessments` returns the stored risk-assessment history for a transaction, with the same ownership rules as `GET /api/transactions/{id}`. Without it, a transaction's score was only visible at the moment it was submitted.
3. `FraudAlertOut` gains `risk_assessment_id`, so an alert can show the exact score and recommended action that raised it.
4. Default `CORS_ORIGINS` now also includes `http://127.0.0.1:5173`.
5. `backend/scripts/seed_demo_transactions.py` (opt-in demo data via the public API) and `backend/tests/test_frontend_support.py` (3 tests).

## Backend limitations the UI works around

| Limitation | Effect in the UI | Backend support that would fix it |
|---|---|---|
| `GET /api/transactions` and `/api/alerts` accept only `limit` | Filtering, sorting and pagination are client-side over the latest `VITE_ANALYTICS_WINDOW` records; older records are reachable only by ID | `offset`/cursor plus server-side filters (type, date range, risk, status) |
| No aggregate analytics endpoint | Statistics are computed from the loaded window, and labelled that way | `GET /api/analytics` (planned in the roadmap) |
| Transaction list has no risk score, device type or status | Table shows alert level (analysts) and risk signals; exact score lives on the detail page | Include latest `final_risk_score`/`risk_category` in `TransactionOut` |
| Alerts are analyst/admin only, and only MEDIUM/HIGH are created | Customers can't see flag-based KPIs; the "Low" alert tab is always empty; there is no "critical" tier | A customer-scoped alert view; a CRITICAL severity if wanted |
| No endpoint to review or close alerts | Alert status is read-only | `PATCH /api/alerts/{id}` with status transitions and an audit trail |
| `POST /api/ml/predict` returns no risk level or recommended action | Those fields show "Not returned by this endpoint" | Map model probability to a category and action server-side |
| No user-list, search or "me" endpoint; profile has no role | Users page is derived from transactions and looks up by ID; role comes from the JWT | `GET /api/users` (admin) with search, `GET /api/users/me` |
| No profile or password update endpoints | Settings shows profile read-only | `PATCH /api/users/me`, password change |
| Behavioural averages are never recomputed after transactions | The "amount far exceeds average" rule rarely fires for new users, so large transfers can score LOW | Phase 3 behaviour-profile updates |
| `POST /api/auth/register` accepts a `role` field from the client | The frontend always sends `customer`, but the API itself would let anyone self-register as admin | Ignore `role` on public registration; provision staff roles separately |
| No refresh tokens | Sessions end at the JWT expiry (60 min by default) and require signing in again | Refresh-token flow |


## Data separation

The customer transaction pages use `/api/transactions` and show only the authenticated customer's records. Analyst/admin pages can also access the separately labelled synthetic dataset through `/api/demo/summary` and `/api/demo/transactions`. Synthetic rows are never mixed into the real customer transaction table. The Phase 2 model prediction page evaluates hypothetical inputs and does not save a transaction.
