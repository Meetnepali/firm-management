import { add, dec, sub, toMoney, type Money } from "@fm/money";
import type { DrCr, Series, Voucher, VoucherLine } from "./voucher";

/** "C / 66" */
export const voucherNo = (series: Series | string, number: number | string): string => `${series} / ${number}`;

export const netOf = (amount: Money, tds: Money): Money => sub(amount, tds);

export const sideTotal = (lines: Array<Pick<VoucherLine, "drCr" | "netAmount">>, side: DrCr): Money =>
  add(...lines.filter((l) => l.drCr === side).map((l) => l.netAmount));

/** Dr total − Cr total of the lines: positive means the book is credited (money goes out). */
export const linesBalance = (lines: Array<Pick<VoucherLine, "drCr" | "netAmount">>): Money => sub(sideTotal(lines, "Dr"), sideTotal(lines, "Cr"));

/** Amount that hits the book account (always positive). */
export const voucherTotal = (v: Pick<Voucher, "lines">): Money => toMoney(dec(linesBalance(v.lines)).abs());

/** Effect of a voucher on its book account's balance (Dr positive): receipts add, payments subtract. */
export const bookEffect = (v: Pick<Voucher, "lines" | "status">): Money => (v.status === "cancelled" ? "0.00" : sub(0, linesBalance(v.lines)));

/** Effect of a voucher on one party/ledger account's balance (Dr positive). The party is posted with the full amount; TDS goes to its own ledger. */
export const accountEffect = (v: Pick<Voucher, "lines" | "status">, accountId: string): Money =>
  v.status === "cancelled"
    ? "0.00"
    : v.lines.filter((l) => l.accountId === accountId).reduce<Money>((acc, l) => (l.drCr === "Dr" ? add(acc, l.amount) : sub(acc, l.amount)), "0.00");
