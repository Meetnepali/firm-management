# 06 · Multi‑Tenancy, Security & Access Control

## 6.1 Tenancy hierarchy

```
Organization (customer account, subscription, licence PN230331026)
 └── Firm (legal entity, GSTIN, own books)            ← isolation & shard key: firm_id
      └── Financial Year (2026-27, 2025-26 …)         ← voucher numbering & closing unit
           └── Vouchers, ledger entries, stock movements…

User ──< firm_members >── Firm      (a user can access many firms, across organizations, with a role per firm)
```

- **Organization** is the billing and licensing boundary. A trader's group (*Shree, Voltora, Maruti Logistics*) is usually one organization.
- **Firm** is the **data isolation boundary**. Every business table has `firm_id`.
- A **CA** can be a member of firms in many organizations. The firm selection screen lists *all* firms the user can access, grouped by organization.

## 6.2 Isolation model — shared database, shared schema, `firm_id` + RLS

| Option | Isolation | Cost & ops | Verdict |
|---|---|---|---|
| Database per tenant | Strongest | Expensive with 60k firms; migrations across thousands of DBs | ❌ (offered only for enterprise as a "dedicated cell") |
| Schema per tenant | Strong | Catalog bloat beyond ~5k schemas, slow migrations | ❌ |
| **Shared schema + `firm_id` + RLS** | Strong when enforced by RLS | Cheapest, simple migrations, shards well by `firm_id` | ✅ **Chosen** |

### Enforcement layers (defence in depth)
1. **Route scoping.** Every business endpoint is `/v1/firms/{firmId}/…`. A guard checks that the user is an active member of `firmId`.
2. **Session variable.** In each DB transaction the API runs `SET LOCAL app.firm_id = '<uuid>'` and `SET LOCAL app.user_id = '<uuid>'`.
3. **Row‑Level Security** on every firm‑scoped table:
   ```sql
   ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;
   ALTER TABLE vouchers FORCE ROW LEVEL SECURITY;
   CREATE POLICY firm_isolation ON vouchers
     USING (firm_id = current_setting('app.firm_id')::uuid)
     WITH CHECK (firm_id = current_setting('app.firm_id')::uuid);
   ```
   The application DB role is **not** the table owner and has no `BYPASSRLS`. Cross‑firm jobs (billing, migrations) use a separate audited role.
4. **Composite foreign keys.** Child rows reference `(firm_id, id)`, so a voucher in firm A can never point to an account in firm B, even through a bug:
   ```sql
   FOREIGN KEY (firm_id, party_account_id) REFERENCES accounts (firm_id, id)
   ```
5. **Tests.** An automated suite tries cross‑firm reads and writes on every endpoint (ch. 18).

**Connection pooling note:** RLS with `SET LOCAL` works with PgBouncer in *transaction* mode, because the setting lives only inside the transaction. Every request runs inside an explicit transaction.

## 6.3 Authentication

| Item | Design |
|---|---|
| Credentials | Email + password (argon2id). Mobile OTP (Phase 1). Google and Apple sign‑in (Apple is required on iOS if any social login exists). |
| Tokens | **Access token:** JWT, 15 min, signed with rotating keys (JWKS). Claims: `sub`, `sid`, `org_ids`. Firm permissions are **not** in the token; they are looked up per request and cached. **Refresh token:** opaque, 30 days, rotated on every use with reuse detection, stored hashed in `sessions`. |
| Web storage | Refresh token in an `HttpOnly; Secure; SameSite=Strict` cookie. Access token in memory. |
| Mobile storage | iOS Keychain / Android Keystore via `expo-secure-store`. Optional biometric unlock. |
| MFA | TOTP (Phase 1) for admins and owners. Enforceable per organization. |
| Brute force | Rate limits per IP and per account (Redis). Progressive delay. `login_attempts` log. |
| Devices | `devices` table (push token, platform, last seen). Remote sign‑out from Security settings. |
| SSO (enterprise, later) | OIDC/SAML via a pluggable `user_identities` provider. |

## 6.4 Authorization — RBAC with firm scope (+ ABAC hooks)

- **Permissions** are fine‑grained strings: `voucher.sales.create`, `voucher.sales.modify`, `voucher.sales.cancel`, `voucher.*.backdate`, `report.pnl.view`, `master.account.edit`, `settings.security.manage`, and so on.
- **Roles** are bundles of permissions. System roles: *Owner, Admin, Accountant, Data Entry, Sales, Viewer, Auditor (CA)*. Organizations can create custom roles ("Security" settings = user rights).
- A **membership** (`firm_members`) links user and firm. `member_roles` assigns roles per firm.
- **Attribute rules (ABAC)** on top of roles, stored in `member_restrictions`:
  - may only use certain books (e.g. Cash only, not HDFC);
  - cannot back‑date beyond N days; cannot edit vouchers older than N days;
  - amount limit per voucher (approval required above it, Phase 2);
  - read‑only after the period lock date.
- Authorization runs in an `AuthorizationService.can(user, firm, action, resource)` that every use case calls. UI hiding is cosmetic only.

## 6.5 Data protection

| Data | Protection |
|---|---|
| All data at rest | RDS encryption (KMS), S3 SSE‑KMS, encrypted EBS snapshots |
| In transit | TLS 1.2+ everywhere, HSTS. Internal service traffic inside the VPC with TLS. |
| Sensitive fields (bank a/c no., PAN of individuals, Aadhaar if ever stored) | Application‑level envelope encryption (KMS data keys) + a **blind index** (HMAC) column for exact search |
| Secrets | AWS Secrets Manager. No secrets in env files committed to git. |
| Files | Private S3 bucket. Access only through short‑lived signed URLs after an authz check. |
| Backups | Encrypted, cross‑region copy (ap‑south‑2 Hyderabad) for DR. Customer Google Drive backups are encrypted with a firm key. |
| PII minimisation | Logs redact GSTIN/PAN/phone/email (OpenTelemetry processor). |

## 6.6 Audit & compliance trail

- `audit_log` is **append‑only**. The app role has only INSERT/SELECT, and a trigger blocks UPDATE and DELETE.
- Each entry stores: `firm_id`, `actor_user_id`, `actor_type` (user / system / ai / integration), `action`, `entity_type`, `entity_id`, `before` (JSONB), `after` (JSONB), `ip`, `user_agent`, `request_id`, `occurred_at`.
- Voucher revisions (`voucher_revisions`) keep a full snapshot per version. This drives the "Audit" button on screen 04.
- This meets the MCA requirement that the audit trail cannot be disabled. Retention is ≥ 8 years. Old partitions move to cold storage (S3 + Parquet) but stay queryable.

## 6.7 Threat model highlights (STRIDE summary)

| Threat | Mitigation |
|---|---|
| Cross‑tenant data leak (IDOR) | Route scoping + RLS + composite FKs + automated tests |
| Tampering with posted books | Immutability, revisions, append‑only audit, DB permissions, period locks |
| Account takeover | MFA, refresh rotation with reuse detection, device list, alerts on new device |
| Malicious import files (xls/pdf) | Parse in isolated workers, size limits, AV scan (ClamAV) for uploads |
| AI prompt injection via narration or party names | AI tools are read‑only by default, permission‑scoped, outputs are suggestions only (ch. 15) |
| Denial of service | WAF, rate limits per firm and user, query timeouts (`statement_timeout`), report row limits + async exports |
