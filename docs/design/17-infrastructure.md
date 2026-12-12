# 17 · Infrastructure, DevOps & Observability

## 17.1 Cloud topology (AWS ap‑south‑1, Mumbai)

```mermaid
flowchart TB
  subgraph Edge
    R53[Route 53] --> CF[CloudFront + WAF]
  end
  CF --> S3W[(S3: web app static)]
  CF --> ALB
  subgraph VPC[VPC - 3 AZs]
    subgraph Public
      ALB[Application LB]
      NAT[NAT GW]
    end
    subgraph Private-App
      API[ECS Fargate: api x N]
      WK[ECS Fargate: workers]
      RELAY[outbox-relay]
      AIS[ai-service - Phase 3]
    end
    subgraph Private-Data
      PGB[PgBouncer]
      PG[(RDS/Aurora PostgreSQL Multi-AZ + replicas)]
      RD[(ElastiCache Redis)]
    end
  end
  API --> PGB --> PG
  API --> RD
  WK --> PGB
  API & WK --> S3F[(S3: files/exports/backups - SSE-KMS)]
  WK --> SES[SES] & EXT[GSP/NIC, banks, WhatsApp, SMS]
  PG -. PITR + snapshots .-> BK[(Backups → ap-south-2 copy)]
```

| Component | Start (Y1) | Grow |
|---|---|---|
| API | 2 × Fargate (1 vCPU / 2 GB), autoscale on CPU and RPS | EKS when > ~30 services or tasks |
| Workers | 2 tasks per queue group, autoscale on queue depth | |
| PostgreSQL | RDS PG 16, db.r7g.large Multi‑AZ, 500 GB gp3, 1 replica | Aurora → cells (ch. 13) |
| Redis | cache.r7g.large, cluster mode off | Cluster mode |
| Environments | `dev` (shared), `staging` (prod‑like, anonymised data), `prod`. Ephemeral **preview environments** per PR for the web app. | |

## 17.2 Infrastructure as Code
- **Terraform** modules: network, data, compute, edge, observability. State in S3 with DynamoDB locking.
- All secrets in **Secrets Manager**, injected as ECS task secrets. Rotation for DB credentials.
- One AWS account per environment, plus a security/logging account (AWS Organizations, SCPs).

## 17.3 CI/CD

| Stage | Tooling |
|---|---|
| PR checks | Turborepo affected builds: lint (incl. module‑boundary rules), typecheck, unit tests, migration lint (`squawk` for unsafe Postgres migrations), OpenAPI diff (breaking‑change check), bundle size |
| Integration tests | Testcontainers Postgres + Redis, API e2e (supertest), RLS isolation suite |
| Build | Docker images (distroless Node 22) → ECR, signed (cosign); SBOM |
| Deploy | GitHub Actions → ECS blue/green (CodeDeploy) with automated rollback on 5xx or latency alarms |
| DB migrations | Run as a separate pre‑deploy task. **Expand/contract** only. Long backfills run as background jobs. |
| Mobile | EAS Build (Android AAB, iOS IPA) → internal track / TestFlight → stores. **EAS Update** for JS‑only fixes, with runtime version gating. |
| Web | Vite build → S3 + CloudFront invalidation. Versioned assets. |

## 17.4 Observability

| Signal | Tool | Key items |
|---|---|---|
| Traces | OpenTelemetry → Tempo / Datadog APM | Span per use case; attributes `firm_id`, `user_id`, `voucher_kind` |
| Metrics | Prometheus / CloudWatch | RED metrics per route. Business: vouchers posted per minute, posting failures by code, outbox lag, queue depth, replica lag, sync conflicts |
| Logs | Structured JSON (pino) → Loki / CloudWatch | PII redaction. `request_id` correlation. |
| Errors | Sentry (web, mobile, api) | Release tracking, source maps |
| DB | Performance Insights, `pg_stat_statements`, auto_explain for > 500 ms | Weekly slow‑query review |
| Uptime | Synthetic checks: login, dashboard, post a test voucher in a canary firm | Every minute |
| Alerts | PagerDuty / Opsgenie | SLO burn‑rate alerts (fast + slow windows) |

**Accounting health checks (daily jobs):**
- Every voucher's ΣDr = ΣCr.
- `account_balances_daily` equals the re‑aggregation of `ledger_entries` (sampled firms daily, all firms weekly).
- `stock_balances_daily` equals the re‑aggregation of `stock_movements`.
- No posted voucher lacks ledger rows (except non‑ledger kinds).
- Number series have no unexpected gaps.
Any mismatch → alert + automatic projection rebuild for that firm.

## 17.5 Backup, DR & business continuity

| Item | Target |
|---|---|
| PITR | 35 days (RDS automated backups) |
| Snapshots | Daily, kept 35 days; monthly kept 1 year; copied to **ap‑south‑2 (Hyderabad)** |
| RPO / RTO | ≤ 5 min / ≤ 1 h (Y1: restore‑from‑snapshot runbook; Y2: Aurora Global Database warm standby) |
| Per‑firm restore | Logical per‑firm export/import tool (also used for cell moves) |
| DR drills | Quarterly restore test into an isolated account, with checksum validation of the books |
| Customer backups | Google Drive / download (ch. 14). Gives customers confidence, which matters when moving from desktop software. |

## 17.6 Cost guardrails (early stage)
- Fargate Spot for workers. Savings Plans once usage is stable.
- S3 lifecycle rules. Log retention of 30 days hot.
- Per‑firm usage metering (`usage_counters`: vouchers, storage, AI tokens), used for both pricing and abuse detection.
