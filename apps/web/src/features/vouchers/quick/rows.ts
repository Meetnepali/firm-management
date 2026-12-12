import { netOf, type PaymentMode, type Voucher, type VoucherDraft, type VoucherType } from "@fm/domain";
import { dec, sub, type Money } from "@fm/money";
import { isPositive } from "@/shared/lib/format";
import type { BookInfo } from "../books";

/** One grid row = one voucher with a single line. */
export interface QuickRow {
  key: string;
  /** Set once the row has been saved. */
  voucherId: string | null;
  number: number | null;
  /** ISO yyyy-mm-dd */
  date: string;
  type: VoucherType;
  accountId: string | null;
  rcm: boolean;
  mode: PaymentMode;
  chqNo: string;
  chqDate: string;
  amount: Money;
  tds: Money;
  narration: string;
  /** Snapshot of the editable fields when the row was created or last saved. */
  baseline: string;
  /** Effect of the saved voucher on the book balance (0 until saved). */
  savedEffect: Money;
}

export type RowState = "new" | "modified" | "saved";

/** Cell ids, in keyboard order. */
export type Col = "date" | "type" | "account" | "rcm" | "mode" | "chqno" | "chqdate" | "amount" | "tds" | "narration";

export const colsOf = (row: QuickRow, bank: boolean): Col[] =>
  bank
    ? ["date", "type", "account", "rcm", "mode", ...(row.mode === "Cheque" ? (["chqno"] as const) : []), "chqdate", "amount", "tds", "narration"]
    : ["date", "type", "account", "rcm", "amount", "tds", "narration"];

const snapshot = (r: QuickRow): string => JSON.stringify([r.date, r.type, r.accountId, r.rcm, r.mode, r.chqNo, r.chqDate, r.amount, r.tds, r.narration.trim()]);

export const stateOf = (r: QuickRow): RowState => (snapshot(r) !== r.baseline ? "modified" : r.voucherId ? "saved" : "new");

/** Has something worth keeping (used to decide whether leaving the last row opens a new one). */
export const hasContent = (r: QuickRow): boolean => !!r.accountId || isPositive(r.amount);

/** Effect of the row, as typed, on the book balance: receipts add, payments subtract. */
export const effectOf = (r: QuickRow): Money => {
  const net = netOf(r.amount, r.tds);
  return r.type === "receipt" ? net : sub(0, net);
};

let seq = 0;

/** A fresh row; date, type and mode carry over from the row above so repeated entries are fast. */
export const newRow = (date: string, defaultMode: PaymentMode, prev?: QuickRow, preset?: Partial<QuickRow>): QuickRow => {
  const d = prev?.date ?? date;
  const row: QuickRow = {
    key: `q${++seq}`,
    voucherId: null,
    number: null,
    date: d,
    type: prev?.type ?? "payment",
    accountId: null,
    rcm: false,
    mode: prev?.mode ?? defaultMode,
    chqNo: "",
    chqDate: d,
    amount: "0.00",
    tds: "0.00",
    narration: "",
    baseline: "",
    savedEffect: "0.00",
    ...preset,
  };
  return { ...row, baseline: snapshot(row) };
};

/** Marks a row as saved under the voucher the store returned. */
export const markSaved = (r: QuickRow, v: Voucher): QuickRow => ({ ...r, voucherId: v.id, number: v.number, baseline: snapshot(r), savedEffect: effectOf(r) });

export interface RowError {
  col: Col;
  message: string;
}

export const validateRow = (r: QuickRow, invalidDates: ReadonlySet<string>): RowError | null => {
  if (invalidDates.has(`${r.key}:date`)) return { col: "date", message: "enter the date as dd/mm/yyyy" };
  if (!r.accountId) return { col: "account", message: "choose an account" };
  if (!isPositive(r.amount)) return { col: "amount", message: "enter an amount greater than 0" };
  if (dec(r.tds).greaterThan(dec(r.amount))) return { col: "tds", message: "TDS cannot be more than the amount" };
  if (invalidDates.has(`${r.key}:chqdate`)) return { col: "chqdate", message: "enter the cheque date as dd/mm/yyyy" };
  return null;
};

export const rowToDraft = (r: QuickRow, cfg: BookInfo): VoucherDraft => ({
  book: cfg.book,
  date: r.date,
  type: r.type,
  bookAccountId: cfg.bookAccountId,
  reverseCharge: r.rcm,
  payment: cfg.hasPaymentDetails ? { mode: r.mode, instrumentNo: r.mode === "Cheque" ? r.chqNo.trim() : "", instrumentDate: r.chqDate } : undefined,
  lines: [{ drCr: r.type === "payment" ? "Dr" : "Cr", accountId: r.accountId ?? "", amount: r.amount, tdsAmount: r.tds, narration: r.narration.trim() }],
});
