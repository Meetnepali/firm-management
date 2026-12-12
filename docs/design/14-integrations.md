# 14 · Integrations

All external calls go through the **integrations module**. It uses an adapter interface per capability, so providers can be swapped. Calls run **asynchronously in workers** with retries, circuit breakers and a full request log (`integration_requests`).

```
interface EWayBillProvider { generate(ewb): Result; updateVehicle(...); cancel(...); }
interface EInvoiceProvider { generateIrn(inv): Result; cancel(...); }
interface GstinLookup      { lookup(gstin): PartyInfo; }
interface BankFeed         { fetchStatement(account, from, to): Line[]; }
interface BackupTarget     { upload(file): Ref; }
interface MessageChannel   { send(to, template, vars, attachments): Result; }
```

`integration_requests (id, firm_id, provider, operation, request jsonb (redacted), response jsonb, status, http_status, duration_ms, attempt, correlation_id, created_at)` — partitioned monthly.

## 14.1 GST ecosystem

| Capability | How | Phase |
|---|---|---|
| GSTIN validation (checksum) | Local, `@fm/gst` | 0 |
| GSTIN lookup (legal name, address, status) | Via a **GSP** (GST Suvidha Provider) API, cached 30 days | 1 |
| **E‑Way Bill** generate / Part‑B update / cancel | NIC EWB API via a GSP (e.g. MasterGST, ClearTax, IRIS, Cygnet). Firm credentials stored in Secrets Manager. | 2 (manual entry in 1) |
| **e‑Invoice (IRN + signed QR)** | NIC IRP via GSP. Required above the turnover threshold. EWB can be generated together with the IRN. | 2 |
| GSTR‑1 / 3B | Phase 1: JSON export in the portal offline‑tool format. Phase 3: direct filing via GSP (needs taxpayer OTP consent). | 1 → 3 |
| GSTR‑2B reconciliation | Import 2B JSON, match against purchases (AI‑assisted later) | 3 |

## 14.2 Banking

| Capability | How | Phase |
|---|---|---|
| Statement import | XLS/CSV parsers per bank format (HDFC, ICICI, SBI, Axis, Kotak), plus a generic column‑mapping wizard. PDF parsing later. | 1–2 |
| Online banking / feeds | Bank connected‑banking APIs (HDFC, ICICI, Axis offer APIs to corporates) or **Account Aggregator** (RBI AA framework) for read access | 3 |
| Payments (initiating NEFT/UPI) | Out of scope for now. Could come later via bank APIs or a payout provider. | — |
| UPI collection links | Payment link on the invoice PDF (Razorpay / Cashfree) — "Online Collection Against Order" in the legacy menu | 3 |

## 14.3 Backup & data portability

| Target | Detail |
|---|---|
| Google Drive (designed card) | OAuth per user. Scheduled or on‑demand firm export (encrypted ZIP: JSON + CSV + attachments manifest). The latest status is shown on the sidebar card. |
| Local download | Same export, downloaded through a signed URL |
| Restore | Import an export into a **new** firm, or restore into the same firm only with an empty FY (never a silent merge) |
| Legacy migration | **Profit‑Nx import** (from its export or DB dump) and a **Tally XML import**. This is key for customer acquisition. |

## 14.4 Messaging & sharing

| Channel | Provider (suggested) | Use |
|---|---|---|
| Email | AWS SES | Invoices, reports, password reset |
| SMS / OTP | MSG91 / Gupshup (DLT‑registered templates, a TRAI requirement in India) | OTP, payment reminders |
| WhatsApp | WhatsApp Business Cloud API (Meta) or a BSP (Gupshup/Interakt) | Invoice PDF share, ledger share, owner bot (Phase 3) |
| Push | Expo Push → FCM / APNs | Mobile notifications |

## 14.5 Other designed settings

| Setting card | Integration |
|---|---|
| Task Plus Integration | Webhook + REST connector (tasks created from overdue outstanding, etc.) |
| Nx Web Reports | Internal report‑share links (no third party) |
| Share Market | Future module. Could integrate broker contract‑note imports (CSV). Feature‑flagged. |
| AI Integration Setup | LLM provider config, per‑firm budget, data‑sharing level (ch. 15) |
| Mobile App Setup | Device pairing via QR code, sync options |

## 14.6 Reliability patterns for integrations
- **Retry** with exponential backoff and jitter. The max number of attempts is set per operation. A **dead‑letter queue** holds failures, visible in an admin screen.
- **Circuit breaker** per provider. While the NIC portal is down, the UI says "E‑Way Bill queued; will retry" instead of failing the invoice.
- **Idempotency** towards providers: store the provider reference. Never generate two EWBs for one invoice; check the status before retrying.
- **Sandbox environments** for GSP/NIC in staging, and contract tests with recorded fixtures.
