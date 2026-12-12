import { ApiError, type BookLedger, type BookLedgerQuery } from "@fm/domain";
import { accountLedger } from "../ledger";
import type { FirmBooks } from "../types";

/**
 * Cash book / bank book: the ledger of a cash or bank account. Receipts are its debits, payments its
 * credits. Without an account it is the one the book's vouchers are entered in.
 */
export function bookLedger(books: FirmBooks, query: BookLedgerQuery): BookLedger {
  const accounts = books.accounts.filter((a) => a.kind === query.book).map((a) => ({ id: a.id, name: a.name }));
  const fallback = query.book === "cash" ? books.config.cashAccountId : books.config.books.bank.bookAccountId;
  const accountId = query.accountId || (accounts.some((a) => a.id === fallback) ? fallback : (accounts[0]?.id ?? fallback));
  if (!accounts.some((a) => a.id === accountId)) throw new ApiError("NOT_FOUND", `"${accountId}" is not a ${query.book} account`);
  return { ...accountLedger(books, accountId, query.from, query.to), book: query.book, accounts };
}
