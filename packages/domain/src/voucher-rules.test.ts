import { expect, test } from "vitest";
import { accountEffect, bookEffect, linesBalance, netOf, sideTotal, voucherNo, voucherTotal } from "./voucher-rules";
import type { Voucher, VoucherLine } from "./voucher";

const line = (drCr: "Dr" | "Cr", accountId: string, amount: string, tds = "0.00"): VoucherLine => ({
  id: `${accountId}-${amount}`,
  drCr,
  accountId,
  amount,
  tdsAmount: tds,
  netAmount: netOf(amount, tds),
  narration: "",
});

const voucher = (lines: VoucherLine[], status: Voucher["status"] = "posted"): Pick<Voucher, "lines" | "status"> => ({ lines, status });

test("net amount is the amount less TDS", () => {
  expect(netOf("50000.00", "1000.00")).toBe("49000.00");
  expect(netOf("8200.00", "0.00")).toBe("8200.00");
});

test("side totals and balance use the net amounts", () => {
  const lines = [line("Dr", "ad-engineers", "50000.00", "1000.00"), line("Dr", "aarohi", "23600.00"), line("Cr", "abc", "5000.00")];
  expect(sideTotal(lines, "Dr")).toBe("72600.00");
  expect(sideTotal(lines, "Cr")).toBe("5000.00");
  expect(linesBalance(lines)).toBe("67600.00");
  expect(voucherTotal({ lines })).toBe("67600.00");
});

test("a payment takes money out of the book, a receipt puts it in", () => {
  const payment = voucher([line("Dr", "ad-engineers", "50000.00", "1000.00")]);
  const receipt = voucher([line("Cr", "abc", "41153.50")]);
  expect(bookEffect(payment)).toBe("-49000.00");
  expect(bookEffect(receipt)).toBe("41153.50");
  expect(voucherTotal(receipt)).toBe("41153.50");
});

test("the party is posted with the full amount, before TDS", () => {
  const v = voucher([line("Dr", "ad-engineers", "50000.00", "1000.00"), line("Cr", "abc", "700.00")]);
  expect(accountEffect(v, "ad-engineers")).toBe("50000.00");
  expect(accountEffect(v, "abc")).toBe("-700.00");
  expect(accountEffect(v, "someone-else")).toBe("0.00");
});

test("a cancelled voucher has no effect", () => {
  const v = voucher([line("Dr", "aarohi", "8200.00")], "cancelled");
  expect(bookEffect(v)).toBe("0.00");
  expect(accountEffect(v, "aarohi")).toBe("0.00");
});

test("voucher number format", () => {
  expect(voucherNo("C", 66)).toBe("C / 66");
  expect(voucherNo("B", 1113)).toBe("B / 1113");
});
