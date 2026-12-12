import { ApiError, BOOK_SERIES, linesBalance, netOf, voucherNo, type FieldErrors, type Voucher, type VoucherDraft, type VoucherListQuery, type VoucherRevision, type VoucherSaveRequest } from "@fm/domain";
import { dec, isNegative, isZero, toMoney } from "@fm/money";
import { booksOf, commit, currentUserName } from "../db";
import { accountOf } from "../ledger";
import type { FirmBooks } from "../types";

const revision = (action: VoucherRevision["action"], note?: string): VoucherRevision => ({ at: new Date().toISOString(), action, by: currentUserName(), ...(note ? { note } : {}) });

const linesOf = (id: string, draft: VoucherDraft): Voucher["lines"] =>
  draft.lines.map((l, i) => ({ ...l, amount: toMoney(l.amount), tdsAmount: toMoney(l.tdsAmount), id: `${id}-${i + 1}`, netAmount: netOf(l.amount, l.tdsAmount) }));

export function list(firmId: string, query: VoucherListQuery = {}): Voucher[] {
  return booksOf(firmId).vouchers.filter((v) => !query.book || v.book === query.book);
}

function find(books: FirmBooks, id: string): Voucher {
  const voucher = books.vouchers.find((v) => v.id === id);
  if (!voucher) throw new ApiError("NOT_FOUND", `Voucher "${id}" does not exist`);
  return voucher;
}

export const get = (firmId: string, id: string): Voucher => find(booksOf(firmId), id);

const AMOUNT = /^\d+(\.\d+)?$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Field errors of one draft, with paths like `lines[0].accountId`. */
function validate(books: FirmBooks, draft: VoucherDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (!ISO_DATE.test(draft.date)) errors.date = "Enter the voucher date.";
  if (!accountOf(books, draft.bookAccountId)) errors.bookAccountId = "Choose the book.";
  if (draft.lines.length === 0) errors.lines = "Add at least one line.";
  draft.lines.forEach((line, i) => {
    if (!accountOf(books, line.accountId)) errors[`lines[${i}].accountId`] = "Choose an account.";
    else if (line.accountId === draft.bookAccountId) errors[`lines[${i}].accountId`] = "The account cannot be the book itself.";
    if (!AMOUNT.test(line.amount) || isZero(line.amount)) errors[`lines[${i}].amount`] = "Enter an amount.";
    else if (!AMOUNT.test(line.tdsAmount || "0") || dec(line.tdsAmount || "0").greaterThan(line.amount)) errors[`lines[${i}].tdsAmount`] = "TDS cannot be more than the amount.";
  });
  if (Object.keys(errors).length === 0) {
    const balance = linesBalance(draft.lines.map((l) => ({ drCr: l.drCr, netAmount: netOf(l.amount, l.tdsAmount || "0") })));
    if (isZero(balance)) errors.lines = "The debit and credit lines cancel out: nothing reaches the book.";
    // The voucher type says which way the money moves; the lines have to agree with it.
    else if (isNegative(balance) !== (draft.type === "receipt")) errors.type = draft.type === "receipt" ? "A receipt must bring money into the book." : "A payment must take money out of the book.";
  }
  return errors;
}

/**
 * Batch save (the quick grid saves many vouchers at once): an item with an `id` modifies that voucher,
 * one without creates a new voucher and takes the next number of its series, in order. Nothing is
 * saved unless every item is valid.
 */
export function save(firmId: string, requests: VoucherSaveRequest[]): Voucher[] {
  const books = booksOf(firmId);
  requests.forEach(({ id, draft }, i) => {
    if (id) find(books, id);
    const errors = validate(books, { ...draft, lines: draft.lines.map((l) => ({ ...l, tdsAmount: l.tdsAmount || "0" })) });
    const first = Object.values(errors)[0];
    if (first) {
      const prefixed: FieldErrors = Object.fromEntries(Object.entries(errors).map(([path, message]) => [requests.length > 1 ? `items[${i}].${path}` : path, message]));
      throw new ApiError("VALIDATION", requests.length > 1 ? `Row ${i + 1}: ${first}` : first, prefixed);
    }
  });

  const saved: Voucher[] = [];
  for (const { id, draft } of requests) {
    const existing = id ? find(books, id) : undefined;
    let voucher: Voucher;
    if (existing) {
      voucher = {
        ...existing,
        ...draft,
        lines: linesOf(existing.id, draft),
        version: existing.version + 1,
        revisions: [...existing.revisions, revision("modified", `Version ${existing.version + 1}`)],
      };
      books.vouchers[books.vouchers.indexOf(existing)] = voucher;
    } else {
      const series = BOOK_SERIES[draft.book];
      const number = books.series.vouchers[series];
      books.series.vouchers[series] = number + 1;
      const newId = `${series}-${number}`;
      voucher = { ...draft, id: newId, series, number, lines: linesOf(newId, draft), status: "posted", audited: false, version: 1, revisions: [revision("created")] };
      books.vouchers.push(voucher);
    }
    saved.push(voucher);
  }
  commit();
  return saved;
}

/** Posted vouchers are cancelled, never physically removed: the row stays, marked cancelled, and posts nothing. */
export function cancel(firmId: string, id: string): Voucher {
  const books = booksOf(firmId);
  const voucher = find(books, id);
  if (voucher.status !== "cancelled") {
    voucher.status = "cancelled";
    voucher.version += 1;
    voucher.revisions.push(revision("cancelled"));
    commit();
  }
  return voucher;
}

/** Removes the voucher altogether; its number is not reused. */
export function remove(firmId: string, id: string): void {
  const books = booksOf(firmId);
  const voucher = find(books, id);
  books.vouchers.splice(books.vouchers.indexOf(voucher), 1);
  commit();
}

export function setAudited(firmId: string, id: string, audited: boolean): Voucher {
  const books = booksOf(firmId);
  const voucher = find(books, id);
  if (voucher.audited !== audited) {
    voucher.audited = audited;
    voucher.revisions.push(revision(audited ? "audited" : "audit removed"));
    commit();
  }
  return voucher;
}

export const numberOf = (v: Voucher): string => voucherNo(v.series, v.number);
