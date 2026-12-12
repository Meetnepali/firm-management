# 18 · Testing & Quality Strategy

## 18.1 Test pyramid

| Level | Scope | Tools | Target |
|---|---|---|---|
| **Unit — domain** | Posting engine, GST engine, money, rounding, numbering format, validation | Vitest | ≥ 90% line coverage in `ledger`, `transactions`, `tax`, `money`, `gst` |
| **Property‑based** | "Any valid voucher posts balanced entries". "Round‑trip of Indian number formatting". "GST split sums to total tax." | fast-check | Run in CI (1k cases) and nightly (100k) |
| **Integration** | Repositories, SQL, RLS, triggers, partitioned tables | Testcontainers (real Postgres 16) | Every repository and report query |
| **API e2e** | Endpoints, authz, idempotency, concurrency | Supertest + seeded firms | All MVP endpoints |
| **Tenant isolation suite** | For every endpoint: user of firm A tries firm B's IDs → must get 404/403. Direct SQL with a wrong `app.firm_id` → 0 rows. | Generated from OpenAPI | 100% of routes |
| **Golden‑file reports** | Fixed dataset (Adton Bleach Chem sample) → Ledger, P&L, Balance Sheet, GSTR‑1 compared to approved snapshots, reviewed by a CA | Vitest snapshots | All statutory reports |
| **Web E2E** | Keyboard flows: F3 cash entry, bank grid batch, sales invoice with IGST, E‑Way Bill dialog | Playwright | Critical paths |
| **Mobile E2E** | Login, offline draft → sync, dashboard | Maestro or Detox | Critical paths |
| **Performance** | Seed a 2M‑voucher firm + 10k small firms; ledger, list and posting latency | k6 + pgbench | SLOs from ch. 03 |
| **Migration tests** | Every migration applied on a prod‑sized anonymised snapshot in staging | CI job | Before each release |
| **Security** | SAST (Semgrep), dependency audit, DAST (ZAP) on staging, yearly pentest | — | — |

## 18.2 Accounting invariants as tests (examples)

```ts
property("posting is always balanced", arbitraryVoucher(), v => {
  const { ledgerEntries } = post(v, ctx);
  expect(sum(ledgerEntries, 'debit')).toEqualMoney(sum(ledgerEntries, 'credit'));
});

test("sales AD/209 inter-state applies IGST 18%", () => {
  const r = post(salesInvoice({ firmState: '24', pos: '27', qty: '35000', rate: '29.00', gst: '18' }), ctx);
  expect(r.taxLines).toEqual([{ hsn: '38029019', taxable: '1015000.00', igst: '182700.00', cgst: '0.00', sgst: '0.00' }]);
  expect(r.ledgerEntries).toContainEqual({ account: 'party', debit: '1197700.00' });
});

test("cancel keeps number and zeroes postings", …);
test("modify after period lock is rejected with PERIOD_LOCKED", …);
test("concurrent posts in same series get unique sequential numbers", …); // 50 parallel txns
test("idempotent retry returns same voucher, posts once", …);
```

## 18.3 Data quality & migration validation
When migrating a customer from Profit‑Nx or Tally, after the import:
- Trial balance per FY matches the source system **to the paisa**.
- Party‑wise outstanding matches.
- Stock quantity per product matches. Value is within the agreed tolerance.
A **sign‑off report** is generated for the customer.

## 18.4 Definition of Done (per feature)
- Domain unit tests + integration test + API contract updated (OpenAPI diff reviewed)
- RLS policy present for new tables (CI check: every table with `firm_id` has RLS enabled)
- Audit entries emitted for mutations
- Events documented in `packages/events`
- Keyboard shortcuts work and focus order is verified (web)
- Works offline or degrades gracefully (mobile, where applicable)
- Dashboards and alerts updated if a new queue or integration was added
