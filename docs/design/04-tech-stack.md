# 04 · Technology Stack & Language Choices

The stack was chosen against five constraints:

1. **Three clients** (Web, Android, iOS) with as much shared code as possible.
2. **Financial correctness**: ACID, exact decimals, strict relations.
3. **Large data growth**: billions of ledger rows over the years.
4. **AI later**: vector search, Python ML ecosystem, LLM tool calling.
5. **Small team now**: one language across most of the stack, so hiring is easy and delivery is fast.

## 4.1 Summary table

| Layer | Choice | Why | Alternatives considered |
|---|---|---|---|
| **Backend language** | **TypeScript (Node.js 22 LTS)** | One language across web, mobile and server. Types (DTOs, zod schemas, money utils) are shared through the monorepo. Large hiring pool. Excellent for I/O‑bound APIs. | **Go**: faster and simpler concurrency, but no code sharing with the clients. **Java/Kotlin (Spring)**: very mature for ERP, but slower to iterate and heavier for a small team. **C#/.NET**: same trade‑off as Java. |
| **Backend framework** | **NestJS** (modules, DI, guards, interceptors) | Its module structure fits a **modular monolith** directly. It has first‑class OpenAPI, validation, queues and testing. | Fastify plain (too unstructured at scale), Express (same), tRPC (no public or partner REST API). |
| **API style** | **REST + OpenAPI 3.1** (JSON). Typed client generated for web and mobile. | Works for partners, CA tools and the AI tool layer. Easy to cache and version. | GraphQL: flexible reads, but harder to secure per firm, harder to cache, and the payoff is low for form‑centric screens. It can be added later for analytics. |
| **Validation** | **zod** schemas shared between client and server | One definition gives client form validation, server validation and OpenAPI. | class‑validator (server only). |
| **Database access** | **Drizzle ORM** for CRUD + **raw SQL / Kysely** for reports and posting | Drizzle is close to SQL, typed, and works with partitioned tables, RLS and composite keys. Heavy reports need hand‑written SQL anyway. | Prisma: weak with composite FKs, partitioning, RLS session variables and raw performance. TypeORM: maintenance concerns. |
| **Primary DB** | **PostgreSQL 16+** (AWS RDS → Aurora PostgreSQL) | ACID and constraints for double entry. `NUMERIC` exact money. Partitioning. RLS for tenants. JSONB for flexible settings. `pg_trgm` for search. **`pgvector` for AI.** Path to **Citus** for horizontal sharding. | MySQL: weaker RLS, JSON, partial indexes and extensions. MongoDB: no multi‑document invariants of the kind accounting needs, so rejected. DynamoDB: no ad‑hoc reporting, so rejected. |
| **Cache / queues** | **Redis 7** (ElastiCache): cache, rate limiting, sessions, **BullMQ** jobs | Simple, proven, one dependency. | RabbitMQ (another system to run). SQS (fine; usable later for some jobs). |
| **Event streaming (later)** | **Kafka / Redpanda** (or AWS MSK) via **Debezium CDC** | Needed when analytics, search and AI consumers grow. The outbox pattern makes the switch painless. | Kinesis. |
| **Analytics store (Phase 3)** | **ClickHouse** (or Postgres + Citus columnar until then) | Fast aggregations over billions of ledger and stock rows for the 11 analytics areas. | BigQuery or Snowflake (cost per query, data residency). Druid (operationally heavy). |
| **Search** | Postgres `pg_trgm` + `unaccent` first → **OpenSearch / Meilisearch** later | The account picker searches name, GSTIN, city and PAN. Trigram handles millions of rows per firm easily. | Elastic from day one (too much to operate early). |
| **Object storage** | **AWS S3** (ap‑south‑1) + CloudFront signed URLs | Bill images, PDFs, imports, backups. | — |
| **Web client** | **React 19 + Vite + TanStack Router/Query + Tailwind** | A keyboard‑heavy SPA behind login, so SSR is not needed. TanStack Query handles caching and optimistic updates. | Next.js: good for a marketing site (use it there), but unnecessary for the app shell. Angular: heavier, with no React Native sharing. |
| **Data grids** | **AG Grid (Community → Enterprise)** or TanStack Table + virtualisation | Excel‑like entry grids (bank quick entry, item grid) with keyboard navigation. | Handsontable (licensing). |
| **Mobile** | **React Native + Expo (SDK 52+)**, TypeScript | One codebase for Android and iOS. Shares API client, zod schemas, money and GST logic with the web. OTA updates via EAS. | **Flutter**: excellent UI, but Dart means no code sharing with the web and server. **Native Kotlin + Swift**: two extra codebases. **PWA only**: weak on iOS (push, offline, camera for bill OCR). |
| **Mobile offline store** | **WatermelonDB** (SQLite) or **op‑sqlite + Drizzle** | Offline drafts, cached masters, sync cursors. | Realm (deprecated sync). |
| **Charts** | **ECharts** (web) + **Victory Native / Skia** (mobile) | Good fit for the cost‑vs‑sale and movement charts. | Recharts. |
| **PDF / print** | **HTML templates (Handlebars) → Playwright/Chromium PDF** in a worker; **Typst** as an option later | Supports per‑firm voucher print formats (Voucher Format Selection). | jsPDF (limited). |
| **AI / ML service (Phase 3)** | **Python 3.12 + FastAPI**, LangGraph or a plain tool loop, **Claude** models via an LLM gateway | The Python ecosystem for OCR, forecasting (Prophet, statsforecast) and anomaly detection. Called through internal APIs. | Doing ML in Node (weaker ecosystem). |
| **Infra** | **AWS ap‑south‑1**: ECS Fargate → EKS when needed, RDS/Aurora, ElastiCache, S3, CloudFront, SES, KMS, Secrets Manager. **Terraform**. | Data residency. Managed services keep the ops load small. | GCP Mumbai (also fine). Azure. |
| **CI/CD** | GitHub Actions, Turborepo remote cache, EAS Build for mobile | — | — |
| **Observability** | **OpenTelemetry** → Grafana (Tempo, Loki, Prometheus/Mimir) or Datadog. **Sentry** for errors (web, mobile, server). | Vendor‑neutral instrumentation. | New Relic. |
| **Feature flags** | Unleash (self‑host) or GrowthBook | Per‑firm module rollout (Share Market, Excise, AI). | LaunchDarkly (cost). |

## 4.2 Why one language (TypeScript) matters here

These packages are written **once** and used on web, mobile and server:

```
packages/
  domain-types     → Voucher, Account, Product… types + enums (VoucherKind, DrCr, GstTreatment)
  schemas          → zod schemas (create voucher, account, product…) → API validation + form validation
  money            → Decimal arithmetic (decimal.js), rounding rules, Indian formatting, amount-in-words
  gst              → GSTIN checksum, state codes, place-of-supply → IGST/CGST+SGST decision, HSN rules
  api-client       → generated from OpenAPI, typed hooks (TanStack Query)
  shortcuts        → F-key map, shared between web and (hardware keyboard on) tablets
  i18n             → translation catalogues
```

The tax banner on screen 07 (*"Place of supply Maharashtra → Integrated tax (IGST) will be applied"*) therefore runs the **same function** on the client, for instant feedback, and on the server, for authoritative posting.

## 4.3 Money & number rules (non‑negotiable)

- **Never use floating point for money.** Use `NUMERIC(18,2)` for amounts, `NUMERIC(18,4)` for rates, `NUMERIC(18,3)` for quantities, and `NUMERIC(9,4)` for tax percentages.
- The API carries money as **strings** (`"1197700.00"`), never as JSON numbers.
- Clients and server use `decimal.js` inside `packages/money`.
- Rounding: GST is rounded per line to 2 decimals. Invoice round‑off goes to a configured **Round Off** account (firm setting: nearest ₹1 or ₹0.50).
- Dates: store `DATE` for accounting dates (voucher date carries no time zone) and `TIMESTAMPTZ` for audit timestamps. The business time zone is `Asia/Kolkata`.

## 4.4 Repository layout (monorepo)

```
firm-management/
├─ apps/
│  ├─ api/                 NestJS modular monolith (HTTP + workers in separate processes)
│  ├─ worker/              BullMQ consumers (PDF, imports, projections, integrations)
│  ├─ web/                 React + Vite app
│  ├─ mobile/              Expo React Native app (Android + iOS)
│  ├─ marketing/           Next.js public site (later)
│  └─ ai-service/          Python FastAPI (Phase 3)
├─ packages/               (see 4.2) + ui-tokens (design tokens from the .pen design system)
├─ db/
│  ├─ migrations/          SQL migrations (ordered, reviewed)
│  └─ seeds/               chart-of-accounts templates, states, HSN, TDS sections
├─ infra/                  Terraform
└─ docs/design/            ← this document
```
