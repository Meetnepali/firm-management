# Firm Management ERP — System Design Document

> **Status:** Draft v0.1 (POC / foundation phase) · **Date:** 28 Nov 2026
> **Source of truth for UI:** `firm-management.pen` (screens 01–11 + navigation states)
> **Reference legacy system:** Profit‑Nx ERP v18 (photos in `WhatsApp Unknown 2026-11-21…/`)

This is the design document for a multi‑firm accounting, inventory and compliance platform for Indian SMEs. It runs on **Web, Android and iOS**. The document is split into chapters so each one can be read, reviewed and updated on its own.

---

## How to read this document

| If you are… | Read first |
|---|---|
| A founder or product owner | 01, 02, 19 |
| A backend engineer | 04, 05, 07–10, 11, 13 |
| A frontend or mobile engineer | 02, 11, 12 |
| A DevOps or SRE engineer | 06, 13, 17 |
| Someone planning AI features | 15, 16 |

## Chapters

| # | Chapter | What it answers |
|---|---|---|
| 01 | [Product Overview](01-product-overview.md) | What we are building, for whom, and the scope of each phase |
| 02 | [Screen Inventory & Data Needs](02-screens-and-data-needs.md) | Every designed screen, the data it reads and writes, and the shortcuts |
| 03 | [Requirements (Functional + Non‑Functional)](03-requirements.md) | Capabilities, scale targets, SLAs, compliance |
| 04 | [Technology Stack & Language Choices](04-tech-stack.md) | Languages, frameworks and databases, with the reasons and the alternatives we rejected |
| 05 | [System Architecture](05-architecture.md) | Modular monolith, bounded contexts, layers, request and event flows |
| 06 | [Multi‑Tenancy, Security & Access Control](06-tenancy-and-security.md) | Organization → Firm → FY model, RLS, authentication, RBAC, audit |
| 07 | [Data Model — Platform & Masters](07-data-model-platform-masters.md) | Identity, tenancy, settings, account and product masters |
| 08 | [Data Model — Transactions, Ledger & Inventory](08-data-model-transactions.md) | Vouchers, ledger postings, stock, GST/TDS, E‑Way Bill, banking |
| 09 | [Data Model — Insights, Platform Services & AI](09-data-model-insights-platform.md) | Reports, analytics projections, audit, outbox, files, AI tables |
| 10 | [Accounting Engine & Business Rules](10-accounting-engine.md) | Double entry, voucher lifecycle, numbering, FY close, worked examples |
| 11 | [API Design](11-api-design.md) | REST conventions, idempotency, pagination, mobile sync, endpoint catalogue |
| 12 | [Clients — Web, Android, iOS](12-clients.md) | Monorepo, shared code, offline mode, keyboard‑first UX |
| 13 | [Scalability, Performance & Data Growth](13-scalability.md) | Growth maths, partitioning, sharding path, caching, OLAP |
| 14 | [Integrations](14-integrations.md) | GST/E‑Way Bill/e‑Invoice, banking, backup, messaging |
| 15 | [AI Readiness](15-ai-readiness.md) | How the design leaves room for AI, the first use cases, guardrails |
| 16 | [Extensibility & Future Modules](16-extensibility.md) | Adding Payroll, Production and new dimensions without rewrites |
| 17 | [Infrastructure, DevOps & Observability](17-infrastructure.md) | Cloud, environments, CI/CD, monitoring, backup and DR |
| 18 | [Testing & Quality Strategy](18-testing.md) | Test pyramid, accounting invariants, performance tests |
| 19 | [Roadmap, Phases & Risks](19-roadmap.md) | POC → MVP → v1 plan, milestones, risks, open questions |
| A | [Architecture Decision Records](appendix-a-adrs.md) | The key decisions, kept in one place |
| B | [Glossary](appendix-b-glossary.md) | Accounting, GST and system terms |

---

## The 12 decisions in one page

1. **Product shape:** one platform with many firms per login. Every firm keeps separate books and the same modules (screen 02).
2. **Backend language:** **TypeScript on Node.js (NestJS)**, built as a **modular monolith**. A **Python** service is added later for AI and ML.
3. **Clients:** **React + Vite (web)** and **React Native + Expo (Android & iOS)** in one **pnpm/Turborepo monorepo**. API types, validation, money maths and business rules are shared.
4. **Primary database:** **PostgreSQL 16+**, because double‑entry accounting needs ACID transactions, strict relations and constraints.
5. **Tenant isolation:** shared schema with `firm_id` on every business row. It is enforced by **Postgres Row‑Level Security** and composite foreign keys. `firm_id` is also the future **shard key** (Citus‑ready).
6. **Ledger as the source of truth:** every voucher posts balanced rows to `ledger_entries` (sum Dr = sum Cr). Reports read from the ledger or from projections built from it. Balances are never "edited".
7. **Posted vouchers are never physically deleted.** They are cancelled or reversed, and every change is versioned and audited. This is required for GST and audit.
8. **One generic voucher model** (header + accounting lines + item lines + charges + tax lines) serves Cash, Bank, Journal, Sales, Purchase, Orders, Challans, Notes and Production. New voucher types are configuration, not new tables.
9. **CQRS‑lite:** writes go to normalized tables. Dashboards and analytics read from **projections** (daily balances, stock summaries), and later from **ClickHouse** through CDC.
10. **Events:** a transactional **outbox** publishes domain events (`voucher.posted`, etc.) to BullMQ, and to Kafka/Redpanda once volume requires it. Integrations, notifications, search and AI all consume these events.
11. **Hosting:** AWS **ap‑south‑1 (Mumbai)** for data residency (DPDP Act 2023), with containers on ECS Fargate, RDS/Aurora PostgreSQL, ElastiCache Redis and S3.
12. **AI‑ready from day one:** clean domain events, a semantic layer over reports, `pgvector`, permission‑scoped tool APIs, and an `ai_*` audit trail. AI **suggests** and the human **posts**.
