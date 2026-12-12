# 19 · Roadmap, Phases & Risks

## 19.1 Phase 0 — POC (4–6 weeks)

**Goal:** prove the hardest parts end to end: tenancy, posting engine, numbering and keyboard UX.

| Week | Deliverable |
|---|---|
| 1 | Monorepo scaffold (pnpm + Turborepo), CI, Terraform `dev` env, Postgres with RLS, auth (email/password), `packages/money` + `packages/gst` |
| 2 | Tenancy: orgs, firms, FY, members, roles (system roles). Firm creation with CoA template seed. Firm selection screen. |
| 3 | Masters: accounts (+ party profile, addresses), products (basic), states/cities. Account picker with trigram search. |
| 4 | Vouchers: cash payment/receipt (list 04 + form 05), number series, ledger posting, daily balances, audit, outbox, idempotency |
| 5 | Sales invoice (07) with GST (IGST/CGST+SGST), charges, round off, stock out. Ledger report. Dashboard tiles. |
| 6 | Hardening: invariant tests, tenant‑isolation suite, load test with 1M vouchers, demo with real Adton sample data |

**POC exit criteria:** books for the sample firm match the legacy system (trial balance), the save p95 is under 300 ms with 1M vouchers, and the RLS suite is green.

## 19.2 Phase 1 — MVP (months 2–4)
- Bank quick entry (06) with batch API, PDC (basic), statement import (XLS for 2 banks)
- Purchase entry, E‑Way Bill dialog (08, manual data), credit/debit notes
- Reports: Day/Cash/Bank book, Trial Balance, P&L, Balance Sheet, Outstanding + ageing, GSTR‑1/3B JSON export, HSN summary
- Stock Analytics (10) + saved views
- Security settings (users, roles, restrictions), Change Current Date, Appearance, Environment settings
- Print templates (2 default formats) + PDF + Email/WhatsApp share
- **Mobile app v1:** login (OTP/Google/Apple), firm switch, dashboard, cash/bank quick entry, ledger, outstanding, share PDF
- Profit‑Nx / Excel data import for onboarding
- Production readiness: observability, backups, DR runbook, status page

## 19.3 Phase 2 — v1 (months 5–9)
Orders/Quotations/Challans + linking, TDS full (sections, challans, report), Material analysis + Product full view (BOM, cost heads, cost snapshots), bank reconciliation, e‑Invoice + E‑Way Bill API via GSP, Google Drive backup, mobile offline drafts + bill photo attach, remaining analytics (Sales, Purchase, Order, P&L, BS, Ratio, Cash Flow), User Defined Reports, Web Reports sharing, FY close/carry‑forward UI.

## 19.4 Phase 3 — Scale & Intelligence (months 10+)
AI service (bill OCR → draft, bank auto‑categorisation, assistant, anomalies, forecast), ClickHouse analytics via CDC, Production/Process, Payroll, multi‑branch dimension, Messenger, partner API + webhooks, CA practice portal, multi‑language UI, cell architecture rollout.

## 19.5 Team (suggested for MVP)
| Role | Count |
|---|---|
| Tech lead / architect (backend‑heavy) | 1 |
| Backend engineers (TS/Postgres) | 2 |
| Frontend engineer (web, grids) | 1–2 |
| Mobile engineer (React Native) | 1 |
| QA / automation | 1 |
| Domain expert (accountant/CA, part‑time) | 1 |
| Designer (continuing the .pen system) | 0.5 |

## 19.6 Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Accounting correctness bugs | Loss of trust, legal exposure | Pure posting engine, property tests, DB invariants, daily reconciliation jobs, CA review of golden reports |
| Users find the new UI slower than the legacy desktop | Adoption failure | Keyboard parity (F‑keys), grid UX tests with real operators, latency budgets |
| GST rule changes (rates, return formats) | Compliance gaps | Rates and sections are effective‑dated data. The tax engine sits behind an interface. A compliance calendar is owned by the domain expert. |
| Data migration from legacy | Onboarding friction | Dedicated importer, trial‑balance tie‑out report, assisted migration service |
| Over‑engineering early | Slow delivery | Modular monolith, managed services, phased scaling stages (ch. 13); cells and ClickHouse only when triggers are hit |
| Mobile offline conflicts | Duplicate or lost entries | Drafts only offline, idempotent push, server‑side posting |
| Provider outages (NIC/GSP) | Invoices blocked | Async queue, circuit breaker, invoice saved independently of EWB/IRN |
| AI errors or prompt injection | Wrong books | Draft‑only AI, human posting, scoped tools, eval sets |
| Data residency or privacy breach | Legal | India region, encryption, RLS, audits, DPDP processes |

## 19.7 Open questions (need product decisions)
1. **Pricing unit:** per organization, per firm or per user? This affects the `subscriptions` limits.
2. **Delete policy for posted vouchers:** default "cancel only", or allow delete with an audit trail, as the legacy system did?
3. **Revision strategy default:** replace the posting batch (simpler) vs reversal entries (stricter audit)?
4. **Godowns:** single godown in MVP, or multi‑godown from day one? (The schema supports both; this is a UI decision.)
5. **Which GSP** for e‑Invoice/E‑Way Bill (cost, SLA, sandbox quality)?
6. **Excise / Service Tax:** import legacy data at all, or attach PDFs only?
7. **Mobile scope:** should sales invoices be fully creatable on mobile in MVP?
8. **Self‑hosted / on‑prem demand:** do any customers need it? (It would change deployment packaging, not the design.)
