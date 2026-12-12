import type { Account, Voucher } from "@fm/domain";
import { describe, expect, it } from "vitest";
import type { BookInfo } from "./books";
import { registerRows } from "./register";

const book = { book: "bank", series: "B", bookAccountId: "hdfc", hasPaymentDetails: true, title: "Bank Entry", noun: "bank", registerName: "Bank Book", listPath: "/bank", formPath: "/bank/new", quickPath: "/bank/quick" } as BookInfo;
const voucher = {
  id: "B-1", book: "bank", series: "B", number: 1, date: "2026-11-16", type: "payment", bookAccountId: "hdfc", reverseCharge: false, status: "cancelled", audited: true, version: 1, revisions: [],
  payment: { mode: "Cheque", instrumentNo: "004512", instrumentDate: "2026-11-17" },
  lines: [{ id: "B-1-1", drCr: "Dr", accountId: "p", amount: "50000.00", tdsAmount: "1000.00", netAmount: "49000.00", narration: "Contract, phase 1" }],
} satisfies Voucher;

describe("registerRows", () => {
  it("lists one voucher per row with the net amount", () => {
    const rows = registerRows([voucher], book, () => ({ name: "AD Engineers", city: "Ahmedabad" }) as Account, true);
    expect(rows[0]).toEqual(["B / 1", "2026-11-16", "AD Engineers", "Ahmedabad", "Payment", "Cheque · 004512", "2026-11-17", "49000.00", "Dr", "Cancelled", "Yes", "Contract, phase 1"]);
  });
});
