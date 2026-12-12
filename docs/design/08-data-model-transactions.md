# 08 · Data Model — Transactions, Ledger & Inventory

This is the heart of the system. One **generic voucher model** covers every transaction screen: Cash, Bank, Sales, Purchase, and later Journal, Contra, Credit/Debit Note, Orders, Challans, Quotations, Production and Stock Journal.

## 8.1 Overview

```mermaid
erDiagram
  VOUCHER_TYPES ||--o{ NUMBER_SERIES : "numbered by"
  FINANCIAL_YEARS ||--o{ NUMBER_SERIES : "per FY"
  VOUCHER_TYPES ||--o{ VOUCHERS : types
  NUMBER_SERIES ||--o{ VOUCHERS : numbers
  ACCOUNTS ||--o{ VOUCHERS : "book / party"
  VOUCHERS ||--o{ VOUCHER_LINES : "accounting lines"
  VOUCHERS ||--o{ VOUCHER_ITEMS : "item lines"
  VOUCHERS ||--o{ VOUCHER_CHARGES : "tax / other charges"
  VOUCHERS ||--o{ VOUCHER_TAX_LINES : "GST breakup"
  VOUCHERS ||--o{ VOUCHER_PAYMENT_DETAILS : "mode / cheque"
  VOUCHERS ||--o{ VOUCHER_REVISIONS : history
  VOUCHERS ||--o{ VOUCHER_LINKS : "source of"
  VOUCHERS ||--o{ LEDGER_ENTRIES : posts
  VOUCHERS ||--o{ STOCK_MOVEMENTS : moves
  VOUCHERS ||--o| EWAY_BILLS : has
  VOUCHERS ||--o| EINVOICES : has
  VOUCHERS ||--o{ TDS_DEDUCTIONS : deducts
  VOUCHERS ||--o{ BILL_ALLOCATIONS : settles
  BILL_REFERENCES ||--o{ BILL_ALLOCATIONS : "settled by"
  ACCOUNTS ||--o{ LEDGER_ENTRIES : "posted to"
  PRODUCTS ||--o{ VOUCHER_ITEMS : sold
  PRODUCTS ||--o{ STOCK_MOVEMENTS : moved
  LEDGER_ENTRIES }o--|| ACCOUNT_BALANCES_DAILY : "rolled into"
  STOCK_MOVEMENTS }o--|| STOCK_BALANCES_DAILY : "rolled into"
```

**Layering inside a voucher**

| Layer | Table | Who writes it | Purpose |
|---|---|---|---|
| Document header | `vouchers` | User (form) | Number, date, type, party, book, status, totals |
| What the user typed | `voucher_lines`, `voucher_items`, `voucher_charges` | User (form) | Exactly what appears on screen and in print |
| Derived tax | `voucher_tax_lines` | Tax engine | GST per rate or HSN, used for returns |
| **Accounting truth** | `ledger_entries` | Posting engine | Balanced Dr/Cr postings. Reports read here. |
| **Quantity truth** | `stock_movements` | Inventory engine | In/out per product and godown |

The form tables can be rebuilt into ledger rows at any time. This is what allows re‑posting after a rule fix.

## 8.2 Voucher configuration

### `voucher_types`
| Column | Type | Notes |
|---|---|---|
| id, firm_id | uuid | |
| code | text | `cash_payment`, `cash_receipt`, `bank_payment`, `bank_receipt`, `sales`, `purchase`, `journal`, `contra`, `credit_note`, `debit_note`, `sales_order`, `purchase_order`, `delivery_challan`, `quotation`, `production`, `stock_journal` |
| base_kind | text | `payment / receipt / journal / contra / sales / purchase / sales_return / purchase_return / order / challan / quotation / production / stock_journal` — **the posting engine dispatches on this** |
| name | text | "Payment", "Tax Invoice" |
| affects_ledger | bool | Orders and quotations: **false** |
| affects_stock | text | `none / in / out / both` (challan = out without ledger) |
| default_book_kind | text | `cash / bank / none` |
| default_print_template_id | uuid | Voucher Format Selection |
| settings | jsonb | e.g. `{ "require_narration": false, "allow_rcm": true, "invoice_types": ["tax_invoice","bill_of_supply","export"] }` |
| is_system, is_active | bool | Firms can add custom types based on a `base_kind` |

### `number_series`
| Column | Type | Notes |
|---|---|---|
| id, firm_id | uuid | |
| voucher_type_id | uuid | |
| financial_year_id | uuid | GST: unique per FY |
| book_account_id | uuid NULL | Separate series per bank book if configured |
| prefix | text | `C`, `B`, `AD` |
| separator | text | ` / ` |
| next_number | bigint | `66` → shown as "Next voucher no. C / 66" |
| padding | int | |
| suffix | text | e.g. `/26-27` |
| numbering_mode | text | `auto / manual / auto_editable` |
| is_default | bool | |

`UNIQUE (firm_id, voucher_type_id, financial_year_id, prefix, book_account_id)`.

## 8.3 Vouchers

### `vouchers` (header)
```sql
CREATE TABLE vouchers (
  id                    uuid        NOT NULL,
  firm_id               uuid        NOT NULL,
  financial_year_id     uuid        NOT NULL,
  voucher_type_id       uuid        NOT NULL,
  base_kind             text        NOT NULL,              -- denormalised for fast filters & partition-friendly queries
  series_id             uuid,
  voucher_number        bigint,                            -- 66 (NULL while draft)
  voucher_no            text,                              -- 'C / 66' (formatted, what prints)
  voucher_date          date        NOT NULL,
  status                text        NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft','posted','cancelled','void')),
  entry_mode            text        NOT NULL DEFAULT 'regular' CHECK (entry_mode IN ('quick','regular','import','api','ai')),
  book_account_id       uuid,                              -- Cash / HDFC C/A (cash & bank vouchers)
  party_account_id      uuid,                              -- Sales/Purchase party
  sales_purchase_account_id uuid,                          -- "Sales A/c"
  invoice_type          text,                              -- tax_invoice / bill_of_supply / export / sez ...
  payment_term          text,                              -- 'debit' (credit sale) / 'cash'
  billing_address_id    uuid,
  shipping_address_id   uuid,
  place_of_supply_state_id int,
  gst_treatment         text,                              -- 'intra' (CGST+SGST) / 'inter' (IGST) / 'exempt' / 'export'
  is_reverse_charge     boolean     NOT NULL DEFAULT false,
  party_ref_no          text,                              -- supplier's bill no. on purchases
  party_ref_date        date,
  due_date              date,
  currency              char(3)     NOT NULL DEFAULT 'INR',
  exchange_rate         numeric(18,6) NOT NULL DEFAULT 1,
  subtotal              numeric(18,2) NOT NULL DEFAULT 0,
  charges_total         numeric(18,2) NOT NULL DEFAULT 0,
  tax_total             numeric(18,2) NOT NULL DEFAULT 0,
  tds_total             numeric(18,2) NOT NULL DEFAULT 0,
  round_off             numeric(18,2) NOT NULL DEFAULT 0,
  grand_total           numeric(18,2) NOT NULL DEFAULT 0,  -- "Bill amount ₹11,97,700.00"
  narration             text,
  cancel_reason         text,
  cancelled_at          timestamptz,
  source_voucher_id     uuid,                              -- copied from / reversal of
  client_ref            uuid,                              -- client-generated id for offline idempotency
  custom_fields         jsonb       NOT NULL DEFAULT '{}',
  version               int         NOT NULL DEFAULT 1,
  posted_at             timestamptz,
  created_by, updated_by uuid, created_at, updated_at timestamptz,
  PRIMARY KEY (firm_id, id),
  FOREIGN KEY (firm_id, voucher_type_id)   REFERENCES voucher_types (firm_id, id),
  FOREIGN KEY (firm_id, book_account_id)   REFERENCES accounts (firm_id, id),
  FOREIGN KEY (firm_id, party_account_id)  REFERENCES accounts (firm_id, id),
  UNIQUE (firm_id, series_id, voucher_number)  -- gapless & unique per series (series is per FY)
) PARTITION BY HASH (firm_id);
```
**Indexes**
- `(firm_id, voucher_date DESC, base_kind)` — list screens 04/06
- `(firm_id, book_account_id, voucher_date)` — cash and bank books
- `(firm_id, party_account_id, voucher_date)` — party history and outstanding
- `(firm_id, status) WHERE status = 'draft'` — pending drafts
- `UNIQUE (firm_id, client_ref) WHERE client_ref IS NOT NULL` — offline idempotency
- GIN trigram on `voucher_no`, `narration` (F12 search)

### `voucher_lines` (accounting lines — Cash, Bank, Journal, Contra)
| Column | Type | Notes |
|---|---|---|
| id, firm_id, voucher_id | uuid | |
| line_no | int | |
| dr_cr | char(2) | `Dr` / `Cr` — the "Cr / Dr" column |
| account_id | uuid | "A K Soni" |
| amount | numeric(18,2) | Gross |
| tds_section_id | int NULL | |
| tds_amount | numeric(18,2) | |
| net_amount | numeric(18,2) | amount − tds |
| narration | text | Line narration ("Labour advance") |
| cost_center_id | uuid NULL | Analytic dimension |
| bill_ref_mode | text NULL | `new_ref / against_ref / advance / on_account` (bill‑wise) |
| custom_fields | jsonb | |

### `voucher_items` (inventory lines — Sales, Purchase, Challan, Order, Notes)
| Column | Type | Notes |
|---|---|---|
| id, firm_id, voucher_id | uuid | |
| line_no | int | |
| product_id | uuid | "Activated Bleaching Earth" |
| description | text | Free text override |
| hsn_code | text | Snapshot at time of entry (`38029019`) |
| classification | text | goods / service |
| godown_id | uuid | |
| packages | numeric(18,3) | "No. of bag" = 1,400 |
| dr_cr | char(2) | Rare: returns or mixed |
| qty | numeric(18,3) | 35,000 |
| unit_id | uuid | Kilogram |
| alt_qty, alt_unit_id | | Q2 |
| rate | numeric(18,4) | 29.00 |
| discount_pct, discount_amount | | |
| amount | numeric(18,2) | 10,15,000.00 (taxable value) |
| gst_rate | numeric(9,4) | 18.0000 snapshot |
| tax_amount | numeric(18,2) | 1,82,700.00 ("Tax / O.C." column) |
| cost_rate | numeric(18,4) | Valuation cost at posting (COGS & margin analytics) |
| source_item_id | uuid NULL | Order or challan line it fulfils |
| batch_id | uuid NULL | Future |
| custom_fields | jsonb | |

### `voucher_charges` (the "Tax / O.C." grid)
| Column | Notes |
|---|---|
| id, firm_id, voucher_id, line_no | |
| charge_account_id | "Integrated Tax (IGST)", "Discount", "Insurance & other charges", "Freight" |
| charge_type | `gst / discount / freight / insurance / other / tcs` |
| sign | `+` / `−` |
| calc_mode | `percent / amount` |
| rate | 18.00 (%) |
| on_amount | Base it applies to (10,15,000.00) |
| amount | 1,82,700.00 |
| is_taxable | Whether this charge itself attracts GST (freight in some cases) |
| apportion_to_items | Distribute into item taxable values for GST |

### `voucher_tax_lines` (derived, used by GSTR‑1 and 3B)
`id, firm_id, voucher_id, hsn_code, gst_rate, taxable_value, igst, cgst, sgst, cess, uqc, qty, tax_account_id` — one row per (HSN, rate). It is written by the tax engine and never edited by users.

### `voucher_payment_details` (bank mode / instrument)
`id, firm_id, voucher_id, voucher_line_id NULL, payment_mode_code (NEFT/IMPS/RTGS/UPI/CHEQUE…), instrument_no, instrument_date, bank_name, utr, clearance_status (pending/cleared/bounced), cleared_on`

### `voucher_links` (orders → challans → invoices; returns → invoice)
`id, firm_id, source_voucher_id, source_item_id NULL, target_voucher_id, target_item_id NULL, link_type (fulfils/returns/converts/reverses), qty, amount`
This drives "Select orders / quotation / challans" on screen 07 and pending‑order reports.

### `voucher_revisions` (history for the Audit button)
`id, firm_id, voucher_id, version, snapshot jsonb (header + all lines), change_summary jsonb (field diffs), changed_by, changed_at, reason` — append‑only and partitioned by month.

## 8.4 Ledger (accounting truth)

### `ledger_entries`
```sql
CREATE TABLE ledger_entries (
  id                 uuid          NOT NULL,
  firm_id            uuid          NOT NULL,
  financial_year_id  uuid          NOT NULL,
  voucher_id         uuid          NOT NULL,
  voucher_line_ref   uuid,                         -- which form line produced it (traceability)
  entry_date         date          NOT NULL,       -- = voucher_date
  account_id         uuid          NOT NULL,
  debit              numeric(18,2) NOT NULL DEFAULT 0 CHECK (debit  >= 0),
  credit             numeric(18,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  CHECK ((debit = 0) <> (credit = 0)),              -- exactly one side
  counter_account_id uuid,                          -- "opposite" account for day-book / ledger display
  cost_center_id     uuid,
  narration          text,
  is_reversal        boolean       NOT NULL DEFAULT false,
  posting_batch_id   uuid          NOT NULL,       -- one per post/repost; enables clean reversal
  created_at         timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (firm_id, id),
  FOREIGN KEY (firm_id, account_id) REFERENCES accounts (firm_id, id),
  FOREIGN KEY (firm_id, voucher_id) REFERENCES vouchers (firm_id, id)
) PARTITION BY HASH (firm_id);
-- Index: (firm_id, account_id, entry_date, id)  ← Ledger report & running balance
-- Index: (firm_id, entry_date)                  ← Day book
-- Index: (firm_id, voucher_id)                  ← voucher drill-down / reversal
```
**Invariant:** for every `(voucher_id, posting_batch_id)`, `SUM(debit) = SUM(credit)`. This is enforced by a **deferred constraint trigger** at commit and re‑checked nightly by a reconciliation job.

**Revisions:** on modify, the engine either (a) deletes and re‑inserts the active posting batch inside the same transaction while the previous snapshot stays in `voucher_revisions` (simpler, default), or (b) inserts reversal rows (`is_reversal = true`) plus a new batch. This is a per‑firm setting for strict audit firms. Both keep balances consistent.

### `account_balances_daily` (projection, updated in the same transaction)
`firm_id, account_id, balance_date, debit_total, credit_total` — PK `(firm_id, account_id, balance_date)`.
- The closing balance as of D is `opening_balance(FY) + Σ (debit_total − credit_total)` for dates ≤ D. A **monthly roll‑up table** (`account_balances_monthly`) keeps that sum cheap.
- It feeds the dashboard tiles, the book balances in the pickers, the P&L, the Balance Sheet and the Trial Balance.
- It can be rebuilt from `ledger_entries` at any time (`REFRESH` job).

### Bill‑wise outstanding (receivables & payables)
| Table | Columns | Purpose |
|---|---|---|
| `bill_references` | id, firm_id, account_id, voucher_id, ref_no ("AD/209"), ref_date, due_date, original_amount, dr_cr, source (`invoice/opening/advance`) | Each open bill |
| `bill_allocations` | id, firm_id, bill_reference_id, voucher_id (receipt/payment/note), amount, allocated_on | Settlements against bills |
| View `bill_outstanding` | `original − Σ allocations`, with ageing buckets | Dashboard "Outstanding ₹1,28,08,363.07", outstanding report (Shift+O), credit‑limit checks |

### `period_locks`
`firm_id, lock_type (all/gst/sales/purchase), locked_until date, locked_by, reason` — the posting engine refuses changes to vouchers dated on or before `locked_until`.

## 8.5 Inventory

### `stock_movements` (quantity truth)
| Column | Notes |
|---|---|
| id, firm_id, financial_year_id | |
| voucher_id, voucher_item_id | Source |
| movement_date | |
| product_id, godown_id, batch_id NULL | |
| direction | `in` / `out` |
| qty (base unit), alt_qty | |
| unit_cost | Valuation cost (weighted avg at that moment, or FIFO layer) |
| value | qty × unit_cost |
| movement_type | `purchase / sale / production_in / production_consume / transfer / adjustment / opening / return` |
| posting_batch_id | Same semantics as the ledger |

Partitioned by `HASH(firm_id)`. Index `(firm_id, product_id, movement_date)`.

### `stock_balances_daily` (projection)
`firm_id, product_id, godown_id, balance_date, qty_in, qty_out, value_in, value_out` → powers "Stock before this: Q1/Q2", the Stock Analytics opening and closing quantities, and the dashboard stock tile.

### Costing tables
| Table | Purpose |
|---|---|
| `product_cost_snapshots` | firm_id, product_id, period (month), method, avg_cost, landed_cost, sale_rate_avg, margin_pct, qty_produced, qty_sold — feeds 10b/10c charts |
| `production_batches` (Phase 2/3) | firm_id, voucher_id (production voucher), product_id, bom_id, output_qty, actual_costs jsonb |
| `stock_valuation_layers` (FIFO, later) | firm_id, product_id, movement_in_id, remaining_qty, unit_cost |

## 8.6 Tax & compliance

| Table | Columns | Notes |
|---|---|---|
| `tds_sections` (global) | id, code (`194C`, `194J`, `194Q`), description, rate_individual, rate_company, threshold_single, threshold_annual | Seeded and versioned by effective date |
| `tds_deductions` | id, firm_id, voucher_id, voucher_line_id, party_account_id, tds_section_id, base_amount, rate, tds_amount, challan_id NULL, deducted_on | TDS report (section‑wise and party‑wise) |
| `tds_challans` | id, firm_id, bsr_code, challan_no, paid_on, amount, quarter | Phase 2 |
| `eway_bills` | id, firm_id, voucher_id (1:1), from_address_id, dispatch_state_id, ship_to_state_id, transporter_id, transport_mode (`road/rail/air/ship`), distance_km, vehicle_type (`regular/odc`), lr_no, lr_date, preparation_at, removal_at, transaction_type (`regular/bill_to_ship_to/…`), **ewb_no**, ewb_date, valid_until, status (`draft/generated/cancelled/expired`), last_error | Screen 08 |
| `eway_bill_vehicles` | id, eway_bill_id, vehicle_no ("MH 46 C 2357"), from_place, changed_at, reason | Vehicle no. (i), (ii) and Part‑B updates |
| `einvoices` | id, firm_id, voucher_id, irn, ack_no, ack_date, signed_qr, status, cancelled_at | IRN (Phase 2) |
| `gst_returns` | id, firm_id, return_type (`GSTR1/GSTR3B`), period (`2026-11`), status, payload_file_id, filed_at, arn | Phase 2 |
| `legacy_tax_records` | Service tax / excise / VAT read‑only imports | Pre‑GST reports |

## 8.7 Banking

| Table | Columns | Purpose |
|---|---|---|
| `post_dated_cheques` | id, firm_id, party_account_id, book_account_id, direction (`issued/received`), cheque_no, cheque_date, amount, status (`pending/deposited/cleared/bounced/converted`), converted_voucher_id | "Select from PDC" |
| `bank_statement_imports` | id, firm_id, book_account_id, file_id, format (`xls/csv/pdf/api`), period_from, period_to, status, row_count | "Import bank statement (.xls)" |
| `bank_statement_lines` | id, firm_id, import_id, txn_date, value_date, description, ref_no, debit, credit, balance, match_status (`unmatched/suggested/matched/created`), suggested_account_id, confidence | Quick entry from statement + AI matching later |
| `reconciliation_matches` | id, firm_id, statement_line_id, voucher_id, matched_by (`user/rule/ai`), matched_at | Bank reconciliation |
| `bank_rules` | id, firm_id, pattern (regex/contains), account_id, voucher_type_id | "UPI/…/ZOMATO → Staff welfare" auto‑categorisation |

## 8.8 Partitioning summary for the transactional tables

| Table | Partition strategy | Reason |
|---|---|---|
| vouchers, voucher_lines, voucher_items, voucher_charges, voucher_tax_lines | `HASH (firm_id)`, 32 partitions at start | Every query is firm‑scoped. Spreads vacuum and index load. Lines up with Citus sharding later. |
| ledger_entries, stock_movements | `HASH (firm_id)` 64 partitions (sub‑partition by FY range if any partition > 200 GB) | Largest tables |
| account_balances_daily, stock_balances_daily | `HASH (firm_id)` | |
| voucher_revisions, audit_log, outbox_events, login_attempts | `RANGE (created_at)` monthly | Append‑only, time‑pruned, archived to S3 |

Chapter 13 covers growth figures and the Citus migration path.
