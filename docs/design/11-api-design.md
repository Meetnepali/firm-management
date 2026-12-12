# 11 · API Design

## 11.1 Conventions

| Topic | Rule |
|---|---|
| Style | REST, JSON, resource‑oriented. Specified in **OpenAPI 3.1**, generated from zod schemas. |
| Base URL | `https://api.<domain>/v1` |
| Tenancy | All business routes live under `/v1/firms/{firmId}/…`. Org routes live under `/v1/orgs/{orgId}/…`. |
| Versioning | URL major version (`/v1`), plus additive changes only. Breaking changes go to `/v2` and run in parallel for ≥ 12 months, because old mobile app versions stay in the field. Clients send `X-App-Version`; the server can answer `426 Upgrade Required` for unsupported builds. |
| Auth | `Authorization: Bearer <access JWT>` |
| Money | Strings with 2 decimals: `"amount": "1015000.00"` |
| Dates | `YYYY-MM-DD` for accounting dates. ISO‑8601 UTC for timestamps. |
| IDs | UUIDv7 strings. Clients **may** supply the `id` on create (offline). |
| Idempotency | `Idempotency-Key` header is **required** on every POST that creates or posts. The stored response is replayed for 24 h. |
| Concurrency | `If-Match: "<version>"` (or `version` in the body) on PUT/PATCH. A mismatch returns `409 Conflict` with the current server version. |
| Pagination | Cursor‑based: `?limit=50&cursor=<opaque>` → `{ data, nextCursor }`. No offset paging on large tables. |
| Filtering | `?from=2026-11-16&to=2026-11-16&voucherType=payment&book=<id>` |
| Sorting | `?sort=-voucherDate,voucherNumber` (whitelisted fields only) |
| Errors | RFC 9457 `application/problem+json`: `{ type, title, status, detail, code: "VOUCHER_UNBALANCED", errors: [{ path: "lines[1].amount", code, message }] }` |
| Rate limits | Per user and per firm. Returned in `RateLimit-*` headers. |
| Long operations | `202 Accepted` + `Location: /v1/firms/{id}/jobs/{jobId}` (imports, exports, FY close, backups) |
| Real‑time | Server‑Sent Events / WebSocket channel `firm:{id}` for "balance changed", "job finished", notifications |

## 11.2 Endpoint catalogue (MVP)

### Auth & session
```
POST   /v1/auth/login                  {email, password} → tokens
POST   /v1/auth/otp/request|verify     mobile OTP
POST   /v1/auth/refresh                rotate refresh token
POST   /v1/auth/logout
POST   /v1/auth/password/forgot|reset
GET    /v1/me                          profile + firms I can access (Firm Selection screen)
GET    /v1/me/firms                    [{firmId, name, initial, fy, netBalance, role}]
```

### Firms & setup
```
POST   /v1/orgs/{orgId}/firms                    Add new firm (seeds CoA, series, settings)
GET    /v1/firms/{firmId}                        header info (name, GSTIN…)
GET    /v1/firms/{firmId}/financial-years
POST   /v1/firms/{firmId}/financial-years/{fyId}:close           → 202 job
GET/PUT /v1/firms/{firmId}/settings/{namespace}
GET/PUT /v1/firms/{firmId}/me/preferences        working date, default book
GET/POST/PATCH /v1/firms/{firmId}/members, /roles
```

### Masters
```
GET    /v1/firms/{firmId}/accounts?q=aarohi&kind=party&limit=20     picker (name/GSTIN/city/PAN)
POST   /v1/firms/{firmId}/accounts
GET    /v1/firms/{firmId}/accounts/{id}                              incl. party profile, addresses
GET    /v1/firms/{firmId}/accounts/{id}/balance?asOf=2026-11-16      "Party balance 0.00 Cr"
GET    /v1/firms/{firmId}/account-groups (tree)
GET/POST /v1/firms/{firmId}/products ; /products/{id}/stock?asOf=&godown=   "Stock before this Q1/Q2"
GET    /v1/firms/{firmId}/lookups/{listCode}
GET    /v1/ref/states | /ref/hsn?q= | /ref/tds-sections                     global reference data
GET    /v1/ref/gstin/{gstin}                                                 validate + fetch from GSP (cached)
```

### Vouchers
```
GET    /v1/firms/{firmId}/vouchers?kind=cash&from=&to=&type=&book=&cursor=   list (screen 04)
GET    /v1/firms/{firmId}/vouchers/{id}
GET    /v1/firms/{firmId}/vouchers/next-number?type=&book=                   preview "C / 66"
POST   /v1/firms/{firmId}/vouchers                                           create (draft or post: {"post": true})
PUT    /v1/firms/{firmId}/vouchers/{id}            If-Match                   modify (re-post)
POST   /v1/firms/{firmId}/vouchers/{id}:post
POST   /v1/firms/{firmId}/vouchers/{id}:cancel     {reason}
POST   /v1/firms/{firmId}/vouchers/{id}:copy
DELETE /v1/firms/{firmId}/vouchers/{id}                                       drafts only
GET    /v1/firms/{firmId}/vouchers/{id}/revisions                             "Audit" button
POST   /v1/firms/{firmId}/vouchers:batch                                      bank quick-entry grid
POST   /v1/firms/{firmId}/vouchers:preview                                    compute tax/totals/postings without saving
GET/PUT /v1/firms/{firmId}/vouchers/{id}/eway-bill
POST   /v1/firms/{firmId}/vouchers/{id}/eway-bill:generate                     → NIC via GSP (Phase 2)
POST   /v1/firms/{firmId}/vouchers/{id}/attachments                           pre-signed upload flow
POST   /v1/firms/{firmId}/vouchers/{id}:share   {channel:"whatsapp", to}
GET    /v1/firms/{firmId}/vouchers/{id}/pdf?template=
```

**Batch save contract (screen 06)**
```json
POST /v1/firms/{firmId}/vouchers:batch
{ "items": [
   { "clientRef": "0193…a1", "idempotencyKey": "…", "voucher": { "baseKind": "payment", "bookAccountId": "…", "voucherDate": "2026-11-16",
     "lines": [{ "drCr": "Dr", "accountId": "…", "amount": "15000.00", "narration": "…" }],
     "payment": { "mode": "NEFT", "instrumentNo": null } } },
   …
]}
→ 207 Multi-Status
{ "results": [ { "clientRef": "0193…a1", "status": 201, "id": "…", "voucherNo": "B / 1113", "version": 1 },
               { "clientRef": "0193…a2", "status": 422, "problem": { "code": "PERIOD_LOCKED" } } ] }
```

**Preview endpoint.** The client calls `:preview` (debounced) to show authoritative totals, the GST split and party balance impact before save. The same domain code also runs locally for instant feedback.

### Reports & analytics
```
GET  /v1/firms/{firmId}/reports/ledger?accountId=&from=&to=&cursor=
GET  /v1/firms/{firmId}/reports/day-book?date=&book=
GET  /v1/firms/{firmId}/reports/trial-balance?asOf=
GET  /v1/firms/{firmId}/reports/profit-loss?from=&to=&mode=detailed|summary
GET  /v1/firms/{firmId}/reports/balance-sheet?asOf=
GET  /v1/firms/{firmId}/reports/outstanding?side=receivable&asOf=&ageing=30,60,90
GET  /v1/firms/{firmId}/reports/gst/gstr1?period=2026-11   (+ ?format=json for portal upload)
POST /v1/firms/{firmId}/analytics/query        { dataset, dimensions, measures, filters, grain }  ← semantic layer
GET/POST/DELETE /v1/firms/{firmId}/saved-views
POST /v1/firms/{firmId}/exports                → 202 job (pdf/xlsx)
GET  /v1/firms/{firmId}/dashboard              tiles + books + registration (one round trip)
GET  /v1/firms/{firmId}/search?q=              F12 global search
```

## 11.3 Mobile sync API (offline support)

Masters and recent vouchers are **pulled** as deltas. Drafts are **pushed** with client‑generated IDs.

```
GET  /v1/firms/{firmId}/sync/pull?since=<serverVersion>&entities=accounts,products,vouchers
  → { changes: { accounts: { upserted: [...], deleted: [ids] }, … }, serverVersion: 918273 }
POST /v1/firms/{firmId}/sync/push
  { drafts: [ { id, clientRef, voucher… } ] }  → per-item result (created / conflict / rejected)
```
- Every syncable table has a `row_version bigint`, set from a **per‑firm sequence** by a trigger. Deletions are recorded in `sync_tombstones`.
- Conflict policy: masters → server wins, and the client shows a diff. Vouchers → the client drafts become *server drafts*, so nothing is lost and the user reviews and posts.

## 11.4 Internal APIs & events

| Event | Payload (key fields) | Consumers |
|---|---|---|
| `voucher.posted` v1 | firmId, voucherId, baseKind, date, partyId, bookId, grandTotal, version | KPI snapshot, PDF, search index, notifications, AI, ClickHouse |
| `voucher.revised` v1 | + previousVersion, diff | same |
| `voucher.cancelled` v1 | firmId, voucherId, reason | same |
| `account.upserted` v1 | firmId, accountId | search index, embeddings |
| `fy.balances.changed` v1 | firmId, fyId, accounts[] | next‑FY opening recalculation |
| `import.completed` v1 | firmId, jobId, summary | notifications |

Event schemas live in `packages/events` and are **versioned**. Consumers must be idempotent, deduplicating on `eventId`.

## 11.5 Public / partner API (Phase 3)
- OAuth2 client credentials per organization, with scopes like `vouchers:read` and `accounts:write`.
- Webhooks for `voucher.posted` etc., HMAC‑signed and retried with backoff.
- The same REST surface. The AI service also uses it through a service identity with **delegated user permissions**.
