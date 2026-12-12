import { gstinCheckChar } from "@fm/gst";
import type { AccountGroupId, AccountKind, EwayOptions, Licence, Transporter } from "@fm/domain";
import type { Money } from "@fm/money";
import type { AccountRecord, BooksConfig } from "../types";

/** The working date of the sample data ("Change Current Date" default). */
export const DEMO_DATE = "2026-11-16";

/** Organisation-level subscription (same for every firm). */
export const LICENCE: Licence = { licenceNo: "PN230331026", activatedOn: "2023-04-28", validTill: "2027-04-26" };

/** Account row before its opening balance is known. */
export type AccountSeed = Omit<AccountRecord, "openingBalance">;

export const account = (id: string, name: string, kind: AccountKind, group: AccountGroupId, extra: Partial<AccountSeed> = {}): AccountSeed => ({ id, name, kind, group, ...extra });

/** A valid GSTIN from its first 14 characters (the 15th is a check character). */
export const gstin = (first14: string): string => `${first14}${gstinCheckChar(first14)}`;

/** A registered party: GSTIN and PAN from the state code and PAN. */
export const party = (id: string, name: string, group: "sundry-debtors" | "sundry-creditors", stateCode: string, pan: string, city: string, state: string, extra: Partial<AccountSeed> = {}): AccountSeed =>
  account(id, name, "party", group, { gstin: gstin(`${stateCode}${pan}1Z`), pan, city, state, ...extra });

/**
 * Ledger accounts every firm starts with: what the posting engine needs (sales, purchase, taxes, TDS,
 * round off, the invoice charges) plus cash, a bank book, stock and capital.
 */
export const standardAccounts = (): AccountSeed[] => [
  account("cash", "Cash", "cash", "cash"),
  account("bank", "Bank", "bank", "bank-accounts"),
  account("partners-capital", "Partners' capital", "other", "capital"),
  account("output-igst", "Output IGST", "tax", "gst-payable"),
  account("output-cgst", "Output CGST", "tax", "gst-payable"),
  account("output-sgst", "Output SGST", "tax", "gst-payable"),
  account("tds-payable", "TDS Payable", "tax", "tds-payable"),
  account("stock", "Stock-in-hand", "other", "stock"),
  account("input-igst", "Input IGST", "tax", "gst-input"),
  account("input-cgst", "Input CGST", "tax", "gst-input"),
  account("input-sgst", "Input SGST", "tax", "gst-input"),
  account("tds-receivable", "TDS Receivable", "tax", "deposits-advances"),
  account("sales", "Sales", "income", "sales"),
  account("discount-received", "Discount Received", "income", "indirect-income"),
  account("purchase", "Purchase", "expense", "purchase"),
  account("freight", "Freight Outward", "expense", "direct-expenses"),
  account("freight-inward", "Freight Inward", "expense", "direct-expenses"),
  account("insurance-charges", "Insurance & other charges", "expense", "direct-expenses"),
  account("packing-forwarding", "Packing & forwarding", "expense", "direct-expenses"),
  account("loading-unloading", "Loading / unloading", "expense", "direct-expenses"),
  account("office-exp", "Office Expenses", "expense", "indirect-expenses"),
  account("discount-allowed", "Discount Allowed", "expense", "indirect-expenses"),
  account("round-off", "Round Off", "expense", "indirect-expenses"),
];

export const EWAY_OPTIONS: EwayOptions = {
  fromAddresses: ["Same as company address"],
  transportModes: ["Road", "Rail", "Air", "Ship"],
  vehicleTypes: ["Regular", "Over Dimensional Cargo"],
  transactionTypes: ["Regular", "Bill To - Ship To", "Bill From - Dispatch From", "Combination of 2 and 3"],
};

/** The posting configuration that goes with `standardAccounts`. */
export const standardConfig = (fyStart: string, transporters: Transporter[] = []): BooksConfig => ({
  fyStart,
  books: {
    cash: { book: "cash", series: "C", bookAccountId: "cash", hasPaymentDetails: false },
    bank: { book: "bank", series: "B", bookAccountId: "bank", hasPaymentDetails: true },
  },
  invoiceSeries: { sales: ["INV"], purchase: ["PUR"] },
  ledgerAccounts: { sales: ["sales"], purchase: ["purchase"] },
  chargeLedger: {
    // A discount given is an expense, a discount received is income; freight charged to a customer recovers freight outward.
    discount: { sales: "discount-allowed", purchase: "discount-received" },
    insurance: { sales: "insurance-charges", purchase: "insurance-charges" },
    freight: { sales: "freight", purchase: "freight-inward" },
    packing: { sales: "packing-forwarding", purchase: "packing-forwarding" },
    loading: { sales: "loading-unloading", purchase: "loading-unloading" },
  },
  taxAccounts: {
    output: { igst: "output-igst", cgst: "output-cgst", sgst: "output-sgst" },
    input: { igst: "input-igst", cgst: "input-cgst", sgst: "input-sgst" },
  },
  cashAccountId: "cash",
  tdsPayableAccountId: "tds-payable",
  tdsReceivableAccountId: "tds-receivable",
  roundOffAccountId: "round-off",
  capitalAccountId: "partners-capital",
  transporters,
  eway: EWAY_OPTIONS,
});

/** "FY 2026–27" → "2026-04-01" */
export const fyStartOf = (fyLabel: string): string => `${/\d{4}/.exec(fyLabel)?.[0] ?? DEMO_DATE.slice(0, 4)}-04-01`;

export const withOpening = (seed: AccountSeed, openingBalance: Money): AccountRecord => ({ ...seed, openingBalance });
