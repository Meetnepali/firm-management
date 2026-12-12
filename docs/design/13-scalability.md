# 13 · Scalability, Performance & Data Growth

## 13.1 Growth estimate

Assumptions (year 3): **60,000 firms**, median 5,000 vouchers per firm per year, with a long tail (p99 200k). The average voucher produces about 3.5 ledger rows, 1.5 item rows and 1.2 stock rows.

| Table | Rows / year (Y3) | Avg row size (incl. index) | Size / year |
|---|---|---|---|
| vouchers | ~450 M* | ~600 B | ~270 GB |
| voucher_lines + items + charges | ~1.2 B | ~350 B | ~420 GB |
| ledger_entries | ~1.6 B | ~250 B | ~400 GB |
| stock_movements | ~500 M | ~220 B | ~110 GB |
| account_balances_daily | ~400 M | ~120 B | ~50 GB |
| audit_log + revisions | ~1 B | ~500 B (JSON) | ~500 GB → archive |
| **Total hot OLTP / year** | | | **~1.3–1.8 TB** |

\*The mean is above the median because of heavy traders: 60k × ~7.5k average.

Books must be kept for 8 years, so total data reaches **10+ TB** without tiering. This is why:
1. we **partition** now,
2. we keep **only the current and previous 2 FYs hot**, while older FYs live on cheaper storage or shards (they are still queryable, just slower), and
3. we design for **horizontal sharding by `firm_id`**.

## 13.2 Scaling stages

| Stage | Trigger | Setup |
|---|---|---|
| **S1 — Single primary** (Y1) | < 1 TB, < 2k write TPS | RDS PostgreSQL Multi‑AZ (e.g. db.r7g.xlarge) + 1 read replica. Hash partitions by `firm_id`. PgBouncer. Redis. |
| **S2 — Aurora + replicas** (Y2) | Replica lag‑tolerant reads grow | Aurora PostgreSQL, up to 15 readers. Reports and analytics are routed to readers. Projections are moved to async workers. |
| **S3 — Shard by firm** (Y3+) | > 5 TB or write saturation | **Citus** (self‑managed, or Azure Cosmos DB for PostgreSQL if we move) **or** an app‑level **cell architecture**: N independent Postgres clusters with `organizations.cell_id` routing. All firms of one org live in the same cell. |
| **S4 — Analytics offload** (Phase 3) | Analytics queries hurt OLTP | CDC (Debezium) → Kafka → **ClickHouse**. The analytics API reads ClickHouse. |

**Recommended sharding path: cells.** Cells are simple, give tenant isolation and a blast‑radius limit, and allow per‑region data residency. Because every query is already firm‑scoped and FKs are composite with `firm_id`, moving a firm between cells is a logical copy of rows `WHERE firm_id = X`. A **"firm move" tool** is built and tested before it is needed.

```mermaid
flowchart LR
  R[Router: org → cell lookup, cached] --> C1[(Cell 1: PG cluster)]
  R --> C2[(Cell 2: PG cluster)]
  R --> C3[(Cell N…)]
  G[(Global DB: users, orgs, cells, subscriptions, reference data)] --- R
```
A global DB holds identity, organizations, the cell map and reference data. Business data lives in cells.

## 13.3 Indexing strategy (core)

| Query | Index |
|---|---|
| Voucher list by date | `vouchers (firm_id, voucher_date DESC, base_kind) INCLUDE (voucher_no, grand_total, status)` |
| Book view | `vouchers (firm_id, book_account_id, voucher_date)` |
| Party history | `vouchers (firm_id, party_account_id, voucher_date)` |
| Ledger report | `ledger_entries (firm_id, account_id, entry_date, id)` |
| Day book | `ledger_entries (firm_id, entry_date)` |
| Stock by product | `stock_movements (firm_id, product_id, movement_date)` |
| Account picker | GIN `gin_trgm_ops` on `accounts.name`; btree on `(firm_id, gstin)`, `(firm_id, pan)` |
| Drafts | partial `WHERE status = 'draft'` |
| Outbox relay | partial `outbox_events (occurred_at) WHERE published_at IS NULL` |

Rules: every index starts with `firm_id`. Use `INCLUDE` for covering list queries. Watch `pg_stat_statements` weekly. Every report query must pass `EXPLAIN` review before merge.

## 13.4 Caching

| Cache | Key | TTL / invalidation |
|---|---|---|
| Firm membership + permissions | `perm:{userId}:{firmId}` | 5 min + bust on role change |
| Dashboard payload | `dash:{firmId}:{date}` | Bust on `voucher.posted` for the firm |
| Account / book balances | `bal:{firmId}:{accountId}:{date}` | Bust on posting to that account |
| Reference data (states, HSN, TDS) | `ref:*` | 24 h + CDN |
| Next number preview | none (always live) | — |
| Report results (heavy) | `rpt:{firmId}:{hash(params)}:{firmDataVersion}` | Key includes the firm's data version, so it is self‑invalidating |

`firmDataVersion` is a per‑firm counter that increments on each posting. Cache keys include it, so stale data is impossible without explicit invalidation.

## 13.5 Hot‑spot & concurrency considerations

- **Number series row** is locked per series, which serialises posts within one series of one firm. Even a 50‑operator firm sees fewer than 5 posts per second per series, which is fine. For extreme cases, offer per‑operator sub‑series (e.g. `AD1/`, `AD2/`).
- **Daily balance rows** (e.g. Cash on the current day) take an upsert lock contention per firm and account. This is acceptable for an SMB. If needed, switch hot accounts to **async aggregation** (event → worker) with a "pending" adjustment read from un‑aggregated ledger rows.
- **Long reports** run with `statement_timeout = 30s` on replicas. Anything larger becomes an async export job.
- **Bulk imports** use `COPY` into staging tables, validate, then post in batches of 500 vouchers per transaction.

## 13.6 Performance budget per screen (server side)

| Screen | Queries | Budget |
|---|---|---|
| Dashboard | 1 composite query + cache | 150 ms |
| Cash list (1 day) | 1 list + 1 aggregate | 120 ms |
| Account picker keystroke | 1 trigram query (LIMIT 20) | 40 ms |
| Save sales invoice | ~12 statements in 1 txn | 150 ms |
| Ledger (1 account, 1 FY, 2k rows) | 1 window query | 300 ms |
| P&L FY | rollup over monthly balances | 400 ms |

## 13.7 Data lifecycle & archival

| Data | Hot (Postgres primary) | Warm | Cold |
|---|---|---|---|
| Vouchers / ledger | Current FY + 2 previous | Older FYs on a separate tablespace or shard | — (books stay queryable for 8 years) |
| audit_log, revisions | 13 months | Parquet in S3 + Athena | Glacier after 8 years, then purge |
| outbox_events | 7 days after published | — | drop partitions |
| login_attempts | 90 days | — | drop |
| Files | S3 Standard | S3 IA after 90 days | Glacier IR after 2 years |
