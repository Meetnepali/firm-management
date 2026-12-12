import type { DayBook, DayBookDocument } from "@fm/domain";
import { add, isNegative, sub } from "@fm/money";
import { documents } from "../ledger";
import type { FirmBooks } from "../types";

/** Day book: every posted document of the range in date order, with its Dr/Cr lines. Cancelled documents post nothing and are left out. */
export function dayBook(books: FirmBooks, from: string, to: string): DayBook {
  const docs = documents(books)
    .filter((d) => d.date >= from && d.date <= to && d.postings.length > 0)
    .map(
      (d): DayBookDocument => ({
        docType: d.docType,
        docId: d.docId,
        date: d.date,
        voucherType: d.voucherType,
        voucherNo: d.docNo,
        lines: d.postings.map((p) => {
          const isDebit = !isNegative(p.amount);
          return { accountId: p.accountId, account: p.accountName, narration: p.narration, debit: isDebit ? p.amount : null, credit: isDebit ? null : sub(0, p.amount) };
        }),
      }),
    );
  const lines = docs.flatMap((d) => d.lines);
  return { from, to, documents: docs, totalDebit: add(...lines.map((l) => l.debit ?? "0")), totalCredit: add(...lines.map((l) => l.credit ?? "0")) };
}
