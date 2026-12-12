import type { Money } from "@fm/money";

export type Book = "cash" | "bank";
export type Series = "C" | "B";
export type VoucherType = "payment" | "receipt";
export type DrCr = "Dr" | "Cr";
export type VoucherStatus = "posted" | "cancelled";
export type PaymentMode = "NEFT" | "IMPS" | "RTGS" | "UPI" | "GooglePay" | "PhonePe" | "Paytm" | "Cheque";

/** voucher_lines */
export interface VoucherLine {
  id: string;
  drCr: DrCr;
  accountId: string;
  amount: Money;
  tdsAmount: Money;
  /** amount − tdsAmount */
  netAmount: Money;
  narration: string;
}

/** voucher_payment_details (bank book only) */
export interface PaymentDetails {
  mode: PaymentMode;
  instrumentNo: string;
  /** ISO yyyy-mm-dd */
  instrumentDate: string;
}

/** voucher_revisions / audit_log */
export interface VoucherRevision {
  /** ISO timestamp */
  at: string;
  action: "created" | "modified" | "cancelled" | "audited" | "audit removed";
  by: string;
  note?: string;
}

/** vouchers (cash and bank books) */
export interface Voucher {
  id: string;
  book: Book;
  series: Series;
  number: number;
  /** ISO yyyy-mm-dd */
  date: string;
  type: VoucherType;
  bookAccountId: string;
  reverseCharge: boolean;
  lines: VoucherLine[];
  payment?: PaymentDetails;
  attachmentName?: string;
  status: VoucherStatus;
  audited: boolean;
  /** Optimistic-lock version; bumped on every change. */
  version: number;
  revisions: VoucherRevision[];
}

/** What a form or the quick grid sends to save (the number is assigned by the server). */
export type VoucherDraft = Pick<Voucher, "book" | "date" | "type" | "bookAccountId" | "reverseCharge" | "payment" | "attachmentName"> & {
  lines: Array<Omit<VoucherLine, "id" | "netAmount">>;
};

/** One item of a batch save: `id` set = modify that voucher, otherwise create a new one. */
export interface VoucherSaveRequest {
  id?: string;
  draft: VoucherDraft;
}

export interface VoucherListQuery {
  book?: Book;
}

/** Per-book configuration the server owns (number series, book account). */
export interface BookConfig {
  book: Book;
  series: Series;
  bookAccountId: string;
  /** Bank vouchers carry mode / cheque details. */
  hasPaymentDetails: boolean;
}

export const BOOK_SERIES: Record<Book, Series> = { cash: "C", bank: "B" };
