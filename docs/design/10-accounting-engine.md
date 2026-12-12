# 10 · Accounting Engine & Business Rules

## 10.1 Voucher lifecycle

```mermaid
stateDiagram-v2
  [*] --> draft: create (web/mobile offline/import/AI suggestion)
  draft --> draft: edit (no number, no postings)
  draft --> posted: post (allocate number, ledger + stock + tax, outbox)
  posted --> posted: modify (new revision, repost batch)
  posted --> cancelled: cancel (number kept, postings reversed to zero, reason required)
  draft --> [*]: delete (hard delete allowed)
  posted --> void: admin purge (only if never shared/filed & policy allows; audited)
```

| Action | Allowed when | Effect |
|---|---|---|
| **Save (F2)** | User has the create or modify permission, date is not locked, FY is open | Draft → posted in one step for normal desktop entry. Drafts exist mainly for mobile offline, imports and AI. |
| **Modify** | Posted, not period‑locked, within the user's edit window, e‑Invoice not generated (or cancel first) | `version + 1`, snapshot into `voucher_revisions`, repost batch |
| **Copy** | Any | New draft prefilled with today's working date and the next number |
| **Cancel** | Posted | Keeps its number (GST continuity). Ledger, stock and tax rows are removed or reversed. The voucher shows as "Cancelled" in lists. |
| **Delete** | Draft only (default). Posted only if the firm setting `allow_delete_posted` is on and the user has the permission; it is audited and the number becomes a gap. | |

## 10.2 Posting rules by voucher kind

The posting engine is a **pure function** `post(voucher, context) → { ledgerEntries[], stockMovements[], taxLines[], billRefs[] }`. It is unit‑tested without a database and then persisted in one transaction.

| base_kind | Ledger (Dr / Cr) | Stock |
|---|---|---|
| **Payment** (cash/bank) | Each line account **Dr** amount · TDS Payable **Cr** tds · Book **Cr** net | — |
| **Receipt** | Book **Dr** net · TDS Receivable **Dr** tds · each line account **Cr** amount | — |
| **Contra** | Destination book **Dr** · source book **Cr** | — |
| **Journal** | As entered (ΣDr = ΣCr required) | — |
| **Sales** | Party **Dr** grand total (or Cash for cash sales) · Sales A/c **Cr** taxable · Output IGST or CGST+SGST **Cr** · charges ± · Round Off ± | Out at cost |
| **Purchase** | Purchase A/c **Dr** taxable · Input GST **Dr** (or RCM liability) · charges · Party **Cr** | In at landed cost |
| **Sales return / Credit note** | Reverse of sales | In |
| **Purchase return / Debit note** | Reverse of purchase | Out |
| **Delivery challan** | none | Out (or to an "in transit" godown) |
| **Order / Quotation** | none | none (commitments only) |
| **Production** (later) | WIP / stock adjustment entries (configurable) | Consume inputs out, finished goods in at BOM cost |

### GST decision (shared package `@fm/gst`)
```
firmState = firm.state.gst_state_code          // 24 (Gujarat)
posState  = voucher.place_of_supply.gst_code   // 27 (Maharashtra)
if invoice_type in (export, sez)          → IGST (or zero-rated LUT)
else if firmState == posState             → CGST = SGST = rate/2
else                                      → IGST = rate
Reverse charge → tax posted to RCM payable, not charged to party
```
Tax is computed **per item** (rate × taxable value after apportioned discounts and charges), rounded to 2 decimals per line, then summed per HSN and rate into `voucher_tax_lines`.

## 10.3 Worked examples from the designs

### Example A — Cash Payment `C / 62` (screen 04)
*A K Soni · Payment · ₹12,500.00 · Dr · Cash · "Labour advance"*

| Account | Debit | Credit |
|---|---|---|
| A K Soni | 12,500.00 | |
| Cash | | 12,500.00 |

### Example B — Cash Receipt `C / 64`
*Abhi Thakkar · Receipt · ₹25,000.00 · Cr · "Cash received"*

| Account | Debit | Credit |
|---|---|---|
| Cash | 25,000.00 | |
| Abhi Thakkar | | 25,000.00 |

The list footer matches: Receipts ₹25,000.00 Cr, and Payments ₹24,340.00 Dr (12,500 + 8,200 + 3,640).

### Example C — Payment with TDS (form 05 supports it)
*Pay contractor ₹50,000, TDS 194C 1% = ₹500, net ₹49,500*

| Account | Debit | Credit |
|---|---|---|
| Contractor | 50,000.00 | |
| TDS Payable 194C | | 500.00 |
| Cash | | 49,500.00 |

This also inserts a row into `tds_deductions`.

### Example D — Sales Invoice `AD / 209` (screen 07)
*Frigorifico Allana Pvt Ltd (Maharashtra, GSTIN 27AAACF0861F1ZY) · firm in Gujarat → **IGST** · Activated Bleaching Earth, HSN 38029019, 35,000 Kg × ₹29.00 = ₹10,15,000.00 · IGST 18% = ₹1,82,700.00 · Bill ₹11,97,700.00*

| Account | Debit | Credit |
|---|---|---|
| Frigorifico Allana Pvt Ltd | 11,97,700.00 | |
| Sales A/c | | 10,15,000.00 |
| Output IGST 18% | | 1,82,700.00 |
| **Total** | **11,97,700.00** | **11,97,700.00** |

Other writes in the same transaction:
- `stock_movements`: Bleaching Earth (Pure Choice), **out 35,000 Kg** at weighted‑average cost ₹19.33 = ₹6,76,550.00 value.
- `voucher_tax_lines`: HSN 38029019, rate 18, taxable 10,15,000, IGST 1,82,700.
- `bill_references`: AD/209, ₹11,97,700 Dr, due date = invoice date + 30 days (payment terms).
- `outbox_events`: `voucher.posted`. Consumers then render the PDF, refresh the KPI snapshot, prompt for the E‑Way Bill (value > ₹50,000), and e‑Invoice if applicable.

### Example E — Bank quick entry `B / 1113` (screen 06)
*16/11/2026 · Payment · Jagdish Amaliyar · NEFT · amount X*
→ Jagdish Amaliyar Dr X / HDFC C/A Cr X, plus `voucher_payment_details(mode = NEFT)`.
A grid of 20 rows becomes **20 vouchers** saved through one batch request with per‑row idempotency keys. Each row succeeds or fails on its own (*Saved* vs *Modified but not saved*).

## 10.4 Voucher numbering (gapless, concurrent‑safe)

```sql
-- inside the posting transaction
UPDATE number_series
   SET next_number = next_number + 1
 WHERE firm_id = $1 AND id = $2
RETURNING next_number - 1 AS allocated;
```
- The row lock serialises allocation **per series only**. Different firms and different series never contend with each other.
- Allocation happens **at post time**, never at form open. The "Next voucher no. C/66" on screen is a preview, and the UI shows the real number in the save response.
- Manual numbering mode: the user types the number, and uniqueness is checked by `UNIQUE (firm_id, series_id, voucher_number)`.
- Offline mobile drafts carry no number until they sync.
- GST rule checks: at most 16 characters, unique per FY, and allowed characters only (`A‑Z 0‑9 / -`).

## 10.5 Balances & reports

- **Running ledger** (Ledger report): opening balance for the FY + the window of `ledger_entries` ordered by `(entry_date, voucher_number, id)`, with a window function for the running balance.
- **As‑on balance** (pickers, dashboard): `opening + Σ monthly rollups before the month + Σ daily rows in the month up to the date`. That is at most about 12 + 31 rows, so it is O(1) in practice.
- **Trial Balance / P&L / Balance Sheet**: aggregate `account_balances_*` by `account_groups.path` (ltree rollup). Closing stock comes from `stock_balances` valuation.
- **Outstanding**: the `bill_outstanding` view with ageing buckets 0–30 / 31–60 / 61–90 / 90+.

## 10.6 Financial year close & carry forward

1. Pre‑checks: no drafts in the FY, all bank reconciliations done (warning only), stock valuation computed.
2. Compute closing balances for balance‑sheet accounts. Transfer P&L to capital or reserves (configurable).
3. Write `opening_balances` for the new FY, open `bill_references` carry forward, and `opening_stock` per product and godown.
4. Create the new FY's `number_series` (reset or continue numbering, per voucher type).
5. Mark the FY `closed`. It can be **re‑opened** by an Owner, which triggers recalculation of the next FY's openings (an async job with a progress bar).

**Both FYs stay open in parallel during April–September.** This is common in India, because last‑year entries keep arriving until the audit. A change to an old FY automatically updates the new FY's openings through the `fy.balances.changed` event.

## 10.7 Validation rules (sample)

| Rule | Where |
|---|---|
| ΣDr = ΣCr per voucher (≤ 0.00 tolerance after round off) | Domain + DB deferred trigger |
| Date inside an open FY and after `period_locks` | Domain |
| Book account must have `is_book = true` and the user must be allowed that book | Domain + ABAC |
| GSTIN checksum and state code match the party state | `@fm/gst` (client + server) |
| Credit limit exceeded → warn or block (setting) | Domain |
| Negative stock → warn or block (setting) | Inventory |
| E‑Way Bill required when goods > ₹50,000 and inter‑state (configurable) | Tax module |
| TDS threshold crossing (single and annual) → suggest a deduction | Tax module |
| Duplicate purchase bill (same party + party_ref_no + FY) | Domain (unique index) |
