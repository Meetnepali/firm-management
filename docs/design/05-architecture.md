# 05 · System Architecture

## 5.1 Architectural style: Modular Monolith → selective services

We start as a **modular monolith**: one deployable API with strict internal module boundaries. Each module is a **bounded context** (Domain‑Driven Design) that owns its tables and exposes a public interface (application services and events). Modules **never** read another module's tables directly.

**Why not microservices from day one?**
- Posting a sales invoice touches vouchers, ledger, stock, tax and outstanding **in one ACID transaction**. Splitting these into services would force distributed transactions (sagas) onto the hardest part of the system.
- A small team gets faster delivery from one deployable, one database and one CI pipeline.
- Boundaries are enforced in code (`eslint-plugin-boundaries`, Nx/Turbo tags). Any module can be **extracted later** once it has a real reason to scale independently: AI, Reporting/Analytics, Integrations, Notifications and Documents (PDF) are the first candidates.

```mermaid
flowchart TB
  subgraph Clients
    W[Web app - React]
    M[Mobile - React Native Android/iOS]
    P[Partners / CA tools - REST]
  end
  CDN[CloudFront CDN + WAF]
  W & M & P --> CDN --> ALB[Load balancer]
  ALB --> API

  subgraph API[API - NestJS Modular Monolith]
    direction TB
    IAM[Identity & Access]
    TEN[Tenancy: Org / Firm / FY]
    MST[Masters: Accounts / Products / Lookups]
    TXN[Transactions: Vouchers]
    LED[Ledger / Accounting Engine]
    INV[Inventory & Costing]
    TAX[Tax & Compliance: GST / TDS / EWB]
    BNK[Banking & Reconciliation]
    RPT[Reporting & Analytics - read side]
    DOC[Documents: Print / PDF / Files]
    SET[Settings & Preferences]
    NTF[Notifications / Messaging]
    INT[Integrations gateway]
  end

  API --> PG[(PostgreSQL primary)]
  API --> RR[(Read replicas)]
  API --> R[(Redis: cache, rate-limit, BullMQ)]
  API --> S3[(S3: files, exports, backups)]
  PG -- outbox --> Q[Event relay → BullMQ / Kafka]
  Q --> WK[Workers: projections, PDF, imports, emails, integrations]
  Q --> AI[AI service - Python, Phase 3]
  Q --> CH[(ClickHouse analytics, Phase 3)]
  WK --> EXT[NIC GST/EWB, Banks, Google Drive, WhatsApp, SMS, Email]
```

## 5.2 Bounded contexts (modules)

| Module | Owns (tables) | Responsibilities | Publishes events |
|---|---|---|---|
| **identity** | users, user_credentials, user_identities, sessions, devices | Login, tokens, MFA, password reset | `user.registered`, `user.logged_in` |
| **tenancy** | organizations, subscriptions, firms, financial_years, firm_members, roles, permissions | Firms, FYs, membership, RBAC, licence | `firm.created`, `fy.closed` |
| **masters** | account_groups, accounts, party_profiles, addresses, products, units, lookups, … | Master data CRUD, search, validation (GSTIN/PAN) | `account.created/updated`, `product.updated` |
| **transactions** | vouchers, voucher_lines, voucher_items, voucher_charges, voucher_links, number_series | Voucher lifecycle: draft → posted → cancelled, numbering, validation | `voucher.posted`, `voucher.revised`, `voucher.cancelled` |
| **ledger** | ledger_entries, opening_balances, account_balances_daily, period_locks | Double‑entry posting, balances, year close | `ledger.posted` |
| **inventory** | stock_movements, stock_balances_daily, godowns, boms, product_cost_snapshots | Stock movements, valuation, costing | `stock.moved`, `cost.recomputed` |
| **tax** | voucher_tax_lines, tds_deductions, eway_bills, einvoices, tax_rates, hsn_codes | GST computation, TDS, E‑Way Bill, e‑Invoice, returns | `ewaybill.generated` |
| **banking** | voucher_payment_details, post_dated_cheques, bank_statement_imports/lines, reconciliation_matches | PDC, statement import, reconciliation | `bank.statement.imported` |
| **reporting** | saved_views, report_definitions, report_shares, *projections* | Read‑optimised queries, exports, analytics | — |
| **documents** | files, attachments, print_templates | Upload, PDF render, share | `document.rendered` |
| **settings** | firm_settings, user_preferences, user_firm_preferences, feature_flags | Typed settings with JSON schema | `settings.changed` |
| **notifications** | notifications, conversations, messages | Email, SMS, WhatsApp, push, in‑app | — |
| **integrations** | integrations, integration_requests, webhooks | Adapters to GSP/NIC, banks, Google Drive, Task Plus | — |
| **audit** (shared kernel) | audit_log, outbox_events, idempotency_keys | Cross‑cutting | — |
| **ai** (Phase 3) | ai_* tables, embeddings | Assistant, OCR, insights | `ai.suggestion.created` |

### Inside a module: Clean / Hexagonal layers

```
modules/transactions/
  domain/          Entities (Voucher, VoucherLine), value objects (Money, VoucherNo, DrCr), domain rules. No framework imports.
  application/     Use cases (CreateVoucher, PostVoucher, CancelVoucher, BatchSaveBankRows), ports (interfaces)
  infrastructure/  Drizzle repositories, SQL, external adapters
  interface/       HTTP controllers, DTOs (zod), event handlers
  index.ts         Public API of the module (the only thing other modules may import)
```

**Dependency rule:** `interface → application → domain`. Infrastructure implements ports defined by application. Business rules (e.g. "Dr must equal Cr", "GST type depends on place of supply") live in **domain** and are unit‑testable with no database.

## 5.3 Key system design principles we follow

| Principle | How it shows up here |
|---|---|
| **Single source of truth** | `ledger_entries` holds the truth for money and `stock_movements` for quantity. Every balance and report is *derived* and can be rebuilt. |
| **Immutability & append‑only** | Posted vouchers are revised, not overwritten. Revisions are stored and ledger rows are reversed and re‑posted. Audit can never be switched off. |
| **Invariants enforced in the database** | CHECK constraints, deferred constraint triggers (sum Dr = sum Cr per voucher), composite FKs that include `firm_id`, unique voucher numbers per series and FY. |
| **Tenant isolation by default** | RLS policies on `firm_id`, set per request (`SET LOCAL app.firm_id`). Defence in depth on top of application checks. |
| **Idempotency** | Every mutating API accepts an `Idempotency-Key`. Mobile retries and offline sync never double‑post. |
| **Optimistic concurrency** | A `version` column on mutable aggregates. `If-Match` / `version` in requests gives "Modified but not saved" conflict handling. |
| **CQRS‑lite** | One write model (normalized). Read models are projections such as daily balances and stock summaries, updated in the same transaction (hot) or asynchronously (heavy). |
| **Transactional outbox** | Events are written in the same DB transaction as the change. A relay publishes them, so no event is ever lost or phantom. |
| **Configuration over code** | Voucher types, number series, print templates, charges, tax rates and chart‑of‑accounts templates are data. A new voucher type needs no migration. |
| **Expand → migrate → contract** | Zero‑downtime schema changes. Mobile apps on old versions keep working (API versioning). |
| **Design for sharding** | `firm_id` is on every business table and in every hot index and composite FK, so Citus distribution by `firm_id` is possible later without remodelling. |
| **Least privilege** | RBAC per firm, scoped API tokens, AI tools run with the calling user's permissions only. |
| **Observability first** | OpenTelemetry trace per request, `firm_id`, `user_id` and `request_id` on every log line. Business metrics (vouchers posted per minute). |
| **12‑Factor** | Stateless API containers, config in env/Secrets Manager, logs to stdout, disposable processes. |

## 5.4 Request lifecycle (posting a sales invoice)

```mermaid
sequenceDiagram
  participant C as Client (web/mobile)
  participant G as API Gateway (Nest guards)
  participant T as transactions.PostVoucher
  participant L as ledger
  participant I as inventory
  participant X as tax
  participant DB as PostgreSQL
  participant O as Outbox relay

  C->>G: POST /v1/firms/{firmId}/vouchers (Idempotency-Key)
  G->>G: AuthN (JWT) → AuthZ (role: sales.create) → SET LOCAL app.firm_id
  G->>T: command
  T->>DB: BEGIN
  T->>X: compute GST (place of supply → IGST 18%)
  T->>DB: lock number_series row → allocate AD/209
  T->>DB: insert vouchers, voucher_items, voucher_charges, voucher_tax_lines
  T->>L: post(voucher) → ledger_entries (Party Dr / Sales Cr / IGST Cr)
  L->>DB: upsert account_balances_daily
  T->>I: move stock (35,000 Kg out)
  I->>DB: insert stock_movements, upsert stock_balances_daily
  T->>DB: insert audit_log, outbox_events(voucher.posted), idempotency_keys
  T->>DB: COMMIT (deferred check: ΣDr = ΣCr)
  T-->>C: 201 {voucherId, voucherNo: "AD/209", version: 1}
  O->>DB: poll / CDC outbox
  O-->>O: publish voucher.posted → PDF render, search index, KPI snapshot, AI
```

## 5.5 Read path

| Need | Served by |
|---|---|
| Lists (cash list, voucher search) | Primary or replica, using indexed queries on `(firm_id, voucher_date)` |
| Balances (dashboard, pickers) | `account_balances_daily` / `stock_balances_daily` + Redis cache (invalidated by events) |
| Financial statements | Group‑tree rollup over `account_balances_daily` (replica) |
| Heavy analytics (Phase 3) | ClickHouse fed by CDC; Postgres projections until then |
| Search (F12) | `search_documents` table (tsvector + trigram) → OpenSearch later |

## 5.6 Deployment units

| Process | Scales by | Notes |
|---|---|---|
| `api` (HTTP) | CPU / RPS | Stateless, ≥ 2 tasks across AZs |
| `worker-default` | Queue depth | Projections, emails, notifications |
| `worker-documents` | Queue depth | Chromium PDF rendering (memory heavy) |
| `worker-integrations` | Queue depth | GST/EWB/bank calls with retry and circuit breakers |
| `outbox-relay` | Single active (leader lock) | Later replaced by Debezium |
| `ai-service` | Separate scaling | Phase 3 |
