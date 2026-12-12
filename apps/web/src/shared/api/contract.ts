import type {
  Account,
  AccountInput,
  AsOnQuery,
  BalanceSheet,
  BookLedger,
  BookLedgerQuery,
  DayBook,
  Gstr1,
  Gstr3b,
  HsnSummary,
  TdsReport,
  Dashboard,
  Firm,
  Invoice,
  InvoiceListQuery,
  InvoiceSaveRequest,
  Ledger,
  LedgerQuery,
  Licence,
  LoginInput,
  Lookups,
  NewFirmInput,
  Outstanding,
  OutstandingQuery,
  PeriodQuery,
  Product,
  ProductInput,
  ProfitAndLoss,
  SavedView,
  SavedViewInput,
  SeriesNumbers,
  SessionUser,
  StockFacts,
  TrialBalance,
  Voucher,
  VoucherListQuery,
  VoucherSaveRequest,
} from "@fm/domain";

export { ApiError, isApiError, type ApiErrorCode, type FieldErrors } from "@fm/domain";

/**
 * The API surface of the web app. Today `mockApi` (src/mocks) implements it inside the browser; later an
 * HTTP client will. Each method's comment names the REST route it stands for (docs/design/11-api-design.md).
 *
 * Rules every implementation keeps:
 * - every method is async and returns plain JSON-serialisable values; money, quantities and rates are decimal strings;
 * - dates are ISO `yyyy-mm-dd`;
 * - a rejected call throws an `ApiError` (code, message, and per-field messages for forms).
 */
export interface ApiClient {
  auth: {
    /** POST /auth/login */
    login(input: LoginInput): Promise<SessionUser>;
    /** POST /auth/logout */
    logout(): Promise<void>;
  };

  firms: {
    /** GET /me/firms: the firms the signed-in user can open, with the net balance shown on the firm card. */
    list(): Promise<Firm[]>;
    /** GET /firms/:firmId */
    get(firmId: string): Promise<Firm>;
    /** POST /orgs/:orgId/firms: a new firm starts with the default chart of accounts. */
    create(input: NewFirmInput): Promise<Firm>;
  };

  accounts: {
    /** GET /firms/:firmId/accounts: every account with its live closing balance. */
    list(firmId: string): Promise<Account[]>;
    /** GET /firms/:firmId/accounts/:id: including the party profile and addresses. */
    get(firmId: string, accountId: string): Promise<Account>;
    /** POST /firms/:firmId/accounts */
    create(firmId: string, input: AccountInput): Promise<Account>;
    /** PATCH /firms/:firmId/accounts/:id */
    update(firmId: string, accountId: string, patch: Partial<AccountInput>): Promise<Account>;
  };

  products: {
    /** GET /firms/:firmId/products: the product master with live stock on hand. */
    list(firmId: string): Promise<Product[]>;
    /** GET /firms/:firmId/products/:id */
    get(firmId: string, productId: string): Promise<Product>;
    /** POST /firms/:firmId/products */
    create(firmId: string, input: ProductInput): Promise<Product>;
    /** PATCH /firms/:firmId/products/:id */
    update(firmId: string, productId: string, patch: Partial<ProductInput>): Promise<Product>;
  };

  lookups: {
    /** GET /firms/:firmId/lookups: books, payment modes, units, invoice types, charge and ledger accounts, series prefixes, transporters, e-way bill lists. */
    get(firmId: string): Promise<Lookups>;
  };

  series: {
    /** GET /firms/:firmId/vouchers/next-number: the next free number of every voucher and invoice series (a preview). */
    next(firmId: string): Promise<SeriesNumbers>;
  };

  vouchers: {
    /** GET /firms/:firmId/vouchers?book=cash: cash and bank vouchers, cancelled ones included. */
    list(firmId: string, query?: VoucherListQuery): Promise<Voucher[]>;
    /** GET /firms/:firmId/vouchers/:id: with its revisions (the "Audit" button). */
    get(firmId: string, id: string): Promise<Voucher>;
    /** POST /firms/:firmId/vouchers:batch: create (no id) or modify (id) several vouchers; numbers are assigned in order; all or nothing. */
    save(firmId: string, requests: VoucherSaveRequest[]): Promise<Voucher[]>;
    /** POST /firms/:firmId/vouchers/:id:cancel */
    cancel(firmId: string, id: string): Promise<Voucher>;
    /** DELETE /firms/:firmId/vouchers/:id */
    remove(firmId: string, id: string): Promise<void>;
    /** POST /firms/:firmId/vouchers/:id:audit */
    setAudited(firmId: string, id: string, audited: boolean): Promise<Voucher>;
  };

  invoices: {
    /** GET /firms/:firmId/invoices?kind=sales: sales or purchase invoices, cancelled ones included. */
    list(firmId: string, query?: InvoiceListQuery): Promise<Invoice[]>;
    /** GET /firms/:firmId/invoices/:id */
    get(firmId: string, id: string): Promise<Invoice>;
    /** POST /firms/:firmId/invoices (PUT …/:id to modify): the server recomputes totals, assigns or checks the number, and rejects a duplicate number in the series. */
    save(firmId: string, request: InvoiceSaveRequest): Promise<Invoice>;
    /** POST /firms/:firmId/invoices/:id:cancel */
    cancel(firmId: string, id: string): Promise<Invoice>;
  };

  dashboard: {
    /** GET /firms/:firmId/dashboard: tiles, cash and bank books, licence (one round trip). */
    get(firmId: string): Promise<Dashboard>;
  };

  reports: {
    /** GET /firms/:firmId/reports/ledger?accountId=&from=&to= */
    ledger(firmId: string, query: LedgerQuery): Promise<Ledger>;
    /** GET /firms/:firmId/reports/trial-balance?asOn= */
    trialBalance(firmId: string, query?: Partial<AsOnQuery>): Promise<TrialBalance>;
    /** GET /firms/:firmId/reports/profit-loss?from=&to= */
    profitAndLoss(firmId: string, query: PeriodQuery): Promise<ProfitAndLoss>;
    /** GET /firms/:firmId/reports/balance-sheet?asOn= */
    balanceSheet(firmId: string, query: AsOnQuery): Promise<BalanceSheet>;
    /** GET /firms/:firmId/reports/outstanding?side=receivable&asOn= */
    outstanding(firmId: string, query: OutstandingQuery): Promise<Outstanding>;
    /** GET /firms/:firmId/reports/day-book?from=&to= */
    dayBook(firmId: string, query: PeriodQuery): Promise<DayBook>;
    /** GET /firms/:firmId/reports/book-ledger?book=cash|bank&accountId=&from=&to= */
    bookLedger(firmId: string, query: BookLedgerQuery): Promise<BookLedger>;
    /** GET /firms/:firmId/reports/gst/gstr-1?from=&to= */
    gstr1(firmId: string, query: PeriodQuery): Promise<Gstr1>;
    /** GET /firms/:firmId/reports/gst/gstr-3b?from=&to= */
    gstr3b(firmId: string, query: PeriodQuery): Promise<Gstr3b>;
    /** GET /firms/:firmId/reports/gst/hsn-summary?from=&to= */
    hsnSummary(firmId: string, query: PeriodQuery): Promise<HsnSummary>;
    /** GET /firms/:firmId/reports/tds?from=&to= */
    tds(firmId: string, query: PeriodQuery): Promise<TdsReport>;
  };

  analytics: {
    /** GET /firms/:firmId/analytics/stock-facts: raw stock facts (seeded aggregates + invoice movements); the client calculates from them. */
    stockFacts(firmId: string): Promise<StockFacts>;
    /** GET /firms/:firmId/saved-views */
    listViews(firmId: string): Promise<SavedView[]>;
    /** POST /firms/:firmId/saved-views: a view with the same name is overwritten; the definition is opaque JSON. */
    saveView(firmId: string, input: SavedViewInput): Promise<SavedView>;
    /** DELETE /firms/:firmId/saved-views/:id */
    deleteView(firmId: string, id: string): Promise<void>;
  };

  settings: {
    /** GET /orgs/:orgId/licence */
    licence(): Promise<Licence>;
    /** POST /demo/reset: demo environments only, restores the sample data. */
    resetDemoData(): Promise<void>;
  };
}
