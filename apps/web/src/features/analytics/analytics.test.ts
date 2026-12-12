import type { StockFacts } from "@fm/domain";
import { beforeAll, describe, expect, test } from "vitest";
import { api } from "@/shared/api";
import { costBuildUp, daysOfCover, fullName, marginRank, materialEntries, monthLabel, movementSummary, productMetrics, resolveProduct, rupee, stockKpis, totalStockValue } from "./calc";
import { toCsv } from "./csv";
import { buildStockReport, cellText, defaultControls, reportCsvRows } from "./report";

/** The design's figures, computed from the seed facts the API serves (values taken from the pre-migration code). */

let facts: StockFacts;
beforeAll(async () => {
  facts = await api.analytics.stockFacts("adton");
});
const product = (id: string) => {
  const p = facts.products.find((x) => x.id === id);
  if (!p) throw new Error(id);
  return p;
};

describe("stock facts at seed", () => {
  test("period and ranges", () => {
    expect(facts.period).toEqual({ from: "2026-04-01", to: "2026-11-16" });
    expect(facts.dailyRange).toEqual({ from: "2026-11-12", to: "2026-11-16" });
  });

  test("KPI tiles", () => {
    const k = stockKpis(facts);
    expect(k.stockValue).toBe("6966250.79");
    expect(k.productCount).toBe("7 products");
    expect(k.productBreakdown).toBe("3 raw · 3 grades · 1 by-product");
    expect(Number(k.avgMargin).toFixed(1)).toBe("29.7");
    expect(k.avgMarginHint).toBe("Bleaching Earth, all 3 grades");
    expect(k.slowMovingCount).toBe("1 product");
    expect(k.slowMovingHint).toBe("Spent Acid · no movement in 90 days");
    expect(totalStockValue(facts.products)).toBe("6966250.79");
  });

  test("Bentonite stock value is 52,72,640.79", () => {
    const m = productMetrics(product("bentonite"));
    expect(m).toMatchObject({ landedCost: "9.50", closingQty: "555014.82", stockValue: "5272640.79", saleRate: null });
    expect(movementSummary(product("bentonite"))).toEqual({ opening: "297014.82", inward: "1600000.00", outward: "1342000.00", closing: "555014.82" });
  });

  test.each([
    ["bleaching-earth-pure-choice", "19.33", "29.00", "9.67", "33.3", "2000.00", "38660.00"],
    ["bleaching-earth-hyper-clean", "21.10", "28.00", "6.90", "24.6", "18400.00", "388240.00"],
    ["bleaching-earth-crystal-brite", "23.40", "34.00", "10.60", "31.2", "9600.00", "224640.00"],
  ])("margins and closing of %s", (id, landed, sale, margin, pctText, closing, value) => {
    const m = productMetrics(product(id));
    expect([m.landedCost, m.saleRate, m.marginPerUnit, Number(m.marginPct).toFixed(1), m.closingQty, m.stockValue]).toEqual([landed, sale, margin, pctText, closing, value]);
  });

  test("other closing quantities and cover", () => {
    expect(productMetrics(product("hydrochloric-acid")).closingQty).toBe("32500.00");
    expect(productMetrics(product("sulphuric-acid")).closingQty).toBe("48600.00");
    expect(productMetrics(product("spent-acid"))).toMatchObject({ closingQty: "12400.00", stockValue: "11160.00" });
    expect(daysOfCover(product("bentonite"), facts.period.to)).toBe(79);
    expect(daysOfCover(product("bleaching-earth-pure-choice"), facts.period.to)).toBe(2);
    expect(daysOfCover(product("spent-acid"), facts.period.to)).toBeNull();
  });

  test("ranks, names, families", () => {
    expect(marginRank(facts, product("bleaching-earth-pure-choice"))).toEqual({ rank: 1, of: 3 });
    expect(marginRank(facts, product("bleaching-earth-hyper-clean"))).toEqual({ rank: 3, of: 3 });
    expect(fullName(facts, product("bleaching-earth-crystal-brite"))).toBe("Bleaching Earth · Crystal Brite");
    expect(resolveProduct(facts, "bleaching-earth")?.id).toBe("bleaching-earth-pure-choice");
    const family = materialEntries(facts, facts.products).find((e) => e.kind === "family");
    expect(family).toMatchObject({ closingQty: "30000.00", stockValue: "651540.00" });
    expect(costBuildUp(product("bleaching-earth-pure-choice")).landed).toBe("19.33");
    expect(monthLabel("2026-11", facts.period.to)).toBe("Nov 2026 (to 16th)");
  });
});

describe("stock report", () => {
  const closings = (rows: { name: string; values: { closing: string } }[]) => Object.fromEntries(rows.map((r) => [r.name, r.values.closing]));

  test("default is the day book of the working date", () => {
    const controls = defaultControls("2026-11-16");
    const report = buildStockReport(facts, controls);
    expect(report.subtitle).toBe("Opening and closing quantity by product");
    expect(report.note).toBeNull();
    expect(report.blocks).toHaveLength(1);
    expect(closings(report.blocks[0]!.rows)).toEqual({
      Bentonite: "555014.82",
      "Bleaching Earth · 1 Pure Choice": "2000.00",
      "Bleaching Earth · 2 Hyper Clean": "18400.00",
      "Bleaching Earth · 3 Crystal Brite": "9600.00",
      "Hydrochloric Acid": "32500.00",
      "Sulphuric Acid": "48600.00",
      "Spent Acid (used acid)": "12400.00",
    });
    expect(report.blocks[0]!.totals.closing).toBe("678514.82");
  });

  test("monthly by group, year to date in MT, quarterly sales", () => {
    const monthly = buildStockReport(facts, { ...defaultControls("2026-11-16"), dataType: "monthly", fromDate: "2026-04-01", reportType: "opening-in-out-closing", groupBy: "group" });
    expect(monthly.blocks.map((b) => b.label)).toEqual(["Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026 (to 16th)"]);
    expect(monthly.blocks.at(-1)?.rows.map((r) => r.name)).toEqual(["Raw material", "Bleaching Earth", "By-product"]);

    const ytd = buildStockReport(facts, { ...defaultControls("2026-11-16"), dataType: "ytd", fromDate: "2026-04-01", stockUnit: "2" });
    expect(ytd.blocks[0]?.label).toBe("YTD · Apr–Nov 2026 (to 16th)");
    expect(ytd.columns.map((c) => c.label)).toEqual(["Opening qty (MT)", "Closing qty (MT)"]);
    const bentonite = ytd.blocks[0]!.rows[0]!;
    expect(cellText(bentonite.values, "closing", ytd, ytd.blocks[0]!.totals, { ...defaultControls("2026-11-16"), stockUnit: "2" })).toBe("555.015");

    const q = buildStockReport(facts, { ...defaultControls("2026-11-16"), dataType: "quarterly", fromDate: "2026-04-01", reportType: "in-out", groupBy: "parent", entryType: "sales" });
    expect(q.blocks.map((b) => b.label)).toEqual(["Q1 · Apr–Jun 2026", "Q2 · Jul–Sep 2026", "Q3 · Oct–Nov 2026 (to 16th)"]);
  });

  test("dates outside the day-wise range say so", () => {
    const report = buildStockReport(facts, { ...defaultControls("2026-11-16"), fromDate: "2026-11-10", toDate: "2026-11-16" });
    expect(report.blocks.map((b) => b.label)).toEqual(["12/11/2026", "13/11/2026", "14/11/2026", "15/11/2026", "16/11/2026"]);
    expect(report.note).toContain("12/11/2026 – 16/11/2026");
  });

  test("CSV of the report table", () => {
    const controls = defaultControls("2026-11-16");
    const rows = reportCsvRows(buildStockReport(facts, controls), controls);
    expect(rows[0]).toEqual(["Date", "Product", "Opening qty", "Closing qty"]);
    expect(rows[1]).toEqual(["16/11/2026", "Bentonite", "555014.82", "555014.82"]);
    expect(toCsv([["a,b", 'say "x"', "plain"]])).toBe('"a,b","say ""x""",plain\r\n');
  });
});

describe("negative stock", () => {
  test("a product with stock below zero still has finite figures and covers no days", () => {
    const p = { ...product("bleaching-earth-pure-choice") };
    p.movement = p.movement.map((m, i, all) => (i === all.length - 1 ? { ...m, outward: String(Number(m.outward) + 35000) } : m));
    const m = productMetrics(p);
    expect(m.closingQty).toBe("-33000.00");
    expect(m.stockValue).toBe("-637890.00");
    expect(daysOfCover(p, facts.period.to)).toBe(0);
    expect(rupee(m.stockValue)).toBe("-₹6,37,890.00");
  });
});
