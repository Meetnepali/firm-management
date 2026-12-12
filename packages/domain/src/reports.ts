import { add as addMoney, type Money } from "@fm/money";
import type { AccountGroupId } from "./account";

// ── Ledger ──────────────────────────────────────────────────────────────────────────────────────

export type DocType = "cash" | "bank" | "sales" | "purchase" | "journal";
/** Label of the "Voucher type" column. */
export type LedgerVoucherType = "Receipt" | "Payment" | "Contra" | "Journal" | "Sales" | "Purchase";

/** The document behind a ledger row. */
export interface LedgerEntry {
  /** Unique per row (a document can touch an account more than once). */
  id: string;
  /** ISO yyyy-mm-dd */
  date: string;
  voucherType: LedgerVoucherType;
  /** "C / 61", "AD / 209", "J / 9" */
  voucherNo: string;
  narration: string;
  docType: DocType;
  /** Id of the voucher / invoice / journal entry, to open it. */
  docId: string;
}

export interface LedgerRow {
  entry: LedgerEntry;
  /** The other side of the posting (account names). */
  particulars: string;
  debit: Money | null;
  credit: Money | null;
  /** Running balance after this row; positive = Dr. */
  balance: Money;
}

export interface Ledger {
  accountId: string;
  accountName: string;
  from: string;
  to: string;
  /** Balance brought forward at `from`; positive = Dr. */
  opening: Money;
  rows: LedgerRow[];
  totalDebit: Money;
  totalCredit: Money;
  closing: Money;
}

export interface LedgerQuery {
  accountId: string;
  /** ISO yyyy-mm-dd, inclusive */
  from: string;
  to: string;
}

export interface TrialBalanceRow {
  accountId: string;
  name: string;
  group: AccountGroupId;
  debit: Money;
  credit: Money;
}

export interface TrialBalance {
  asOn: string | null;
  rows: TrialBalanceRow[];
  totalDebit: Money;
  totalCredit: Money;
}

// ── Two-sided statements (Profit & Loss, Balance Sheet) ─────────────────────────────────────────

export interface StatementLine {
  label: string;
  amount: Money;
  /** The account behind the line, when it is a single account (to drill into its ledger). */
  accountId?: string;
}

export interface StatementGroup {
  label: string;
  lines: StatementLine[];
}

export interface StatementSide {
  title: string;
  groups: StatementGroup[];
}

export interface Statement {
  left: StatementSide;
  right: StatementSide;
}

export interface ProfitAndLoss extends Statement {
  from: string;
  to: string;
  /** Income less expenses; negative = net loss. */
  netProfit: Money;
}

export interface BalanceSheet extends Statement {
  asOn: string;
}

export interface PeriodQuery {
  /** ISO yyyy-mm-dd, inclusive */
  from: string;
  to: string;
}

export interface AsOnQuery {
  /** ISO yyyy-mm-dd */
  asOn: string;
}

export const statementGroupTotal = (group: StatementGroup): Money => group.lines.reduce<Money>((acc, l) => addMoney(acc, l.amount), "0.00");
export const statementSideTotal = (side: StatementSide): Money => side.groups.reduce<Money>((acc, g) => addMoney(acc, statementGroupTotal(g)), "0.00");

// ── Outstanding (receivables / payables ageing) ─────────────────────────────────────────────────

export const AGEING_BUCKETS = ["0–30 days", "31–60 days", "61–90 days", "Over 90 days"] as const;
export type AgeingBuckets = [Money, Money, Money, Money];
export type OutstandingSide = "receivable" | "payable";

/** One bill that is still (partly) unpaid. */
export interface OpenBill {
  /** "AD / 204", or the reference of an opening bill. */
  ref: string;
  /** ISO yyyy-mm-dd */
  date: string;
  amount: Money;
  /** Still unpaid after receipts were set off against the oldest bills first. */
  pending: Money;
  /** Days from the bill date to the as-on date. */
  ageDays: number;
}

export interface OutstandingRow {
  /** Account id of the party. */
  id: string;
  party: string;
  /** Pending amount per ageing bucket, in the order of AGEING_BUCKETS. */
  buckets: AgeingBuckets;
  total: Money;
  bills: OpenBill[];
}

export interface Outstanding {
  asOn: string;
  side: OutstandingSide;
  rows: OutstandingRow[];
  bucketTotals: AgeingBuckets;
  total: Money;
}

export interface OutstandingQuery {
  /** ISO yyyy-mm-dd */
  asOn: string;
  /** Defaults to "receivable". */
  side?: OutstandingSide;
}

export const outstandingRowTotal = (row: Pick<OutstandingRow, "buckets">): Money => row.buckets.reduce<Money>((acc, b) => addMoney(acc, b), "0.00");

// ── Day book, cash book, bank book ──────────────────────────────────────────────────────────────

export interface DayBookLine {
  accountId: string;
  account: string;
  narration: string;
  debit: Money | null;
  credit: Money | null;
}

/** One posted document with its balanced Dr/Cr lines. */
export interface DayBookDocument {
  docType: DocType;
  /** Id of the voucher / invoice / journal entry, to open it. */
  docId: string;
  /** ISO yyyy-mm-dd */
  date: string;
  voucherType: LedgerVoucherType;
  voucherNo: string;
  lines: DayBookLine[];
}

export interface DayBook {
  from: string;
  to: string;
  /** In date order. */
  documents: DayBookDocument[];
  totalDebit: Money;
  totalCredit: Money;
}

export type CashBankBook = "cash" | "bank";

export interface BookLedgerQuery extends PeriodQuery {
  book: CashBankBook;
  /** Which cash / bank account; defaults to the account the book's vouchers are entered in. */
  accountId?: string;
}

/** Cash book or bank book: the ledger of one cash / bank account (debit = receipts, credit = payments). */
export interface BookLedger extends Ledger {
  book: CashBankBook;
  /** The accounts the book can be shown for. */
  accounts: Array<{ id: string; name: string }>;
}

// ── GST ─────────────────────────────────────────────────────────────────────────────────────────

export interface GstAmounts {
  taxableValue: Money;
  igst: Money;
  cgst: Money;
  sgst: Money;
  /** igst + cgst + sgst */
  tax: Money;
}

/** One invoice of a GST return. */
export interface GstInvoiceRow extends GstAmounts {
  invoiceId: string;
  kind: "sales" | "purchase";
  invoiceNo: string;
  /** ISO yyyy-mm-dd */
  date: string;
  partyId: string;
  party: string;
  /** Empty for an unregistered party. */
  gstin: string;
  /** GST state code and name, e.g. "27" / "Maharashtra". */
  placeOfSupply: string;
  placeOfSupplyName: string;
  /** Bill amount including tax and round-off. */
  invoiceValue: Money;
}

/** Supplies to unregistered parties, summarised by place of supply and rate. */
export interface GstB2cRow extends GstAmounts {
  placeOfSupply: string;
  placeOfSupplyName: string;
  /** GST rate in percent. */
  rate: string;
  invoices: number;
}

/** GSTR-1: outward supplies of the period, from the sales invoices in the books. */
export interface Gstr1 {
  from: string;
  to: string;
  b2b: GstInvoiceRow[];
  b2bTotals: GstAmounts;
  b2c: GstB2cRow[];
  b2cTotals: GstAmounts;
  totals: GstAmounts;
  /**
   * Output tax that is in the books only as an opening balance (periods before the first invoice
   * document): it has no invoices to list. "0.00" when there is none.
   */
  broughtForwardTax: Money;
}

export interface Gstr3bSection extends GstAmounts {
  invoices: number;
}

/** GSTR-3B summary: output tax, input tax credit and the difference, per tax head. */
export interface Gstr3b {
  from: string;
  to: string;
  outward: Gstr3bSection;
  inputCredit: Gstr3bSection;
  /** Output less input per head; negative = credit to carry forward. */
  net: Pick<GstAmounts, "igst" | "cgst" | "sgst" | "tax">;
  /** Output and input tax brought forward as opening balances (no documents behind them). */
  broughtForward: { output: Money; input: Money };
}

export interface HsnRow extends GstAmounts {
  /** Empty for the row of other charges (freight, packing …), which belong to no HSN. */
  hsn: string;
  description: string;
  /** Short unit, e.g. "Kg"; empty when the row has no quantity. */
  unit: string;
  quantity: string;
  /** GST rate in percent. */
  rate: string;
}

/** HSN-wise summary of outward supplies. Its totals equal the totals of GSTR-1. */
export interface HsnSummary {
  from: string;
  to: string;
  rows: HsnRow[];
  totals: GstAmounts;
  broughtForwardTax: Money;
}

// ── TDS ─────────────────────────────────────────────────────────────────────────────────────────

/** One voucher line on which TDS was deducted from a payment. */
export interface TdsVoucherRow {
  /** Unique per row. */
  id: string;
  voucherId: string;
  book: CashBankBook;
  voucherNo: string;
  /** ISO yyyy-mm-dd */
  date: string;
  partyId: string;
  party: string;
  pan: string;
  narration: string;
  /** Amount of the bill / payment before TDS. */
  amount: Money;
  tds: Money;
  /** Paid out: amount − tds. */
  net: Money;
}

export interface TdsPartyRow {
  partyId: string;
  party: string;
  pan: string;
  vouchers: number;
  amount: Money;
  tds: Money;
}

/**
 * TDS deducted on payments in a period (posted to TDS payable). Vouchers carry a TDS amount but no
 * section, so the report cannot be split by section: `sectionRecorded` is false.
 */
export interface TdsReport {
  from: string;
  to: string;
  sectionRecorded: boolean;
  vouchers: TdsVoucherRow[];
  parties: TdsPartyRow[];
  totalAmount: Money;
  totalTds: Money;
  payableAccountId: string;
  /** TDS payable brought forward as an opening balance (no vouchers behind it), as a positive amount. */
  broughtForward: Money;
  /** TDS that customers deducted from receipts in the period (posted to TDS receivable). */
  receivableAccountId: string;
  receivableTds: Money;
}
