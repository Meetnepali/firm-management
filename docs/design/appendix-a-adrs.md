# Appendix A · Architecture Decision Records (ADRs)

Format: **Context → Decision → Consequences**. Status: *Accepted* unless noted. New decisions are appended as ADR‑0xx; superseded ones are marked, never deleted.

---

### ADR‑001 · Modular monolith over microservices
- **Context:** A small team. Posting touches 5 domains atomically.
- **Decision:** One NestJS deployable with bounded‑context modules and enforced boundaries.
- **Consequences:** Simple transactions and ops. Extraction is possible later (AI, reporting, integrations, documents). Boundary discipline must be enforced by lint rules.

### ADR‑002 · TypeScript across server, web and mobile
- **Context:** Three clients plus shared tax and money logic.
- **Decision:** TypeScript everywhere. Python only for AI/ML.
- **Consequences:** Shared packages and one hiring profile. CPU‑heavy work (PDF, imports) is offloaded to workers.

### ADR‑003 · PostgreSQL as the system of record
- **Context:** Double‑entry needs ACID, constraints and exact decimals. Reporting needs SQL.
- **Decision:** PostgreSQL 16+ (RDS → Aurora → cells/Citus).
- **Consequences:** Strong correctness. Sharding is planned via `firm_id`.

### ADR‑004 · Shared schema multi‑tenancy with `firm_id` + RLS + composite FKs
- **Decision:** See ch. 06.
- **Consequences:** Cheap and scalable. Requires discipline: a CI check that every firm table has RLS, and the isolation test suite.

### ADR‑005 · Ledger entries as the accounting source of truth; balances are projections
- **Consequences:** Reports are always reconcilable. Projections can be rebuilt. A small write overhead.

### ADR‑006 · One generic voucher model configured by `voucher_types.base_kind`
- **Consequences:** New voucher types need no migration. The posting strategy per base_kind is the extension point.

### ADR‑007 · Posted vouchers are immutable; changes create revisions; cancel keeps the number
- **Context:** GST invoice continuity, MCA audit trail rules.
- **Consequences:** More storage (revisions), but full traceability.

### ADR‑008 · UUIDv7 primary keys, client‑generatable
- **Consequences:** Offline drafts, index locality, no ID leaking order counts. IDs are 16 bytes instead of 8.

### ADR‑009 · Gapless voucher numbering allocated at post time via a per‑series row lock
- **Consequences:** Correct GST numbering. Contention is limited to a single series.

### ADR‑010 · Transactional outbox for domain events (BullMQ → Kafka later)
- **Consequences:** No lost or phantom events. Consumers must be idempotent.

### ADR‑011 · React (web) + React Native/Expo (mobile)
- **Alternatives:** Flutter, native.
- **Consequences:** Code sharing. Grid‑heavy desktop UX is built specifically for the web.

### ADR‑012 · REST + OpenAPI (not GraphQL) for v1
- **Consequences:** Simpler authz and caching, partner‑friendly. Analytics uses a dedicated semantic query endpoint.

### ADR‑013 · Semantic layer as the only path for ad‑hoc analytics and AI queries
- **Consequences:** Safe, permissioned, indexable queries. Datasets need upfront modelling.

### ADR‑014 · AWS ap‑south‑1 for data residency
- **Consequences:** DPDP alignment. DR goes to ap‑south‑2.

### ADR‑015 · AI may only create drafts or suggestions
- **Consequences:** A human stays accountable for the books. The AI value is speed, not autonomy.

### ADR‑016 · Money as NUMERIC in the DB and strings in the API; decimal.js in code
- **Consequences:** No floating‑point drift. Slight serialisation overhead.

### ADR‑017 (Proposed) · Revision strategy default = replace posting batch; reversal mode optional per firm
- **Status:** Proposed. Pending product decision (ch. 19, Q3).
