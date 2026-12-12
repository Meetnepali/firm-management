# 09 · Data Model — Insights, Platform Services & AI

## 9.1 Reports & analytics

```mermaid
erDiagram
  FIRMS ||--o{ SAVED_VIEWS : has
  USERS ||--o{ SAVED_VIEWS : owns
  REPORT_DEFINITIONS ||--o{ SAVED_VIEWS : "based on"
  REPORT_DEFINITIONS ||--o{ REPORT_SHARES : shared
  FIRMS ||--o{ EXPORT_JOBS : runs
  FIRMS ||--o{ FIRM_KPI_SNAPSHOTS : caches
```

| Table | Columns | Purpose |
|---|---|---|
| `report_definitions` | id, firm_id NULL (NULL = system), code (`ledger`, `pnl`, `stock_analytics`…), name, category (`report/analytics/user_defined`), dataset (semantic‑layer dataset name), definition jsonb (columns, filters, grouping, measures), shortcut (`Shift+L`), is_system | The 8 reports, 11 analytics and **User Defined Reports** |
| `saved_views` | id, firm_id, user_id NULL (NULL = shared to the firm), report_definition_id, name, params jsonb (`{"data_type":"daily","from":"2026-11-16","report_type":["opening","closing"],"group_by":"product_group","stock_unit":1}`), is_default | "Saved report · Choose a saved view · Save view F2" |
| `report_shares` | id, firm_id, report_definition_id, params jsonb, token_hash, expires_at, created_by, view_count | **Web Reports** (signed public links) |
| `export_jobs` | id, firm_id, user_id, kind (`report_pdf/report_xlsx/firm_backup/gstr1_json`), params, status, file_id, error, started_at, finished_at | Async heavy exports |
| `import_jobs` | id, firm_id, kind (`vouchers_xls/accounts_xls/tally_xml/legacy_profitnx/bank_statement`), file_id, status, summary jsonb, error_file_id | Import on screen 04 and data migration |
| `firm_kpi_snapshots` | firm_id, as_of, cash, bank, sales_fy, purchase_fy, stock_value, receivable, payable, net_balance | Firm Selection cards + Dashboard tiles (refreshed on `voucher.posted`) |

### Analytics projections (Postgres in Phase 1–2, ClickHouse in Phase 3)

| Projection | Grain | Feeds |
|---|---|---|
| `account_balances_daily` / `_monthly` | firm × account × day/month | P&L, Balance Sheet, Trial Balance, Account Analytics, Ratio, Cash Flow |
| `stock_balances_daily` | firm × product × godown × day | Stock Analytics |
| `stock_monthly_summary` | firm × product × month (opening, produced, sold, closing, avg cost, sale rate) | 10c monthly movement table |
| `sales_product_party_monthly` | firm × product × party × month (qty, value, avg rate) | Sales Analytics, Top customers (10c) |
| `purchase_product_party_monthly` | same for purchases | Purchase Analytics |
| `order_fulfilment_summary` | firm × order (ordered, delivered, invoiced, pending) | Order Analytics, Order/Challan reports |
| `product_cost_snapshots` | firm × product × month | Material analysis, cost vs sale rate |

All projections are **rebuildable** from `ledger_entries`, `stock_movements` and `voucher_items`. Each one has a `projection_checkpoints` row `(projection_name, firm_id, last_event_id, rebuilt_at)`.

### Semantic layer (important for user‑defined reports and AI)
The `packages/semantic` module defines **datasets**, **dimensions** and **measures** in code:

```yaml
dataset: sales_lines
source: voucher_items ⨝ vouchers (base_kind = 'sales', status = 'posted')
dimensions: [voucher_date(day|month|quarter|half|fy), party, party_city, party_state, product, product_group, grade, godown, hsn]
measures:
  qty:            sum(qty)
  taxable_value:  sum(amount)
  tax:            sum(tax_amount)
  avg_rate:       sum(amount) / nullif(sum(qty),0)
  gross_margin:   sum(amount - qty*cost_rate)
```
The analytics screens, user‑defined reports and (later) the AI assistant all generate queries **only** through this layer. No free SQL is allowed. This keeps queries safe, firm‑scoped and indexable.

## 9.2 Documents & files

| Table | Columns | Notes |
|---|---|---|
| `files` | id, firm_id, storage_key (S3), bucket, mime_type, size_bytes, sha256, original_name, uploaded_by, scan_status (`pending/clean/infected`), created_at | Every binary |
| `attachments` | id, firm_id, file_id, entity_type (`voucher/account/product`), entity_id, label ("Bill image"), sort_order | "Attach bill image" |
| `print_templates` | id, firm_id NULL, voucher_base_kind, name, engine (`handlebars_html`), body text, css text, paper (`A4/A5/thermal_80mm`), version, is_default | Voucher Format Selection |
| `document_shares` | id, firm_id, entity_type, entity_id, channel (`email/whatsapp/sms/app/link`), recipient, file_id, status, sent_at, provider_msg_id | Print · Email · SMS · App |

## 9.3 Notifications & messaging

| Table | Columns |
|---|---|
| `notifications` | id, firm_id, user_id, type (`voucher.cancelled`, `credit_limit_exceeded`, `backup_failed`, `subscription_expiring`), payload jsonb, channels text[], read_at, created_at |
| `notification_preferences` | user_id, firm_id NULL, type, channels |
| `conversations` / `conversation_members` / `messages` | Nx Messenger (Phase 3): internal chat, optionally linked to an entity (`entity_type`, `entity_id`) so a message can point to a voucher |
| `push_deliveries` | Delivery log for Expo/FCM/APNs |

## 9.4 Reliability & platform tables

| Table | Columns | Purpose |
|---|---|---|
| `outbox_events` | id (uuidv7), firm_id, aggregate_type, aggregate_id, event_type (`voucher.posted`), event_version, payload jsonb, occurred_at, published_at NULL | Transactional outbox. Partitioned monthly. |
| `idempotency_keys` | firm_id, key, user_id, request_hash, response_status, response_body jsonb, created_at, expires_at · PK(firm_id, key) | Safe retries (mobile, batch bank save) |
| `audit_log` | id, firm_id, actor_type, actor_id, action, entity_type, entity_id, before jsonb, after jsonb, ip, user_agent, request_id, occurred_at | Append‑only, monthly partitions, 8‑year retention |
| `backup_jobs` | id, firm_id, destination (`google_drive/s3/local_download`), status, file_id, size, started_at, finished_at, error | "Last backup: Never" card |
| `sync_cursors` | device_id, firm_id, entity, last_server_version | Mobile delta sync (ch. 12) |
| `custom_field_definitions` | id, firm_id, entity_type, key, label, data_type, options jsonb, required, show_in_print, sort | Extensibility (ch. 16) |
| `webhooks` / `webhook_deliveries` | Partner integrations (Phase 3) |
| `jobs_schedule` | Scheduled tasks per firm (auto backup, PDC reminders, GST due alerts) |

## 9.5 AI tables (reserved now, used in Phase 3)

| Table | Columns | Purpose |
|---|---|---|
| `ai_settings` | firm_id, enabled, provider, model, data_sharing_level (`none/aggregates/full`), monthly_token_budget | AI Integration Setup screen |
| `ai_conversations` | id, firm_id, user_id, title, created_at | Assistant chats |
| `ai_messages` | id, conversation_id, firm_id, role, content, tool_calls jsonb, tokens_in, tokens_out, latency_ms, created_at | Full trace for audit and cost |
| `ai_tool_invocations` | id, message_id, firm_id, tool_name, args jsonb, result_summary jsonb, permission_checked, status | Which data the AI touched |
| `ai_suggestions` | id, firm_id, kind (`voucher_draft_from_bill`, `bank_line_account`, `narration`, `anomaly`, `forecast`), target_entity_type, target_entity_id, payload jsonb, confidence, status (`pending/accepted/rejected/expired`), decided_by, decided_at | Human‑in‑the‑loop: AI proposes, the user accepts |
| `embeddings` | id, firm_id, entity_type, entity_id, chunk_no, content_hash, embedding **vector(1024)**, model, created_at · HNSW index | Semantic search over narrations, parties, products and help docs (`pgvector`) |
| `ai_feedback` | suggestion_id / message_id, rating, comment | Evaluation loop |

## 9.6 Full relationship map (condensed)

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ FIRMS : owns
  FIRMS ||--o{ FINANCIAL_YEARS : has
  FIRMS ||--o{ ACCOUNTS : has
  FIRMS ||--o{ PRODUCTS : has
  FIRMS ||--o{ VOUCHERS : has
  ACCOUNT_GROUPS ||--o{ ACCOUNTS : groups
  ACCOUNTS ||--o| PARTY_PROFILES : details
  VOUCHER_TYPES ||--o{ VOUCHERS : types
  VOUCHERS ||--o{ VOUCHER_LINES : has
  VOUCHERS ||--o{ VOUCHER_ITEMS : has
  VOUCHERS ||--o{ VOUCHER_CHARGES : has
  VOUCHERS ||--o{ VOUCHER_TAX_LINES : derives
  VOUCHERS ||--o{ LEDGER_ENTRIES : posts
  VOUCHERS ||--o{ STOCK_MOVEMENTS : moves
  VOUCHERS ||--o| EWAY_BILLS : has
  VOUCHERS ||--o{ ATTACHMENTS : has
  ACCOUNTS ||--o{ LEDGER_ENTRIES : receives
  PRODUCTS ||--o{ VOUCHER_ITEMS : in
  PRODUCTS ||--o{ STOCK_MOVEMENTS : in
  PRODUCTS ||--o{ BOMS : has
  LEDGER_ENTRIES }o--|| ACCOUNT_BALANCES_DAILY : aggregates
  STOCK_MOVEMENTS }o--|| STOCK_BALANCES_DAILY : aggregates
  VOUCHERS ||--o{ OUTBOX_EVENTS : emits
  VOUCHERS ||--o{ AUDIT_LOG : audited
  VOUCHERS ||--o{ AI_SUGGESTIONS : "may come from"
```

## 9.7 Table count by phase

| Phase | Tables (approx.) |
|---|---|
| POC | ~30 (identity, tenancy, accounts, products basic, vouchers, lines, items, charges, ledger, balances, number series, audit, outbox, idempotency) |
| MVP | ~55 (+ tax lines, E‑Way Bill, bill‑wise, stock, settings, files, saved views, exports, RBAC detail) |
| v1 | ~75 (+ TDS, PDC, bank import, reconciliation, links, BOM, cost snapshots, print templates, notifications) |
| Phase 3 | ~95 (+ AI, messaging, production, payroll seeds, webhooks) |
