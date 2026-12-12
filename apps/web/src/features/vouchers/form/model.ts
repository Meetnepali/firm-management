import { linesBalance, netOf, type DrCr, type PaymentMode, type Voucher, type VoucherDraft, type VoucherType } from "@fm/domain";
import { dec, isZero, type Money } from "@fm/money";
import { isPositive } from "@/shared/lib/format";
import type { BookInfo } from "../books";

/** One row of the entry grid while it is being edited (account may still be empty). */
export interface LineDraft {
  key: string;
  drCr: DrCr;
  accountId: string | null;
  amount: Money;
  tds: Money;
  narration: string;
}

export interface FormModel {
  /** ISO yyyy-mm-dd */
  date: string;
  type: VoucherType;
  reverseCharge: boolean;
  lines: LineDraft[];
  attachmentName: string | null;
  mode: PaymentMode;
  instrumentNo: string;
  instrumentDate: string;
}

export const defaultSide = (type: VoucherType): DrCr => (type === "payment" ? "Dr" : "Cr");

let seq = 0;
export const blankLine = (type: VoucherType): LineDraft => ({ key: `l${++seq}`, drCr: defaultSide(type), accountId: null, amount: "0.00", tds: "0.00", narration: "" });

export const isBlankLine = (l: LineDraft): boolean => !l.accountId && isZero(l.amount) && isZero(l.tds) && l.narration.trim() === "";

export const newModel = (date: string, defaultMode: PaymentMode): FormModel => ({
  date,
  type: "payment",
  reverseCharge: false,
  lines: [blankLine("payment")],
  attachmentName: null,
  mode: defaultMode,
  instrumentNo: "",
  instrumentDate: date,
});

/** Pre-fill from a stored voucher (Modify), or from one being copied (`asCopy`: new date, no attachment). */
export const modelFromVoucher = (v: Voucher, defaultMode: PaymentMode, asCopy?: { date: string }): FormModel => ({
  date: asCopy?.date ?? v.date,
  type: v.type,
  reverseCharge: v.reverseCharge,
  lines: v.lines.map((l) => ({ key: `l${++seq}`, drCr: l.drCr, accountId: l.accountId, amount: l.amount, tds: l.tdsAmount, narration: l.narration })),
  attachmentName: asCopy ? null : (v.attachmentName ?? null),
  mode: v.payment?.mode ?? defaultMode,
  instrumentNo: asCopy ? "" : (v.payment?.instrumentNo ?? ""),
  instrumentDate: asCopy?.date ?? v.payment?.instrumentDate ?? v.date,
});

export const netLines = (lines: LineDraft[]) => lines.map((l) => ({ drCr: l.drCr, netAmount: netOf(l.amount, l.tds) }));

export interface FormErrors {
  /** Message per line key. */
  lines: Record<string, string>;
  /** Messages about the voucher as a whole. */
  form: string[];
}

export const hasErrors = (e: FormErrors): boolean => e.form.length > 0 || Object.keys(e.lines).length > 0;

export const validate = (m: FormModel, dateValid: boolean): FormErrors => {
  const errors: FormErrors = { lines: {}, form: [] };
  if (!dateValid) errors.form.push("Enter the voucher date as dd/mm/yyyy.");

  const filled = m.lines.filter((l) => !isBlankLine(l));
  for (const l of filled) {
    if (!l.accountId) errors.lines[l.key] = "Choose an account for this line.";
    else if (!isPositive(l.amount)) errors.lines[l.key] = "Enter an amount greater than 0.";
    else if (dec(l.tds).greaterThan(dec(l.amount))) errors.lines[l.key] = "TDS cannot be more than the amount.";
  }
  if (filled.length === 0) errors.form.push("Add at least one line with an account and an amount greater than 0.");
  else if (Object.keys(errors.lines).length === 0) {
    const balance = linesBalance(netLines(filled));
    if (isZero(balance)) errors.form.push("Total Dr equals Total Cr, so nothing would be posted to the book.");
    else if (isPositive(balance) !== (m.type === "payment"))
      errors.form.push(
        m.type === "payment"
          ? "A payment needs more Dr than Cr. Change the voucher type to Receipt or correct the lines."
          : "A receipt needs more Cr than Dr. Change the voucher type to Payment or correct the lines.",
      );
  }
  return errors;
};

export const toDraft = (m: FormModel, cfg: BookInfo): VoucherDraft => ({
  book: cfg.book,
  date: m.date,
  type: m.type,
  bookAccountId: cfg.bookAccountId,
  reverseCharge: m.reverseCharge,
  attachmentName: m.attachmentName ?? undefined,
  payment: cfg.hasPaymentDetails ? { mode: m.mode, instrumentNo: m.instrumentNo.trim(), instrumentDate: m.instrumentDate } : undefined,
  lines: m.lines
    .filter((l) => !isBlankLine(l))
    .map((l) => ({ drCr: l.drCr, accountId: l.accountId ?? "", amount: l.amount, tdsAmount: l.tds, narration: l.narration.trim() })),
});

/** The form as a voucher, for printing before (or without) saving; the number is the one shown on the form. */
export const previewVoucher = (m: FormModel, cfg: BookInfo, number: number, editing?: Voucher): Voucher => ({
  id: editing?.id ?? "",
  book: cfg.book,
  series: cfg.series,
  number,
  date: m.date,
  type: m.type,
  bookAccountId: cfg.bookAccountId,
  reverseCharge: m.reverseCharge,
  payment: cfg.hasPaymentDetails ? { mode: m.mode, instrumentNo: m.instrumentNo.trim(), instrumentDate: m.instrumentDate } : undefined,
  status: "posted",
  audited: editing?.audited ?? false,
  version: editing?.version ?? 1,
  revisions: [],
  lines: m.lines
    .filter((l) => !isBlankLine(l))
    .map((l, i) => ({ id: `p-${i + 1}`, drCr: l.drCr, accountId: l.accountId ?? "", amount: l.amount, tdsAmount: l.tds, netAmount: netOf(l.amount, l.tds), narration: l.narration.trim() })),
});
