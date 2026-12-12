import type { GstTreatment } from "@fm/gst";
import type { Money } from "@fm/money";
import type { Classification } from "./product";
import type { DrCr, VoucherRevision } from "./voucher";

export type InvoiceKind = "sales" | "purchase";
export type Side = DrCr;
export type InvoiceStatus = "posted" | "cancelled";

export interface ItemRow {
  id: string;
  productId: string | null;
  classification: Classification;
  bags: string;
  /** Cr is the natural side of a sales line, Dr of a purchase line; the other side is a return. */
  side: Side;
  quantity: string;
  unit: string;
  rate: string;
}

export type ChargeSign = "+" | "-";
export type ChargeMode = "percent" | "amount";

export interface ChargeAccount {
  id: string;
  name: string;
  /** Short label used in the bill summary. */
  summaryLabel: string;
  defaultSign: ChargeSign;
  defaultMode: ChargeMode;
}

export interface ChargeRow {
  id: string;
  /** Id of a charge account (see the lookups), e.g. "freight". */
  accountId: string;
  sign: ChargeSign;
  mode: ChargeMode;
  /** Percent of the sub total, or a fixed amount, depending on `mode`. */
  value: string;
}

/** A sales / purchase ledger account the invoice value is posted to. */
export interface LedgerAccountOption {
  id: string;
  name: string;
}

export interface InvoiceTypeOption {
  id: string;
  name: string;
  /** False for documents that carry no GST (e.g. bill of supply). */
  taxed: boolean;
}

export interface Transporter {
  id: string;
  name: string;
  /** Transporter ID (GSTIN / TRANSIN) used on the e-way bill. */
  transporterId: string;
}

export interface EwayBill {
  fromAddress: string;
  transporterId: string;
  transportId: string;
  mode: string;
  distanceKm: string;
  vehicleType: string;
  vehicleNo1: string;
  vehicleNo2: string;
  lrNo: string;
  transDate: string;
  preparationDate: string;
  preparationTime: string;
  removalDate: string;
  removalTime: string;
  dispatchState: string;
  shipToState: string;
  transactionType: string;
}

export interface InvoiceDraft {
  series: string;
  /** Digits as typed. Leave empty to let the server assign the next number of the series. */
  number: string;
  /** ISO yyyy-mm-dd */
  date: string;
  payment: "Debit" | "Cash";
  invoiceTypeId: string;
  /** Sales / purchase ledger account id. */
  ledgerAccountId: string;
  partyId: string | null;
  shippingAddress: string;
  /** GST state code */
  placeOfSupply: string;
  /** Invoice GST rate in percent (IGST, or CGST + SGST together). */
  gstRate: string;
  items: ItemRow[];
  charges: ChargeRow[];
  eway: EwayBill | null;
}

/** Totals as computed when the invoice was saved (a snapshot of `computeInvoice`). */
export interface InvoiceTotals {
  treatment: GstTreatment;
  taxed: boolean;
  subTotal: Money;
  /** Net of the other charges (discounts negative). */
  chargesTotal: Money;
  taxableValue: Money;
  igst: Money;
  cgst: Money;
  sgst: Money;
  taxTotal: Money;
  roundOff: Money;
  billAmount: Money;
}

/** A saved sales or purchase invoice. */
export interface Invoice {
  id: string;
  kind: InvoiceKind;
  series: string;
  number: number;
  /** "AD / 209" */
  invoiceNo: string;
  /** ISO yyyy-mm-dd */
  date: string;
  partyId: string;
  partyName: string;
  status: InvoiceStatus;
  /** The invoice as entered (rows without a product are dropped on save). */
  draft: InvoiceDraft;
  totals: InvoiceTotals;
  /** Optimistic-lock version; bumped on every change. */
  version: number;
  revisions: VoucherRevision[];
}

/** `id` set = modify that invoice, otherwise create a new one. */
export interface InvoiceSaveRequest {
  id?: string;
  kind: InvoiceKind;
  draft: InvoiceDraft;
}

export interface InvoiceListQuery {
  kind?: InvoiceKind;
}

// ---- constants both sides agree on ----

/** Cr for a sales line, Dr for a purchase line. */
export const naturalSide = (kind: InvoiceKind): Side => (kind === "sales" ? "Cr" : "Dr");

export const INVOICE_TYPES: InvoiceTypeOption[] = [
  { id: "tax", name: "Tax Invoice", taxed: true },
  { id: "bill-of-supply", name: "Bill of Supply", taxed: false },
  { id: "export", name: "Export Invoice", taxed: true },
];

export const TAX_ACCOUNT_NAMES = {
  igst: { name: "Integrated Tax (IGST)", short: "IGST" },
  cgst: { name: "Central Tax (CGST)", short: "CGST" },
  sgst: { name: "State Tax (SGST)", short: "SGST" },
} as const;

export type TaxId = keyof typeof TAX_ACCOUNT_NAMES;

/** Non-tax "other charges" accounts. */
export const CHARGE_ACCOUNTS: ChargeAccount[] = [
  { id: "discount", name: "Discount", summaryLabel: "Discount", defaultSign: "-", defaultMode: "percent" },
  { id: "insurance", name: "Insurance & other charges", summaryLabel: "Insurance & other", defaultSign: "+", defaultMode: "percent" },
  { id: "freight", name: "Freight", summaryLabel: "Freight", defaultSign: "+", defaultMode: "amount" },
  { id: "packing", name: "Packing & forwarding", summaryLabel: "Packing & forwarding", defaultSign: "+", defaultMode: "amount" },
  { id: "loading", name: "Loading / unloading", summaryLabel: "Loading / unloading", defaultSign: "+", defaultMode: "amount" },
];

/** "AD / 209" */
export const invoiceNo = (series: string, number: number | string): string => `${series} / ${number}`;
