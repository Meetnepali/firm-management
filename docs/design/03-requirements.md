# 03 · Requirements

## 3.1 Functional requirements

### Platform
- **FR‑P1** Users sign in with email + password (Phase 0), with mobile OTP and Google/Apple sign‑in for the mobile apps (Phase 1).
- **FR‑P2** A user can belong to many firms, possibly across organizations (e.g. a CA serving many clients), with a different role in each.
- **FR‑P3** Firm switcher. Each firm has its own financial years, settings, numbering and data.
- **FR‑P4** Per‑user **working date** ("Change Current Date"). New vouchers default to it.
- **FR‑P5** Global search (F12) across accounts, products, vouchers, reports and settings.
- **FR‑P6** Backup and export: full firm export (JSON/CSV/Excel), Google Drive backup, Tally/legacy import.
- **FR‑P7** Licence and subscription status, enforced softly (read‑only mode after expiry).

### Masters
- **FR‑M1** Account master with a hierarchical group tree (Assets / Liabilities / Income / Expense → sub‑groups such as Sundry Debtors, Bank Accounts, Duties & Taxes).
- **FR‑M2** Party details: GSTIN (validated with its checksum), PAN, addresses (billing and multiple shipping), contacts, credit days, credit limit, payment terms, TDS applicability.
- **FR‑M3** Products: HSN/SAC, classification (Goods/Service), primary and alternate units (Q1/Q2, e.g. Kg and Bags), GST rate, sale and purchase rates, grades or variants, opening stock per godown.
- **FR‑M4** Other masters: cities, states (with GST state code), units, godowns, transporters, cost centres, and generic lookups.

### Transactions
- **FR‑T1** Cash entry: quick and regular modes, multi‑line, Payment/Receipt, TDS per line, reverse charge flag, bill attachment.
- **FR‑T2** Bank entry: quick grid (one voucher per row), payment mode and instrument, PDC selection, statement import (.xls/.csv/PDF later), reconciliation.
- **FR‑T3** Sales and Purchase: tax invoice, bill of supply, export, and other invoice types. Place of supply decides IGST or CGST+SGST. Additional charges and discounts. Round off. Amount in words. Link to orders, quotations and challans.
- **FR‑T4** E‑Way Bill details on an invoice. Later, generation through the NIC API.
- **FR‑T5** Modify, copy, cancel, delete (drafts only, or per policy), print, and share (PDF via Email/WhatsApp/SMS/app).
- **FR‑T6** Credit notes, debit notes, journal and contra entries, orders, challans, quotations (Phase 2).
- **FR‑T7** Period lock: no edits before a lock date, e.g. after GST is filed.

### Insights
- **FR‑I1** Reports: Day/Cash/Bank book, Ledger, Trial Balance, P&L, Balance Sheet, Outstanding (receivable and payable with ageing), TDS, Order/Challan, GSTR‑1, GSTR‑3B, HSN summary, Service Tax (legacy).
- **FR‑I2** Analytics: 11 analytics areas with Daily/Monthly/Quarterly/Half‑yearly/YTD grain, row and column percentages, group‑by, charts, and saved views.
- **FR‑I3** Stock costing: weighted average (default) and FIFO (later). Landed cost from the BOM and cost heads. Margins.
- **FR‑I4** Every report can be exported (PDF, Excel) and shared as a web link (Web Reports).

## 3.2 Non‑functional requirements

### Scale targets (design for year 3, build for year 1)

| Dimension | Year 1 | Year 3 target | Design headroom |
|---|---|---|---|
| Organizations | 500 | 20,000 | 100,000 |
| Firms | 1,500 | 60,000 | 300,000 |
| Active users (monthly) | 3,000 | 120,000 | — |
| Vouchers / firm / year (median, p99) | 5k, 200k | same | 2M (large traders) |
| Ledger entries / year (all firms) | ~25 M | ~1.2 B | sharding |
| Peak write rate | 20 vouchers/s | 600 vouchers/s | 5k/s |
| Peak read rate (API) | 200 rps | 8k rps | — |
| File attachments | 200 GB | 30 TB | S3 (unbounded) |

(Chapter 13 shows the full growth calculation.)

### Performance SLOs
| Operation | p95 target |
|---|---|
| Account or product search (as you type) | < 120 ms |
| Save voucher (posting + balances) | < 300 ms |
| Open Cash/Bank list (1 day / 1 month) | < 400 ms |
| Ledger report, 1 account, 1 FY | < 800 ms |
| P&L / Balance Sheet for a FY | < 1.5 s (projections) |
| Dashboard load | < 600 ms |
| Mobile cold start to dashboard | < 2.5 s on a mid‑range Android |

### Availability & durability
- **Availability:** 99.9% monthly (Phase 1) → 99.95% (Phase 3).
- **RPO** ≤ 5 minutes (continuous WAL archiving / PITR). **RTO** ≤ 1 hour.
- **Durability:** financial data is never lost. Posted vouchers are immutable and changes are versioned.

### Security & compliance
- **DPDP Act 2023 (India):** personal data stored in India, purpose limitation, consent, and data‑principal rights (export and erase **personal** data; statutory books are retained).
- **Companies Act s.128 / Income‑tax / GST:** books of account kept for **8 years**, with an audit trail (MCA "edit log" rule, effective FY 2023‑24). Every change to a voucher must be logged with who, when and what, and the **log cannot be disabled**.
- **GST:** gapless invoice series per FY (max 16 characters, unique per FY), e‑Invoice (IRN) above the turnover threshold, E‑Way Bill for consignments above ₹50,000.
- Encryption in transit (TLS 1.2+) and at rest (KMS). Field‑level encryption for bank account numbers and PAN where needed.
- OWASP ASVS Level 2 as the baseline.

### Usability
- The keyboard can do everything the mouse can. F‑key parity with the legacy product.
- Indian number formatting (`₹ 11,97,700.00`), amounts in words, `dd/mm/yyyy` dates.
- Multi‑language UI later (Gujarati, Hindi, Marathi). Strings are externalised from day one.
- Mobile works on poor networks, with offline drafts.

### Maintainability
- Module boundaries are enforced in code (lint rules) so the monolith can be split later.
- Every schema change is a reviewed migration. Changes are backward compatible (expand → migrate → contract).
- Test coverage of the accounting engine is at least 90% lines, with invariant tests.
