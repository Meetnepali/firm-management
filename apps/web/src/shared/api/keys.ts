import type { AsOnQuery, Book, BookLedgerQuery, InvoiceKind, LedgerQuery, OutstandingQuery, PeriodQuery } from "@fm/domain";

/**
 * Query key factory. Every firm-scoped key starts with `["firm", firmId, …]`, so one prefix invalidates
 * or drops everything a firm owns.
 */
export const keys = {
  /** The firm list (firm selection screen); not firm-scoped. */
  firms: () => ["firms"] as const,
  licence: () => ["licence"] as const,

  /** Prefix of everything that belongs to one firm. */
  firm: (firmId: string) => ["firm", firmId] as const,
  firmDetail: (firmId: string) => ["firm", firmId, "detail"] as const,

  accounts: (firmId: string) => ["firm", firmId, "accounts"] as const,
  products: (firmId: string) => ["firm", firmId, "products"] as const,
  lookups: (firmId: string) => ["firm", firmId, "lookups"] as const,
  series: (firmId: string) => ["firm", firmId, "series"] as const,

  /** All voucher queries of the firm. */
  vouchers: (firmId: string) => ["firm", firmId, "vouchers"] as const,
  voucherList: (firmId: string, book: Book | null) => ["firm", firmId, "vouchers", "list", book] as const,

  /** All invoice queries of the firm. */
  invoices: (firmId: string) => ["firm", firmId, "invoices"] as const,
  invoiceList: (firmId: string, kind: InvoiceKind | null) => ["firm", firmId, "invoices", "list", kind] as const,

  dashboard: (firmId: string) => ["firm", firmId, "dashboard"] as const,

  /** All report queries of the firm. */
  reports: (firmId: string) => ["firm", firmId, "reports"] as const,
  ledger: (firmId: string, query: LedgerQuery) => ["firm", firmId, "reports", "ledger", query.accountId, query.from, query.to] as const,
  trialBalance: (firmId: string, asOn: string | null) => ["firm", firmId, "reports", "trial-balance", asOn] as const,
  profitAndLoss: (firmId: string, query: PeriodQuery) => ["firm", firmId, "reports", "profit-loss", query.from, query.to] as const,
  balanceSheet: (firmId: string, query: AsOnQuery) => ["firm", firmId, "reports", "balance-sheet", query.asOn] as const,
  outstanding: (firmId: string, query: OutstandingQuery) => ["firm", firmId, "reports", "outstanding", query.side ?? "receivable", query.asOn] as const,

  dayBook: (firmId: string, query: PeriodQuery) => ["firm", firmId, "reports", "day-book", query.from, query.to] as const,
  bookLedger: (firmId: string, query: BookLedgerQuery) => ["firm", firmId, "reports", "book-ledger", query.book, query.accountId ?? null, query.from, query.to] as const,
  gstr1: (firmId: string, query: PeriodQuery) => ["firm", firmId, "reports", "gstr-1", query.from, query.to] as const,
  gstr3b: (firmId: string, query: PeriodQuery) => ["firm", firmId, "reports", "gstr-3b", query.from, query.to] as const,
  hsnSummary: (firmId: string, query: PeriodQuery) => ["firm", firmId, "reports", "hsn-summary", query.from, query.to] as const,
  tds: (firmId: string, query: PeriodQuery) => ["firm", firmId, "reports", "tds", query.from, query.to] as const,

  stockFacts: (firmId: string) => ["firm", firmId, "analytics", "stock-facts"] as const,
  savedViews: (firmId: string) => ["firm", firmId, "analytics", "saved-views"] as const,
};
