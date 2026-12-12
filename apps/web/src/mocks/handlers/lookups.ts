import { CHARGE_ACCOUNTS, DEFAULT_PAYMENT_MODE, INVOICE_TYPES, PAYMENT_MODES, type InvoiceKind, type LedgerAccountOption, type Lookups, type SeriesNumbers } from "@fm/domain";
import { booksOf } from "../db";
import { accountOf } from "../ledger";
import { UNITS } from "../stock";
import type { FirmBooks } from "../types";

const ledgerOptions = (books: FirmBooks, kind: InvoiceKind): LedgerAccountOption[] =>
  books.config.ledgerAccounts[kind].flatMap((id) => {
    const account = accountOf(books, id);
    return account ? [{ id, name: account.name }] : [];
  });

/** Everything the voucher and invoice forms read from lookup tables, in one round trip. */
export function get(firmId: string): Lookups {
  const books = booksOf(firmId);
  const cfg = books.config;
  return {
    firmStateCode: books.stateCode,
    books: cfg.books,
    paymentModes: PAYMENT_MODES,
    defaultPaymentMode: DEFAULT_PAYMENT_MODE,
    units: UNITS,
    invoiceTypes: INVOICE_TYPES,
    chargeAccounts: CHARGE_ACCOUNTS,
    ledgerAccounts: { sales: ledgerOptions(books, "sales"), purchase: ledgerOptions(books, "purchase") },
    invoiceSeries: cfg.invoiceSeries,
    transporters: cfg.transporters,
    eway: cfg.eway,
    productGroups: books.stock.groups,
    productFamilies: books.stock.families,
  };
}

export const invoiceSeriesKey = (kind: InvoiceKind, prefix: string): string => `${kind}:${prefix}`;

/** Next free number of every series: a preview, the number is assigned when the document is saved. */
export function nextNumbers(firmId: string): SeriesNumbers {
  const books = booksOf(firmId);
  const of = (kind: InvoiceKind) => books.config.invoiceSeries[kind].map((prefix) => ({ prefix, next: books.series.invoices[invoiceSeriesKey(kind, prefix)] ?? 1 }));
  return { vouchers: { ...books.series.vouchers }, invoices: { sales: of("sales"), purchase: of("purchase") } };
}
