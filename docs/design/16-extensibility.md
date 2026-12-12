# 16 · Extensibility & Future Modules

This is the starting phase. This chapter shows **how the structure absorbs new features and new "dimensions"** without rewrites.

## 16.1 Extension points built into the design

| Extension point | Mechanism | Example |
|---|---|---|
| **New voucher type** | Row in `voucher_types` with a `base_kind`. The posting engine dispatches on base_kind. | "Export Invoice", "Job Work Out", "Scrap Sale" |
| **New base kind** (new posting behaviour) | Implement `PostingStrategy` interface + register | Production, Payroll journal |
| **Custom fields** | `custom_field_definitions` + `custom_fields jsonb` on entities, validated server‑side, shown in forms, print and reports | "Vehicle no." on sales, "Batch purity %" on items |
| **New analytic dimension** | Add a dimension table + FK column (nullable) on `voucher_lines`/`voucher_items`/`ledger_entries` + register in the semantic layer | Cost centre (exists), Branch, Project, Salesperson, Vehicle |
| **New report** | `report_definitions` row (dataset + definition) or code‑defined dataset | "Grade‑wise margin by state" |
| **New setting** | `setting_definitions` row with a JSON schema → generic settings UI renders it | New rounding mode |
| **New integration** | Implement an adapter interface + `integrations.provider` value | New GSP, new bank |
| **New module** | New NestJS module with its own tables, public interface and events. It subscribes to existing events. | Payroll, Share Market |
| **Feature gating** | `feature_flags` + `subscriptions.features` | Roll AI to 10% of firms |
| **Industry packs** | Seed templates (CoA, voucher types, custom fields, reports) | Pharma (batch/expiry), Textile (meters/rolls) |

## 16.2 Adding a "dimension" — worked example: Branch / Multi‑location

1. Create `branches (id, firm_id, name, gstin NULL, state_id, address_id)`. A branch can have its own GSTIN (a distinct GST registration).
2. Add nullable `branch_id` to `vouchers`, `ledger_entries`, `stock_movements` and `godowns` (expand step, no downtime).
3. Backfill existing rows with the default branch (migrate step).
4. Add `branch_id` to the relevant indexes and projections (`account_balances_daily` gains branch in its key via a new projection version, rebuilt from the ledger).
5. Register `branch` as a dimension in the semantic layer, so every analytics screen gets a "Group by branch" option automatically.
6. Add an ABAC rule type `allowed_branches` in `member_restrictions`.
7. Number series can be per branch (`number_series.branch_id`).

No existing table is redesigned. Projections are rebuilt because they are derived data.

## 16.3 Planned modules and where they plug in

| Module (legacy menu) | New tables | Hooks into |
|---|---|---|
| **Journal / Contra / Notes** | none (voucher types) | Posting strategies |
| **Trial Balance, Trading Account, Stock Statements** | none (reports) | Semantic layer |
| **Production / Process** | `production_orders`, `production_batches`, `bom` (exists), `work_centers` | `production` base kind: consumes and produces stock, cost roll‑up into `product_cost_snapshots` |
| **Job Work** | `job_work_orders`, challan types (`job_out`, `job_in`), ITC‑04 report | voucher_links, stock movements at third‑party godowns |
| **Payroll** | `employees`, `salary_structures`, `pay_runs`, `payslips`, `statutory (PF/ESI/PT/TDS‑192)` | Posts a summary journal voucher per pay run |
| **TCS** | `tcs_sections`, `tcs_collections` | Charge type `tcs` in `voucher_charges` |
| **Multi‑currency** | `currencies`, `exchange_rates` | Columns already on `vouchers` (currency, exchange_rate) |
| **Batches & expiry** | `batches` | `batch_id` already reserved on items and movements |
| **Approvals / workflow** | `approval_policies`, `approval_requests` | Voucher status `pending_approval` (add to CHECK) |
| **CA practice portal** | `practices`, `practice_clients` | A user with memberships across orgs (already supported) |
| **Share Market** | `securities`, `holdings`, `trades` | Separate module, posts journals for P&L on sale |
| **Messenger** | (reserved in ch. 09) | Entity‑linked chats |

## 16.4 Rules that keep extension safe
1. **Never put business logic in triggers**, except invariants (balance check, audit immutability, row_version). Logic belongs in domain code, where it is testable.
2. **Events are versioned**. Consumers tolerate unknown fields.
3. **APIs are additive**. New optional fields are fine; removing or renaming needs a new version.
4. **Projections are disposable**. Any read model can be dropped and rebuilt from the ledger and movements.
5. **Every module has an owner and a public interface**. Cross‑module joins happen only in the reporting read side (the semantic layer), never in write paths.
6. **Country‑specific logic stays behind interfaces** (`TaxEngine`, `ComplianceDocs`), so a future non‑India expansion adds an implementation rather than editing the core.
