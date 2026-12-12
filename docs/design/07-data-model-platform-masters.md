# 07 · Data Model — Conventions, Platform & Masters

The data model is split across three chapters:
- **07** — conventions, identity, tenancy, settings, masters (accounts, products, lookups)
- **08** — vouchers, ledger, inventory, tax, banking (the transactional core)
- **09** — reports, analytics projections, audit, outbox, files, notifications, AI

## 7.1 Modelling conventions (apply to every table)

| Convention | Rule |
|---|---|
| **Primary keys** | `id UUID` generated as **UUIDv7** (time‑ordered, so B‑tree inserts stay index‑friendly). The ID can be created on the client, which helps offline mobile drafts. |
| **Tenant column** | Every firm‑scoped table has `firm_id UUID NOT NULL`, plus `UNIQUE (firm_id, id)` so composite FKs can target it. |
| **Foreign keys within a firm** | Composite `(firm_id, x_id) → x(firm_id, id)`. Makes cross‑firm references impossible and keeps Citus co‑location. |
| **Global / reference tables** | `countries`, `states`, `hsn_codes`, `tds_sections`, `gst_rate_master`, `permissions` have **no** `firm_id`. They are replicated to all shards later (Citus reference tables). |
| **Org‑scoped tables** | `organizations`, `subscriptions`, `roles` (custom) carry `organization_id`. |
| **Timestamps** | `created_at TIMESTAMPTZ DEFAULT now()`, `updated_at TIMESTAMPTZ`, `created_by UUID`, `updated_by UUID` on mutable tables. |
| **Soft delete** | Masters: `is_active BOOLEAN` + `archived_at`. Masters that have been used are **never** hard‑deleted (the ledger references them). Vouchers use `status`, not delete. |
| **Concurrency** | `version INT NOT NULL DEFAULT 1` on aggregates (vouchers, accounts, products, settings). |
| **Money / qty** | `NUMERIC(18,2)` amount, `NUMERIC(18,4)` rate, `NUMERIC(18,3)` qty, `NUMERIC(9,4)` percentage. |
| **Enums** | Postgres `TEXT` + `CHECK` (easier to evolve than `ENUM`) or lookup tables when firms can extend them. |
| **Extensibility** | `custom_fields JSONB DEFAULT '{}'` on main entities (accounts, products, vouchers, voucher_items), validated against `custom_field_definitions` (ch. 16). |
| **Naming** | snake_case, plural table names, `_id` FKs, `is_`/`has_` booleans, `_at` timestamps, `_on` / `_date` dates. |
| **Search** | `search_text` generated column or trigram indexes on name, GSTIN, PAN and city where pickers need them. |

## 7.2 Identity & tenancy

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ FIRMS : owns
  ORGANIZATIONS ||--o{ SUBSCRIPTIONS : has
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : has
  USERS ||--o{ ORGANIZATION_MEMBERS : joins
  USERS ||--o{ FIRM_MEMBERS : joins
  FIRMS ||--o{ FIRM_MEMBERS : has
  FIRM_MEMBERS ||--o{ MEMBER_ROLES : assigned
  ROLES ||--o{ MEMBER_ROLES : grants
  ROLES ||--o{ ROLE_PERMISSIONS : contains
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : in
  FIRMS ||--o{ FINANCIAL_YEARS : has
  USERS ||--o{ SESSIONS : has
  USERS ||--o{ USER_IDENTITIES : has
  USERS ||--o{ DEVICES : uses
  FIRMS ||--o{ FIRM_SETTINGS : configures
  USERS ||--o{ USER_FIRM_PREFERENCES : sets
  FIRMS ||--o{ USER_FIRM_PREFERENCES : for
```

### `organizations`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| name | text | "Adton Group" |
| legal_name | text | |
| owner_user_id | uuid → users | |
| billing_email, billing_phone | text | |
| country_code | char(2) | `IN` |
| status | text | `active / suspended / read_only / closed` |
| data_region | text | `ap-south-1` (for future multi‑region) |
| cell_id | text | Which DB cluster or shard the org lives on (ch. 13) |
| created_at … | | |

### `subscriptions` / `licences`
| Column | Type | Notes |
|---|---|---|
| id, organization_id | uuid | |
| plan_code | text | `starter / pro / enterprise` |
| licence_no | text UNIQUE | `PN230331026` |
| activated_on, valid_till | date | `28/04/2023`, `26/04/2027` |
| max_firms, max_users | int | Plan limits |
| features | jsonb | Feature entitlements (`{"ai":true,"eway_api":true}`) |
| status | text | `trial / active / grace / expired` |

### `users`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| email | citext UNIQUE NULL | |
| phone_e164 | text UNIQUE NULL | For OTP |
| full_name | text | |
| locale | text | `en-IN`, `gu-IN` |
| status | text | `active / locked / disabled` |
| mfa_enabled | bool | |
| last_login_at | timestamptz | |

`user_credentials (user_id PK, password_hash, password_changed_at)` — kept separate so that reading a user never loads the hash.
`user_identities (id, user_id, provider ['google','apple','oidc'], provider_subject, UNIQUE(provider, provider_subject))`.
`sessions (id, user_id, device_id, refresh_token_hash, family_id, expires_at, revoked_at, ip, user_agent)`.
`devices (id, user_id, platform ['web','android','ios'], push_token, app_version, last_seen_at)`.
`password_reset_tokens`, `login_attempts` (append‑only, partitioned by month).

### `firms`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | **Shard key everywhere downstream** |
| organization_id | uuid → organizations | |
| code | text | Short code, e.g. `ADTONBLEAC` |
| name | text | "Adton Bleach Chem" |
| legal_name | text | "Adton Bleach Chem LLP" |
| constitution | text | `proprietorship / partnership / llp / pvt_ltd / …` |
| gstin | text NULL | `24ACAFA9729Q1ZV` (validated) |
| pan, tan, cin, llpin | text | |
| state_id | int → states | Home state (drives the IGST decision) |
| address_id | uuid → addresses | Registered address |
| base_currency | char(3) | `INR` |
| books_begin_on | date | |
| gst_registration_type | text | `regular / composition / unregistered / sez` |
| logo_file_id | uuid → files | |
| initial_letter_color | text | Avatar shown on firm cards |
| status | text | `active / archived` |

### `financial_years`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| firm_id | uuid | |
| label | text | `2026-27` |
| start_date, end_date | date | 01‑04‑2026 → 31‑03‑2027 |
| status | text | `open / closing / closed` |
| is_current | bool | One per firm (partial unique index) |
| closed_at, closed_by | | |

`UNIQUE (firm_id, start_date)`; `EXCLUDE USING gist (firm_id WITH =, daterange(start_date,end_date,'[]') WITH &&)` prevents overlapping years.

### Memberships & RBAC
| Table | Key columns |
|---|---|
| `organization_members` | organization_id, user_id, org_role (`owner/admin/billing/member`) |
| `firm_members` | id, firm_id, user_id, status (`invited/active/removed`), invited_by, joined_at · UNIQUE(firm_id, user_id) |
| `permissions` (global) | code PK (`voucher.sales.create`), module, description |
| `roles` | id, organization_id NULL (NULL = system role), name, is_system |
| `role_permissions` | role_id, permission_code |
| `member_roles` | firm_member_id, role_id |
| `member_restrictions` | firm_member_id, rule_type (`allowed_books`, `max_backdate_days`, `max_voucher_amount`, `edit_window_days`), rule_value jsonb |

### Settings & preferences
| Table | Key columns | Covers screens |
|---|---|---|
| `firm_settings` | firm_id, namespace (`environment`, `voucher`, `gst`, `inventory`, `print`, `appearance_default`), key, value jsonb, version · PK(firm_id, namespace, key) | Environment Setting, Excise, GST options, rounding |
| `setting_definitions` (global) | namespace, key, json_schema, default_value, scope (`firm/user`) | Validates settings; drives a generic settings UI |
| `user_preferences` | user_id, key, value jsonb | Appearance (theme, font, layout density) |
| `user_firm_preferences` | user_id, firm_id, working_date, last_fy_id, default_book_id, dashboard_layout jsonb | Change Current Date, last opened FY |
| `feature_flags` | key, scope (`global/org/firm`), scope_id, enabled, rollout jsonb | Share Market, AI, Excise |
| `integrations` | id, firm_id, provider (`gsp`,`hdfc_bank`,`google_drive`,`task_plus`,`whatsapp`,`anthropic`), status, config jsonb (non‑secret), secret_ref (Secrets Manager ARN), last_sync_at | Online Banking, Task Plus, AI Integration Setup, Mobile App Setup |

## 7.3 Account masters (chart of accounts & parties)

```mermaid
erDiagram
  ACCOUNT_GROUPS ||--o{ ACCOUNT_GROUPS : parent
  ACCOUNT_GROUPS ||--o{ ACCOUNTS : classifies
  ACCOUNTS ||--o| PARTY_PROFILES : "is party"
  ACCOUNTS ||--o| BANK_DETAILS : "is bank"
  ACCOUNTS ||--o{ ADDRESSES : has
  ACCOUNTS ||--o{ CONTACTS : has
  ACCOUNTS ||--o{ OPENING_BALANCES : "per FY"
  ADDRESSES }o--|| CITIES : in
  CITIES }o--|| STATES : in
  STATES }o--|| COUNTRIES : in
  PARTY_PROFILES }o--o| TDS_SECTIONS : "default TDS"
```

### `account_groups` (hierarchical, seeded per firm from a template)
| Column | Type | Notes |
|---|---|---|
| id, firm_id | uuid | |
| parent_id | uuid NULL | Self FK `(firm_id, parent_id)` |
| name | text | "Sundry Debtors", "Bank Accounts", "Duties & Taxes" |
| nature | text | `asset / liability / income / expense / equity` (inherited from root) |
| report_section | text | `balance_sheet / pnl_trading / pnl_indirect` |
| affects_gross_profit | bool | Trading vs P&L split |
| path | ltree | `assets.current_assets.sundry_debtors`, for fast subtree rollups |
| sort_order | int | |
| is_system | bool | Seeded groups cannot be deleted |

### `accounts` (every ledger: party, cash, bank, sales, tax, expense…)
| Column | Type | Notes |
|---|---|---|
| id, firm_id | uuid | `UNIQUE(firm_id,id)` |
| group_id | uuid → account_groups | |
| code | text NULL | Optional ledger code |
| name | text | "Frigorifico Allana Private Limited" |
| print_name | text | |
| account_kind | text | `party / cash / bank / bank_od / loan / sales / purchase / tax_gst / tax_tds / round_off / stock / expense / income / capital / other`. Drives UI behaviour (books, pickers). |
| is_book | bool | Can be used as the "Book name" in cash or bank vouchers |
| gst_tax_type | text NULL | For tax ledgers: `igst / cgst / sgst / cess`, with direction `output / input` |
| maintain_bill_wise | bool | Track outstanding per bill (debtors/creditors) |
| status, is_active | | |
| search_text | tsvector / trigram index | name + GSTIN + city + PAN (account picker on screen 06) |
| custom_fields | jsonb | |
| version | int | |

Indexes: `(firm_id, account_kind)`, `(firm_id, group_id)`, GIN trigram on `(name)`, `UNIQUE (firm_id, lower(name))`.

### `party_profiles` (1:1 with party accounts)
| Column | Type | Notes |
|---|---|---|
| account_id (PK), firm_id | uuid | |
| party_type | text | `customer / supplier / both / employee / other` |
| gstin | text NULL | Validated (checksum + state code) |
| gst_registration_type | text | `regular / composition / unregistered / consumer / sez / overseas` |
| pan | text NULL | |
| state_id | int | Default place of supply |
| credit_days | int | |
| credit_limit | numeric(18,2) | |
| payment_terms | text | "30 days" |
| default_tds_section_id | int NULL | |
| tds_applicable | bool | |
| default_price_list_id | uuid NULL | |
| msme_registration_no | text NULL | MSME 45‑day payment rule (future alert) |
| Index | | `(firm_id, gstin)`, `(firm_id, pan)` |

### `bank_details` (1:1 with bank accounts)
`account_id PK, firm_id, bank_name, branch, account_no_enc, account_no_blind_idx, ifsc, account_type (current/cc/od/loan), od_limit, cheque_series jsonb`

### `addresses` (polymorphic owner, reused by firms and accounts)
| Column | Notes |
|---|---|
| id, firm_id | |
| owner_type, owner_id | `account` / `firm` / `godown` |
| address_type | `billing / shipping / dispatch / registered` |
| label | "Village Sarsan, Khalapur, Raigad" |
| line1, line2, pincode | |
| city_id, state_id, country_code | |
| gstin NULL | Additional place of business |
| is_default | |

`contacts (id, firm_id, account_id, name, phone, email, whatsapp, designation, is_primary)`

### `opening_balances`
`firm_id, financial_year_id, account_id, amount numeric(18,2), dr_cr ('Dr'|'Cr')` — PK `(firm_id, financial_year_id, account_id)`.
For bill‑wise accounts, opening bills go into `bill_references` with `source='opening'` (ch. 08).

## 7.4 Product & inventory masters

```mermaid
erDiagram
  PRODUCT_GROUPS ||--o{ PRODUCT_GROUPS : parent
  PRODUCT_GROUPS ||--o{ PRODUCTS : contains
  PRODUCTS ||--o{ PRODUCTS : "grade / variant of"
  PRODUCTS }o--|| UNITS : "primary unit"
  PRODUCTS ||--o{ PRODUCT_UNITS : "alt units"
  PRODUCTS }o--o| HSN_CODES : classified
  PRODUCTS ||--o{ PRODUCT_TAX_RATES : "GST over time"
  PRODUCTS ||--o{ PRICE_LIST_ITEMS : priced
  PRICE_LISTS ||--o{ PRICE_LIST_ITEMS : has
  PRODUCTS ||--o{ OPENING_STOCK : "per FY & godown"
  GODOWNS ||--o{ OPENING_STOCK : holds
  PRODUCTS ||--o{ BOMS : "made by"
  BOMS ||--o{ BOM_COMPONENTS : has
  BOM_COMPONENTS }o--o| PRODUCTS : "input item"
  BOM_COMPONENTS }o--o| COST_HEADS : "or cost head"
```

### `products`
| Column | Type | Notes |
|---|---|---|
| id, firm_id | uuid | |
| group_id | uuid → product_groups | "Bleaching Earth", "Acids" |
| parent_product_id | uuid NULL | **Grade or variant model**: "Bleaching Earth" (parent) → "Pure Choice" (grade 1) |
| grade_label, grade_no | text, int | "Pure Choice", 1 |
| name | text | "Activated Bleaching Earth" |
| sku / code | text | |
| classification | text | `goods / service` |
| item_role | text | `raw_material / finished_good / by_product / trading / consumable / service` (drives Material analysis filters: Raw, Grades, By‑product) |
| hsn_code | text → hsn_codes | `38029019` |
| primary_unit_id | uuid → units | Kg |
| track_inventory | bool | false for services |
| valuation_method | text | `weighted_avg / fifo` |
| default_sale_rate, default_purchase_rate | numeric(18,4) | |
| packing_unit_id, packing_qty | | Bag of 25 Kg → "No. of bag" column |
| reorder_level, min_stock | numeric(18,3) | |
| batch_tracking, expiry_tracking | bool | Future |
| is_active, custom_fields, version | | |

### Supporting tables
| Table | Columns |
|---|---|
| `product_groups` | id, firm_id, parent_id, name, path ltree |
| `units` | id, firm_id, code (`KGS`, `NOS`, `BAG`), name, uqc_code (GST Unique Quantity Code), decimals |
| `product_units` | product_id, unit_id, conversion_factor (1 BAG = 25 KGS), is_secondary (the **Q2** in "Stock before this: Q1 / Q2") |
| `hsn_codes` (global) | code PK, description, chapter, default_gst_rate |
| `gst_rate_master` (global) | id, rate, cgst, sgst, igst, cess |
| `product_tax_rates` | product_id, firm_id, effective_from, gst_rate_id — **rates change over time**, so history is kept |
| `price_lists` / `price_list_items` | Per‑party or per‑category selling rates with effective dates |
| `godowns` | id, firm_id, name, address_id, is_default (multi‑warehouse later; one default now) |
| `opening_stock` | firm_id, financial_year_id, product_id, godown_id, qty, rate, value |
| `cost_heads` | id, firm_id, name ("Power & fuel", "Packing & freight", "Freight inward"), type (`material / overhead / credit`) |
| `boms` | id, firm_id, product_id, version, effective_from, output_qty (1 Kg), is_active |
| `bom_components` | id, bom_id, firm_id, component_product_id NULL, cost_head_id NULL, qty_per_output, rate_override NULL, is_credit (spent acid recovered), sort_order — CHECK exactly one of product / cost head |

## 7.5 Other masters ("Other Master" card)

| Table | Scope | Notes |
|---|---|---|
| `countries` | global | ISO codes |
| `states` | global | id, country_code, name, **gst_state_code** (`24` Gujarat, `27` Maharashtra, `29` Karnataka), is_union_territory |
| `cities` | global + firm additions | id, state_id, name, firm_id NULL (NULL = global list; firms can add their own, e.g. "Ta Morbi") |
| `transporters` | firm | name, transporter_id (GSTIN or TRANSIN), phone |
| `cost_centers` | firm | Departments, projects, vehicles (an analytic dimension) |
| `payment_modes` | global + firm | NEFT, IMPS, RTGS, UPI, GooglePay, PhonePe, Paytm, Cheque, Cash |
| `lookups` | firm | Generic `(firm_id, list_code, value, label, sort)` for small user‑defined lists (e.g. narration templates) |
| `narration_templates` | firm | Quick narrations ("Labour advance", "Freight charges") — also AI suggestion seed |

## 7.6 Seed & templates

When a firm is created, the service clones:
1. **Chart‑of‑accounts template** (by business type: trader, manufacturer, service), including groups and system ledgers: Cash, Round Off, Sales, Purchase, CGST/SGST/IGST Input/Output, TDS Payable, Profit & Loss.
2. **Voucher types and number series** (`C/` cash, `B/` bank, `AD/` sales, …), configurable per FY.
3. Default **settings**, **print templates**, the **default godown**, and units.

Templates live in `db/seeds/templates/*.json` and are versioned. The same mechanism later supports industry packs (pharma, textiles, …).
