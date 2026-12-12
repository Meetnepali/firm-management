# 02 · Screen Inventory & Data Needs

This chapter maps **every designed screen** in `firm-management.pen` to the data it **reads** and **writes**. It is the bridge between UI and the data model (ch. 07–09). Table names in `code` refer to the tables defined in those chapters.

## 2.1 Screen flow (from the "Flow Map" frame)

```mermaid
flowchart LR
  L[01 Login] -->|Sign in| FS[02 Firm Selection]
  FS -->|Pick a firm| D[03 Dashboard]
  D -->|Sidebar| CL[04 Cash Entry list]
  CL -->|+ Add / Modify| CF[05 Cash Entry form]
  CF -->|Save F2 / Close| CL
  D -->|F4| BQ[06 Bank Entry quick]
  BQ -->|Account name| AP[Account picker]
  D -->|F6 / F7| SE[07 Sales / Purchase form]
  SE -->|E-Way Bill| EW[08 E-Way Bill dialog]
  EW -->|Save / Close| SE
  D --> R[09 Reports] -->|Open card| RV[Report view]
  D --> A[10 Analytics] --> MA[10b Material analysis] --> PF[10c Product full view]
  D --> MS[11 Masters & Settings] --> MD[Master / setting detail]
  D -.->|Firm switcher| FS
  D -.->|Log out| L
```

**Global rules from the flow map**

- Save (F2) or Close on any form returns to its list.
- The firm switcher in the sidebar returns to 02. Log out returns to 01.
- Dashboard shortcuts: **F3** cash, **Shift+F3** regular cash, **F4** bank, **Shift+F4** regular bank, **F6** sales, **F7** purchase, **Shift+L** ledger, **Shift+P** P&L, **Shift+B** balance sheet, **Shift+O** outstanding, **F12** search, **F11** print, **F2** save, **Ctrl+Del** delete row.

## 2.2 Screen‑by‑screen

### 01 · Login
| Element | Data |
|---|---|
| Email, password, "Forgot password?" | **Reads/Writes:** `users`, `user_credentials`, `sessions`, `password_reset_tokens`, `login_attempts` |
| Future: OTP / Google / Apple sign‑in (needed for mobile) | `user_identities` |

### 02 · Firm Selection
| Element | Data |
|---|---|
| Firm cards: initial avatar, name (*Shree, Voltora, Maruti Logistics*), FY, **net balance** | `firm_members` (which firms this user can see) → `firms`, `financial_years` (current FY), `firm_kpi_snapshots` (net balance, cached) |
| "Add new firm" | Writes `firms`, `financial_years`, seeded `account_groups`, `accounts`, `voucher_types`, `number_series`, `firm_settings` |

### 03 · Dashboard
| Element | Data |
|---|---|
| Header: *Adton Bleach Chem LLP · GSTIN … · Monday, 16 Nov 2026* | `firms` + `user_firm_preferences.working_date` ("Change Current Date") |
| Tiles: Cash, Bank, Sales, Purchase, Stock, Outstanding | `account_balances_daily` (by group or type), `stock_balances_daily`, `bill_outstanding` view |
| Cash & bank books: closing balance per book | `accounts` where `account_kind IN ('cash','bank','bank_od','loan')` + balances |
| Quick actions (F‑keys) | Client‑side shortcut registry; no data |
| Software registration: licence no., activated, valid till | `organizations`, `subscriptions` |
| Search anything (F12) | `search_index` (accounts, products, vouchers, reports, settings) |
| Backup card: "Last backup: Never" | `backup_jobs` |

### 04 · Cash Entry (list)
| Element | Data |
|---|---|
| Book: Cash · Current balance | `accounts` (book) + balance |
| Filters: from/to date, voucher type | Query on `vouchers` (firm_id, voucher_date, voucher_type_id, book_account_id) |
| Columns: Voucher No, Date, Account Name, City, State, Voucher Type, Total, C/D, Book, Narration | `vouchers` ⨝ `voucher_lines` ⨝ `accounts` ⨝ `addresses` ⨝ `cities` / `states` |
| Footer: count, **Next voucher no. C/66**, receipts total, payments total | `number_series.next_number`, aggregate on result |
| Actions: Modify, Copy, Delete, **Cancel**, Import, Export, Print/Email/SMS/App, **Audit** | `vouchers.status`, `voucher_revisions`, `audit_log`, `import_jobs`, `export_jobs`, `document_shares` |

### 05 · Add Cash Entry (form)
| Field | Column |
|---|---|
| Voucher no. `C` / `66` | `vouchers.series_id`, `vouchers.voucher_number`, display `voucher_no` |
| Voucher date + weekday | `vouchers.voucher_date` |
| Voucher type (Payment / Receipt) | `vouchers.voucher_type_id` |
| Book name (Cash) | `vouchers.book_account_id` |
| Reverse charge applicable? | `vouchers.is_reverse_charge` |
| Lines: Cr/Dr, Account, Amount, TDS amount, Net amount, Narration | `voucher_lines` (dr_cr, account_id, amount, tds_amount, net_amount, narration) + `tds_deductions` |
| "Search account… (F3 to add new)" | `accounts` search (trigram), inline create |
| Attach bill image | `files` + `attachments` |
| Party balance, Total Cr, Total Dr, Balance, Current book balance | Computed from `account_balances_daily` + form state |

### 06 · Bank Entry (quick)
| Field | Column |
|---|---|
| Starting voucher no. `B / 1113`, Book name (HDFC C/A), Balance, Day | `number_series`, `vouchers.book_account_id` |
| Grid rows: Voucher no, Date, Pay/Rec, Account, **RCM**, **Mode / Chq. no.**, Chq. date, Amount, TDS, Net, Narration | Each row = one `vouchers` + `voucher_lines` + `voucher_payment_details` (mode, instrument_no, instrument_date) |
| Row state: *Saved voucher* / *Modified but not saved* | Client state + `vouchers.version` (optimistic lock) |
| Modes: NEFT, IMPS, RTGS, UPI, GooglePay, PhonePe, Paytm, Cheque | `payment_modes` (lookup) |
| Import bank statement (.xls) | `bank_statement_imports`, `bank_statement_lines`, `reconciliation_matches` |
| Select from PDC | `post_dated_cheques` |
| Account picker: Name, GSTIN, City, State, PAN, Closing balance | `accounts` ⨝ `party_profiles` ⨝ `addresses` + balance |

### 07 · Sales Entry (Purchase uses the same pattern)
| Field | Column |
|---|---|
| Invoice no. `AD / 209`, date, Payment (Debit/Cash), Invoice type (Tax Invoice), Sales A/c | `vouchers` (+ `invoice_type`, `payment_term`, `sales_purchase_account_id`) |
| Party, Shipping address, Place of supply → **IGST vs CGST+SGST** banner | `vouchers.party_account_id`, `vouchers.shipping_address_id`, `vouchers.place_of_supply_state_id`, `vouchers.gst_treatment` |
| Select orders / quotation / challans | `voucher_links` (source → target, qty) |
| Item grid: #, Classification (Goods/Service), No. of bag, Cr/Dr, Quantity, Unit, Rate, Amount, Tax/O.C. | `voucher_items` (product_id, hsn, packages, qty, unit_id, rate, amount, tax_amount) |
| "Stock before this: Q1 / Q2" | `stock_balances` for product + godown (dual units) |
| Tax / O.C. grid: account, +/−, %/Amount, On amount (IGST 18%, Discount, Insurance & other, Freight) | `voucher_charges` |
| Party panel: GSTIN, Balance, Credit days, Credit limit, Payment terms | `party_profiles` + balance |
| Bill summary: Sub total, Insurance & other, IGST 18%, Round off, Bill amount, amount in words | `vouchers` totals + `voucher_tax_lines` |
| Payment detail, Attach | `bill_allocations` / `voucher_payment_details`, `attachments` |

### 08 · E‑Way Bill dialog
| Field | Column |
|---|---|
| From address (other than company address) | `eway_bills.from_address_id` |
| Transport name, Transport ID, Mode, Distance, Vehicle type, Vehicle no. (i), (ii), L.R. no., Trans. date | `eway_bills`, `transporters`, `eway_bill_vehicles` |
| Preparation date/time, Removal date, Dispatch state, Ship‑to state, Transaction type | `eway_bills` |
| Future: EWB number, validity, status from NIC | `eway_bills.ewb_no`, `valid_until`, `status`, `integration_requests` |

### 09 · Reports
| Card | Source |
|---|---|
| Period chips: Today / This month / This FY / Custom | Query parameters |
| Daily Reports (Day/Cash/Bank book) | `ledger_entries` by date and book |
| Ledger Account (Shift+L) | `ledger_entries` + `opening_balances` running balance |
| Profit & Loss (Shift+P), Balance Sheet (Shift+B) | `account_balances_daily` rolled up by `account_groups` tree |
| TDS Report | `tds_deductions` ⨝ `tds_sections` |
| Service Tax | `legacy_tax_records` (read‑only) |
| Order / Challan Reports | `vouchers` (order/challan types) + `voucher_links` fulfilment |
| GST Reports (GSTR‑1, 3B, HSN) | `voucher_tax_lines`, `voucher_items` |

### 10 · Analytics (Stock) / 10b Material analysis / 10c Product full view
| Element | Source |
|---|---|
| Saved report (choose a saved view), Save view F2, Delete | `saved_views` |
| Data type: Daily / YTD / Monthly / Quarterly / Half‑yearly / % row / % column; Report type; Group by; Stock unit | `saved_views.definition` (JSON) → query builder over projections |
| Stock report: opening / closing qty by product | `stock_balances_daily` |
| KPIs: Stock value at cost, materials in stock, avg gross margin, slow‑moving | `product_cost_snapshots`, `stock_balances`, `stock_movements` (last movement date) |
| Material table: Unit, Closing qty, Avg cost, Stock value, Sale rate, Margin | `products` + `product_cost_snapshots` + `price_lists` |
| Product grades (Grade 1/2/3 of Bleaching Earth) | `products.parent_product_id` + `products.grade_label` (variant model) |
| Cost build‑up per Kg (Bentonite, acids, power, packing, freight, less spent‑acid credit) | `boms`, `bom_components`, `cost_heads` |
| Movement: Opening / Produced / Sold / Closing; monthly table | `stock_movements` aggregated → `stock_monthly_summary` |
| Cost vs sale rate (12 months) | `product_cost_snapshots` (monthly) |
| Top customers for this grade | `voucher_items` ⨝ `vouchers` grouped by party → `sales_product_party_monthly` |

### 11 · Masters & Settings
| Card | Tables |
|---|---|
| **Account Master** — parties, ledgers, GSTIN, PAN, opening balance | `accounts`, `account_groups`, `party_profiles`, `addresses`, `contacts`, `bank_details`, `opening_balances` |
| **Product** — items, HSN, units, rates, stock | `products`, `product_groups`, `units`, `product_units`, `hsn_codes`, `tax_rates`, `price_lists`, `opening_stock` |
| **Other Master** — groups, cities, units, other lists | `cities`, `states`, `countries`, `lookups` (generic), `godowns`, `transporters`, `cost_centers` |
| Change Company | Navigation to 02 |
| User Defined Reports | `report_definitions` |
| Voucher Format Selection | `print_templates`, `voucher_type_print_templates` |
| Change Current Date | `user_firm_preferences.working_date` |
| Security (users, passwords, rights) | `firm_members`, `roles`, `role_permissions`, `member_roles` |
| Environment Setting | `firm_settings` (namespaced key/value with JSON schema) |
| Nx Messenger | `conversations`, `messages` (Phase 3) |
| Mobile App Setup | `devices`, `sync_cursors`, settings |
| Registration | `organizations`, `subscriptions`, `licences` |
| Appearance | `user_preferences` (theme, font, density) |
| Online Banking | `integrations` (provider = bank), `bank_feeds` |
| Web Reports | `report_shares` (public signed links) |
| Share Market | Future module (`investments`), feature‑flagged |
| Task Plus Integration, AI Integration Setup | `integrations`, `ai_settings` |
| Excise | Legacy read‑only |

## 2.3 Cross‑cutting UI needs that shape the backend

1. **Keyboard‑first grids.** Bank quick entry saves many vouchers from one grid, so the API needs a **batch save** with per‑row results (ch. 11).
2. **Live party and stock balances while typing.** These need fast point lookups, so we keep balance projections (ch. 13).
3. **Next voucher number shown before saving.** This is a *preview*. The final number is assigned atomically when the voucher is posted (ch. 10).
4. **"Modified but not saved" row states.** We need optimistic locking with a `version` column.
5. **Audit button on every voucher.** We need full revision history (`voucher_revisions` and `audit_log`).
6. **Saved analytics views.** View definitions are stored as JSON and executed by a safe query builder. The same definitions later feed the AI semantic layer.
