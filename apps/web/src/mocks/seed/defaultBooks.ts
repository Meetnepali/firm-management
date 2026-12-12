import { sub, type Money } from "@fm/money";
import type { FirmBooks, FirmRecord } from "../types";
import { DEMO_DATE, fyStartOf, standardAccounts, standardConfig, withOpening } from "./common";

/**
 * Books of a firm without sample data (and of every firm created at runtime): the default chart of
 * accounts, cash in hand of `openingCash` financed by the partners' capital, and nothing else.
 */
export function defaultBooks(firm: FirmRecord, openingCash: Money = "0.00"): FirmBooks {
  const fyStart = fyStartOf(firm.fyLabel);
  const opening: Record<string, Money> = { cash: openingCash, "partners-capital": sub(0, openingCash) };
  return {
    firmId: firm.id,
    stateCode: firm.stateCode,
    config: standardConfig(fyStart),
    accounts: standardAccounts().map((a) => withOpening(a, opening[a.id] ?? "0.00")),
    openingBills: [],
    products: [],
    stock: {
      period: { from: fyStart, to: DEMO_DATE > fyStart ? DEMO_DATE : fyStart },
      dailyRange: { from: DEMO_DATE > fyStart ? DEMO_DATE : fyStart, to: DEMO_DATE > fyStart ? DEMO_DATE : fyStart },
      slowMovingDays: 90,
      altUnit: { label: "MT", perBase: "1000" },
      groups: [],
      families: [],
      unitemisedValue: "0.00",
      facts: {},
    },
    vouchers: [],
    invoices: [],
    journals: [],
    series: { vouchers: { C: 1, B: 1 }, invoices: { "sales:INV": 1, "purchase:PUR": 1 } },
    savedViews: [],
    nextViewId: 1,
  };
}
