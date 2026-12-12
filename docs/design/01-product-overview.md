# 01 · Product Overview

## 1.1 What we are building

This is a **multi‑firm business accounting & ERP platform** for Indian small and medium businesses: traders, manufacturers and their accountants. It modernises a legacy desktop ERP (Profit‑Nx, seen in the reference photos). We keep what users depend on, such as keyboard speed, F‑key shortcuts, voucher‑centric books and GST compliance. Around that we build a modern, cloud‑native, mobile‑ready product.

The design tagline on the login screen states the core promise:

> *"Manage accounts for all your firms in one place."*

And the firm‑selection screen sets the most important structural rule:

> *"Every firm has the same modules — each keeps its own books."*

## 1.2 Users & personas

| Persona | Example | Main jobs | Primary device |
|---|---|---|---|
| **Owner / Proprietor** | Owner of *Adton Bleach Chem LLP* | See cash, bank, stock and outstanding at a glance. Switch between their firms. Approve. | Mobile + Web |
| **Accountant / Data‑entry operator** | In‑house accountant | Enter cash, bank, sales and purchase vouchers fast with the keyboard. Import bank statements. | Web (desktop) |
| **Chartered Accountant (CA) / Auditor** | External CA | Read ledgers, the P&L, the Balance Sheet and GST reports. Audit trail. | Web |
| **Sales / Dispatch staff** | Dispatcher | Create invoices and E‑Way Bills, check stock. | Mobile + Web |
| **Admin** | Owner or IT person | Users, rights, settings, backup, integrations. | Web |

## 1.3 Core concepts (domain language)

| Term | Meaning in this product |
|---|---|
| **Organization** | The customer account that holds the subscription or licence (e.g. licence `PN230331026`). It owns one or more firms. |
| **Firm (Company)** | A legal business entity with its own books, GSTIN and financial years, e.g. *Adton Bleach Chem LLP · GSTIN 24ACAFA9729Q1ZV*. |
| **Financial Year (FY)** | 1 April – 31 March (e.g. *FY 2026–27*). Books are kept and closed per FY. |
| **Account (Ledger)** | Any ledger: a party (customer or supplier), a cash book, a bank account, a sales account, a tax account or an expense. |
| **Book** | A cash or bank account used as the "book" of a voucher (Cash, *HDFC Bank C/A No. 9999…*). |
| **Voucher** | Any transaction document: Payment, Receipt, Journal, Sales invoice, Purchase bill, Order, Challan, and so on. It has a series and number, e.g. `C / 66`, `B / 1113`, `AD / 209`. |
| **Product (Item)** | A stock item with HSN, unit, rate and grade, e.g. *Bleaching Earth · Pure Choice (Grade 1)*. |
| **Master** | Reference data: accounts, products, groups, cities, units, etc. |

## 1.4 Module map (from the designed sidebar)

```
TRANSACTIONS     Cash Entry (Quick / Regular) · Bank Entry (Quick / Regular) · Purchase · Sales
                 └─ E-Way Bill · Select Orders / Quotation / Challans · Attach bill image
INSIGHTS         Reports (8): Daily · Ledger · P&L · Balance Sheet · TDS · Service Tax · Order/Challan · GST
                 Analytics (11): Account · Stock (+Material analysis, Product full view) · Sales · Purchase ·
                 Production · Trading · P&L · Balance Sheet · Order · Ratio · Cash Flow
SETUP            Masters: Account Master · Product · Other Master
                 Settings (16): Excise · Change Company · User Defined Reports · Voucher Format Selection ·
                 Change Current Date · Security · Environment · Nx Messenger · Mobile App Setup ·
                 Registration · Appearance · Online Banking · Web Reports · Share Market · Task Plus ·
                 AI Integration Setup
PLATFORM         Login · Firm switcher · Backup to Google Drive · Log out · Search anything (F12)
```

The legacy menu also shows modules that **are not designed yet** but must fit the architecture later: **Process, Production, Payroll, Journal, Trial Balance, Trading Account, Stock Statements, Job Work, VAT, TCS, Auditor's Utility, Online Collection Against Order**. Chapter 16 explains how each one plugs in.

## 1.5 Scope by phase

| Phase | Scope | Goal |
|---|---|---|
| **Phase 0 — POC (4–6 wks)** | Login, firm selection, account and product masters (basic), Cash Entry (list + form), Sales invoice with GST, Ledger report, Dashboard tiles. Web only. | Prove the data model, the posting engine, tenancy and the keyboard UX. |
| **Phase 1 — MVP (3–4 months)** | All TRANSACTIONS screens incl. Bank (quick), Purchase and E‑Way Bill (manual). Reports: Daily, Ledger, P&L, Balance Sheet, GST (GSTR‑1/3B export), Outstanding. Stock Analytics. Users and rights. Mobile app (read‑mostly + quick entries). | First paying firms migrate from the legacy system. |
| **Phase 2 — v1 (months 5–9)** | Orders, Challans, Quotations, Credit/Debit notes, TDS, Material analysis and product cost (BOM), bank statement import and reconciliation, e‑Invoice and E‑Way Bill APIs, print formats, WhatsApp/Email sharing, Google Drive backup, offline mobile drafts. | Feature parity for most users. |
| **Phase 3 — Scale & Intelligence** | AI assistant, OCR bill‑to‑voucher, anomaly detection, cash‑flow forecast, ClickHouse analytics, Production, Payroll, multi‑branch and multi‑godown, CA multi‑client portal. | Differentiation and growth. |

## 1.6 Non‑goals (for now)

- No country other than India (but tax logic is pluggable; see ch. 16).
- No full manufacturing MRP. Production is limited to BOM‑based costing first.
- No marketplace or e‑commerce storefront.
- Excise and Service Tax are **read‑only legacy reports** (pre‑GST periods). There is no new data entry for them.
