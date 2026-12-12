import type { BookBalance, Dashboard, Kpi } from "@fm/domain";
import { sub } from "@fm/money";
import { booksOf } from "../db";
import { balances, sumBalances, totalReceivable } from "../ledger";
import { LICENCE } from "../seed";
import { stockValue } from "../stock";

/** Tiles, books and licence in one round trip. Every figure is derived from the postings. */
export function get(firmId: string): Dashboard {
  const books = booksOf(firmId);
  const bal = balances(books);
  const kpis: Kpi[] = [
    { id: "cash", label: "Cash", amount: sumBalances(books, bal, (a) => a.kind === "cash") },
    { id: "bank", label: "Bank", amount: sumBalances(books, bal, (a) => a.kind === "bank") },
    { id: "sales", label: "Sales", amount: sub(0, sumBalances(books, bal, (a) => a.group === "sales")) },
    { id: "purchase", label: "Purchase", amount: sumBalances(books, bal, (a) => a.group === "purchase") },
    { id: "stock", label: "Stock", amount: stockValue(books) },
    { id: "outstanding", label: "Outstanding", amount: totalReceivable(books, bal) },
  ];
  const bookRows = books.accounts
    .filter((a) => a.kind === "cash" || a.kind === "bank")
    .map((a): BookBalance => ({ id: a.id, name: a.name, kind: a.kind === "cash" ? "cash" : "bank", closing: bal.get(a.id) ?? "0.00" }));
  return { kpis, books: [...bookRows.filter((b) => b.kind === "cash"), ...bookRows.filter((b) => b.kind === "bank")], licence: LICENCE };
}
