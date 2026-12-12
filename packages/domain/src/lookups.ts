import type { ChargeAccount, InvoiceKind, InvoiceTypeOption, LedgerAccountOption, Transporter } from "./invoice";
import type { ProductFamily, ProductGroup, Unit } from "./product";
import type { Book, BookConfig, PaymentMode, Series } from "./voucher";

/** Option lists of the e-way bill dialog. */
export interface EwayOptions {
  fromAddresses: string[];
  transportModes: string[];
  vehicleTypes: string[];
  transactionTypes: string[];
}

/** Everything the voucher and invoice forms read that is not an account, a product or a document. */
export interface Lookups {
  /** GST state code of the firm. */
  firmStateCode: string;
  /** Per-book configuration: number series and the book's own account. */
  books: Record<Book, BookConfig>;
  /** payment_modes, in the order the bank form lists them. */
  paymentModes: PaymentMode[];
  defaultPaymentMode: PaymentMode;
  units: Unit[];
  invoiceTypes: InvoiceTypeOption[];
  /** Non-tax "other charges" accounts of the invoice form. */
  chargeAccounts: ChargeAccount[];
  /** Sales / purchase ledger accounts the invoice value is posted to (real account ids). */
  ledgerAccounts: Record<InvoiceKind, LedgerAccountOption[]>;
  /** Number series prefixes per invoice kind, the default one first. */
  invoiceSeries: Record<InvoiceKind, string[]>;
  transporters: Transporter[];
  eway: EwayOptions;
  productGroups: ProductGroup[];
  productFamilies: ProductFamily[];
}

/** number_series.next_number as the API reports it: what "Next voucher no." previews. */
export interface SeriesNumbers {
  vouchers: Record<Series, number>;
  invoices: Record<InvoiceKind, Array<{ prefix: string; next: number }>>;
}

export const PAYMENT_MODES: PaymentMode[] = ["IMPS", "RTGS", "NEFT", "UPI", "GooglePay", "PhonePe", "Paytm", "Cheque"];
export const DEFAULT_PAYMENT_MODE: PaymentMode = "NEFT";
