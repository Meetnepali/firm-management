import type {
  Account,
  Book,
  BookConfig,
  CostHead,
  CostLine,
  DayMovement,
  DrCr,
  EntryType,
  EwayOptions,
  Firm,
  Invoice,
  InvoiceKind,
  MonthMovement,
  Product,
  ProductFamily,
  ProductGroup,
  RatePoint,
  SavedView,
  Series,
  SessionUser,
  TaxId,
  Transporter,
  Voucher,
} from "@fm/domain";
import type { Money } from "@fm/money";

/**
 * The shapes stored in the mock database. They are the API entities minus everything that is derived
 * from the postings (balances, stock on hand): those are computed on every read by ledger.ts / stock.ts.
 */

/** firms row. The net balance on the firm card is derived: `netBalanceOffset` + cash + receivables. */
export type FirmRecord = Omit<Firm, "netBalance"> & { netBalanceOffset: Money };

/** accounts ⨝ party_profiles: has the opening balance, never the closing one. */
export type AccountRecord = Omit<Account, "balance" | "stateCode">;

/** A bill brought forward with a party's opening balance (bill-by-bill outstanding). */
export interface OpeningBill {
  id: string;
  accountId: string;
  /** "AD / 196" */
  ref: string;
  /** ISO yyyy-mm-dd */
  date: string;
  amount: Money;
}

export type ProductRecord = Omit<Product, "stockQ1" | "stockQ2" | "stockValue" | "costRate"> & {
  /** Valuation rate when the product has no cost build-up (then the landed cost is used). Defaults to the purchase rate. */
  costRate?: string;
};

export interface JournalLine {
  accountId: string;
  drCr: DrCr;
  amount: Money;
}

/** A journal entry: plain Dr/Cr lines that add up to zero. */
export interface JournalEntry {
  id: string;
  /** "J / 9" */
  number: string;
  /** ISO yyyy-mm-dd */
  date: string;
  narration: string;
  lines: JournalLine[];
}

/** Customer / supplier volume of a product. Kept as quantity and value so an average rate can be recomputed. */
export interface PartyVolumeRecord {
  partyId?: string;
  party: string;
  qty: string;
  value: string;
}

/**
 * Analytics-only facts of one product. Movement, day movement and party volumes hold what is NOT
 * explained by an invoice in the books (production, consumption, older history): the invoices are added on read.
 */
export interface StockFactsRecord {
  description: string;
  costHeads: CostHead[];
  costLines: CostLine[];
  periodOpening: string;
  inwardType: EntryType;
  outwardType: EntryType;
  movement: MonthMovement[];
  daily: DayMovement[];
  rateHistory: RatePoint[];
  parties: PartyVolumeRecord[];
  lastSale?: { voucherNo: string; date: string };
  lastMovementDate: string;
}

export interface StockBooks {
  period: { from: string; to: string };
  dailyRange: { from: string; to: string };
  slowMovingDays: number;
  altUnit: { label: string; perBase: string };
  groups: ProductGroup[];
  families: ProductFamily[];
  /** Value of stock that is not itemised in the product master (stores, packing, work in progress). */
  unitemisedValue: Money;
  /** Keyed by product id; products without an entry are not part of stock analytics. */
  facts: Record<string, StockFactsRecord>;
}

/** Which ledger accounts the posting engine uses, and the firm's option lists. */
export interface BooksConfig {
  /** First day of the financial year, ISO yyyy-mm-dd. Opening balances are as on this date. */
  fyStart: string;
  books: Record<Book, BookConfig>;
  invoiceSeries: Record<InvoiceKind, string[]>;
  /** Sales / purchase ledger account ids offered on the invoice form. */
  ledgerAccounts: Record<InvoiceKind, string[]>;
  /** Charge account id (invoice form) → ledger account it is posted to, per invoice kind. */
  chargeLedger: Record<string, Record<InvoiceKind, string>>;
  taxAccounts: { output: Record<TaxId, string>; input: Record<TaxId, string> };
  cashAccountId: string;
  tdsPayableAccountId: string;
  tdsReceivableAccountId: string;
  roundOffAccountId: string;
  capitalAccountId: string;
  transporters: Transporter[];
  eway: EwayOptions;
}

/** Everything one firm owns. */
export interface FirmBooks {
  firmId: string;
  /** GST state code of the firm. */
  stateCode: string;
  config: BooksConfig;
  accounts: AccountRecord[];
  openingBills: OpeningBill[];
  products: ProductRecord[];
  stock: StockBooks;
  vouchers: Voucher[];
  invoices: Invoice[];
  journals: JournalEntry[];
  /** number_series.next_number; invoice keys are `${kind}:${prefix}`. */
  series: { vouchers: Record<Series, number>; invoices: Record<string, number> };
  savedViews: SavedView[];
  nextViewId: number;
}

/** The whole database: one JSON document. */
export interface Database {
  version: number;
  /** The signed-in user, as the server knows it from the session (used for audit trails). */
  user: SessionUser | null;
  firms: FirmRecord[];
  books: Record<string, FirmBooks>;
}
