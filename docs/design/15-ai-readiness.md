# 15 · AI Readiness

AI is not built in Phase 0–1, but **the architecture is shaped now** so it slots in without rework. The settings screen already has an **"AI Integration Setup"** card.

## 15.1 What we do now so AI is easy later

| Foundation (built now) | Why it matters for AI |
|---|---|
| Clean, typed **domain events** (`voucher.posted`, …) via the outbox | The AI service subscribes to them and builds features, embeddings and anomaly baselines in near real time. |
| **Semantic layer** (datasets, dimensions, measures) | The LLM asks questions through safe, structured queries ("sales by party for Bleaching Earth this FY") and never through raw SQL. |
| **Preview endpoint** (`vouchers:preview`) + **drafts** | AI can propose a complete voucher. The engine validates it, and the human posts it. |
| `entry_mode = 'ai'` and `ai_suggestions` table | Every AI‑originated record is traceable and auditable. |
| **Permission‑scoped API** for everything | AI tools run with the *calling user's* rights, never as a superuser. |
| `pgvector` extension enabled, `embeddings` table reserved | Semantic search over parties, products, narrations and help docs without a new datastore. |
| Narration and categorisation history (bank rules, narration templates) | This is labelled training data for auto‑categorisation. |
| Attachments (bill images) linked to vouchers | Paired data (image → posted voucher) for OCR evaluation. |

## 15.2 AI use cases (prioritised)

| # | Use case | Input | Output | Value |
|---|---|---|---|---|
| 1 | **Bill photo → purchase voucher draft** | Mobile camera image | Party (matched by GSTIN), items, HSN, qty, rate, taxes → draft | Large time saving in data entry |
| 2 | **Bank statement auto‑categorisation** | Statement lines | Suggested account + voucher type + narration with confidence | Speeds up bank quick entry (screen 06) |
| 3 | **Ask your books (assistant)** | "What's my receivable from Maharashtra parties over 60 days?" | Answer + table + link to report | Owners on mobile |
| 4 | **Anomaly detection** | Ledger stream | Flags: duplicate bills, unusual amounts, rate deviations, negative cash, GST mismatch | Audit quality |
| 5 | **Cash‑flow forecast** | Outstanding, PDCs, historical patterns | 30/60/90‑day projection | Ratio/Cash‑flow analytics |
| 6 | **GSTR‑2B reconciliation** | 2B JSON vs purchases | Matched / mismatched / missing, with reasons | Compliance |
| 7 | **Margin & costing insights** | Product cost snapshots | "Hyper Clean margin fell to 24.6%; acid cost up 8%" | Extends screens 10b/10c |
| 8 | **Narration / account autocomplete** | Partial entry | Next‑field suggestions | Micro‑productivity |

## 15.3 Architecture

```mermaid
flowchart LR
  U[User: web/mobile] --> API[Core API]
  API -->|/ai/chat, /ai/extract| AIS[AI service - Python FastAPI]
  AIS --> GW[LLM gateway: provider routing, budgets, redaction, logging]
  GW --> LLM[(Claude models)]
  AIS -->|tool calls with user's delegated token| API
  AIS --> VEC[(pgvector embeddings)]
  OB[Outbox events] --> AIS
  AIS --> SUG[ai_suggestions] --> API
```

**Tool layer (what the assistant may call):**
`search_accounts`, `get_account_balance`, `run_analytics_query(dataset, dims, measures, filters)`, `get_report(code, params)`, `create_voucher_draft(payload)` (draft only), `explain_voucher(id)`.
Each tool maps to an existing REST endpoint, so authorization, RLS and audit apply automatically.

## 15.4 Guardrails

| Risk | Control |
|---|---|
| AI posts wrong entries | AI can **only create drafts or suggestions**. Posting requires a human action (the `ai.post` permission does not exist). |
| Data leakage across firms | Delegated token scoped to one firm, plus RLS. The vector search filter always includes `firm_id`. |
| Prompt injection (party names, narrations, OCR text) | Treat all data as untrusted. Tools are read‑only except draft creation. No tool can change settings or users. |
| Privacy / DPDP | Per‑firm `data_sharing_level`. PII redaction in the gateway. Provider with no‑training and zero‑retention terms. Requests from India‑region endpoints where available. |
| Cost runaway | Per‑firm monthly token budget (`ai_settings`). Caching. Smaller models for classification, larger models for reasoning. |
| Quality drift | `ai_feedback`, offline eval sets (bills with ground truth), and acceptance rate tracked per suggestion type |

## 15.5 Model choices (at time of writing)
- **Reasoning and assistant:** Claude Opus/Sonnet class models via the Anthropic API (or AWS Bedrock in ap‑south‑1 for residency).
- **Extraction (bill OCR):** a vision‑capable Claude model with a structured output schema (the zod schema → JSON schema from `packages/schemas`), plus deterministic validators (GSTIN checksum, totals tie‑out).
- **Classification (bank lines):** rules first (`bank_rules`), then a small model or embeddings + kNN on firm history, with the LLM only as a fallback.
- **Forecasting / anomalies:** classical ML (statsforecast, isolation forest) in the Python service. LLMs only *explain* the results.
