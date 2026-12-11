# FraudShield AI — Project Roadmap

This roadmap tracks milestones in one repository.

- [x] Phase 1: API foundation, database schema, authentication, transaction routes and rule-based prototype.
- [x] Phase 2: Synthetic data pipeline, feature engineering, XGBoost baseline, evaluation artifacts and experimental inference API.
- [ ] Phase 3: Behavioural profiling and temporal features.
- [ ] Phase 4: NLP-based scam message analysis.
- [ ] Phase 5: Fraud relationship/network analysis.
- [ ] Phase 6: Explainability and analyst evidence.
- [x] Phase 7 MVP: combined XGBoost + transparent rule scoring, persisted assessments and automatic medium/high alerts. NLP and network signals remain future work.
- [x] Phase 8: React frontend prototype with customer/analyst role-aware pages, transaction analysis, alerts, analytics and experimental ML prediction.

A checked milestone means code/artifacts are present in this repository; it does not imply production readiness or validation on real-world data.

## Current integration work

- [x] Keep synthetic demo transactions in `demo_transactions`, separate from real user-submitted transactions.
- [x] Public customer registration and sign-in, with customer-owned transaction and alert views.
- [x] Integrate experimental XGBoost probability into transaction submission and persist the combined assessment.
- [x] Auto-refresh account transactions and alerts every five seconds while the page is visible.
- [x] Restrict synthetic demo analytics and records to analyst/admin roles.
- [x] Scope customer transaction reads and transaction ownership to the authenticated account.
- [ ] Complete local browser acceptance tests and validate on a supported environment.
- [ ] Deploy with production secrets, database migrations, monitoring and security review.
