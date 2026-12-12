import type { EntryType, StockFacts } from "@fm/domain";
import { add, dec, formatIndian, sub, toMoney } from "@fm/money";
import { fyOf, formatDate } from "@/shared/lib/dates";
import { groupLabel, familyOf, monthShort, movementSummary, partialSuffix, pct, reportName } from "./calc";
import type { Product } from "./calc";

/** The stock report of screen 10: a small query builder over the stock facts (`buildStockReport(facts, controls)`). */

export type DataType = "ytd" | "daily" | "monthly" | "quarterly" | "half-yearly";
export type ReportType = "opening-closing" | "opening-in-out-closing" | "in-out" | "closing";
export type GroupBy = "product" | "parent" | "group";
export type StockUnit = "1" | "2";
export type Percent = "none" | "row" | "column";
export type EntryFilter = "all" | EntryType;

export interface ReportControls {
  dataType: DataType;
  fromDate: string;
  toDate: string;
  entryType: EntryFilter;
  reportType: ReportType;
  groupBy: GroupBy;
  stockUnit: StockUnit;
  percent: Percent;
}

/** The day book of the working date. Periodic report types start from the financial year start (`fyStart`). */
export const defaultControls = (workingDate: string): ReportControls => ({
  dataType: "daily",
  fromDate: workingDate,
  toDate: workingDate,
  entryType: "all",
  reportType: "opening-closing",
  groupBy: "product",
  stockUnit: "1",
  percent: "none",
});

/** First day of the financial year the date falls in. */
export const fyStart = (iso: string): string => fyOf(iso).from;

interface Option<T extends string> {
  value: T;
  label: string;
}

/** Order of the "Data type options" chips in the design. */
export const DATA_TYPES: Option<DataType>[] = [
  { value: "ytd", label: "YTD Total" },
  { value: "daily", label: "Daily" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "half-yearly", label: "Half Yearly" },
];
export const ENTRY_TYPES: Option<EntryFilter>[] = [
  { value: "all", label: "All" },
  { value: "purchase", label: "Purchase" },
  { value: "production", label: "Production" },
  { value: "consumption", label: "Consumption" },
  { value: "sales", label: "Sales" },
];
export const REPORT_TYPES: Option<ReportType>[] = [
  { value: "opening-closing", label: "Opening | Closing" },
  { value: "opening-in-out-closing", label: "Opening | Inward | Outward | Closing" },
  { value: "in-out", label: "Inward | Outward" },
  { value: "closing", label: "Closing" },
];
export const GROUP_BYS: Option<GroupBy>[] = [
  { value: "product", label: "Product" },
  { value: "parent", label: "Parent product" },
  { value: "group", label: "Product group" },
];
export const stockUnitOptions = (altLabel: string): Option<StockUnit>[] => [
  { value: "1", label: "1 · Kg" },
  { value: "2", label: `2 · ${altLabel}` },
];

export const labelOf = <T extends string>(options: Option<T>[], value: T): string => options.find((o) => o.value === value)?.label ?? value;

export type QtyKey = "opening" | "inward" | "outward" | "closing";
type Quantities = Record<QtyKey, string>;

const COLUMNS: Record<ReportType, QtyKey[]> = {
  "opening-closing": ["opening", "closing"],
  "opening-in-out-closing": ["opening", "inward", "outward", "closing"],
  "in-out": ["inward", "outward"],
  closing: ["closing"],
};
const COLUMN_LABELS: Quantities = { opening: "Opening qty", inward: "Inward qty", outward: "Outward qty", closing: "Closing qty" };
const SUBTITLES: Record<ReportType, string> = {
  "opening-closing": "Opening and closing quantity",
  "opening-in-out-closing": "Opening, inward, outward and closing quantity",
  "in-out": "Inward and outward quantity",
  closing: "Closing quantity",
};
const PERIOD_HEADINGS: Record<DataType, string> = { daily: "Date", monthly: "Month", quarterly: "Quarter", "half-yearly": "Half year", ytd: "Period" };
const NAME_HEADINGS: Record<GroupBy, string> = { product: "Product", parent: "Parent product", group: "Product group" };

export interface ReportColumn {
  key: QtyKey;
  label: string;
}

export interface ReportRow {
  id: string;
  name: string;
  /** Quantities in the base unit (Kg), two decimals. */
  values: Quantities;
}

/** One period (a day, a month, a quarter …) with a row per product or group. */
export interface ReportBlock {
  key: string;
  label: string;
  rows: ReportRow[];
  totals: Quantities;
}

export interface StockReport {
  subtitle: string;
  periodHeading: string;
  nameHeading: string;
  columns: ReportColumn[];
  blocks: ReportBlock[];
  /** Alternate stock unit of the facts (label and how many base units make one). */
  altUnit: { label: string; perBase: string };
  /** Something the user should know about the result, e.g. the sample data not covering the dates. */
  note: string | null;
}

const counts = (controls: ReportControls, type: EntryType): boolean => controls.entryType === "all" || controls.entryType === type;

// ----- periods -----

interface Bucket {
  key: string;
  label: string;
  months: string[];
}

const monthsInRange = (facts: StockFacts, from: string, to: string): string[] =>
  (facts.products[0]?.movement ?? []).map((m) => m.month).filter((month) => month >= from.slice(0, 7) && month <= to.slice(0, 7));

/** "Apr–Jun 2026", "Oct–Nov 2026 (to 16th)" */
const spanLabel = (months: string[], periodTo: string): string => {
  const first = months[0] ?? "";
  const last = months.at(-1) ?? first;
  const span = first === last ? monthShort(first) : `${monthShort(first)}–${monthShort(last)}`;
  return `${span} ${last.slice(0, 4)}${partialSuffix(last, periodTo)}`;
};

/** 0-based month index within the financial year that starts at `periodFrom`. */
const fyIndex = (month: string, periodFrom: string): number => (Number(month.slice(5, 7)) - Number(periodFrom.slice(5, 7)) + 12) % 12;

function buckets(facts: StockFacts, controls: ReportControls): Bucket[] {
  const { period } = facts;
  const { dataType, fromDate, toDate } = controls;
  if (dataType === "ytd") {
    const months = monthsInRange(facts, period.from, toDate);
    return months.length ? [{ key: "ytd", label: `YTD · ${spanLabel(months, period.to)}`, months }] : [];
  }
  const months = monthsInRange(facts, fromDate, toDate);
  if (dataType === "monthly") return months.map((m) => ({ key: m, label: spanLabel([m], period.to), months: [m] }));
  const size = dataType === "quarterly" ? 3 : 6;
  const prefix = dataType === "quarterly" ? "Q" : "H";
  const grouped = new Map<number, string[]>();
  for (const m of months) {
    const n = Math.floor(fyIndex(m, period.from) / size);
    grouped.set(n, [...(grouped.get(n) ?? []), m]);
  }
  return [...grouped].map(([n, ms]) => ({ key: `${prefix}${n + 1}`, label: `${prefix}${n + 1} · ${spanLabel(ms, period.to)}`, months: ms }));
}

function bucketQuantities(product: Product, bucket: Bucket, controls: ReportControls): Quantities {
  let balance = toMoney(product.periodOpening);
  let opening = balance;
  let closing = balance;
  let inward = toMoney(0);
  let outward = toMoney(0);
  let started = false;
  for (const m of product.movement) {
    if (bucket.months.includes(m.month)) {
      if (!started) opening = balance;
      started = true;
      if (counts(controls, product.inwardType)) inward = add(inward, m.inward);
      if (counts(controls, product.outwardType)) outward = add(outward, m.outward);
    }
    balance = sub(add(balance, m.inward), m.outward);
    if (bucket.months.includes(m.month)) closing = balance;
  }
  return { opening, inward, outward, closing };
}

const addDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function dayQuantities(product: Product, date: string, controls: ReportControls): Quantities {
  // Walk back from the closing balance of the period over the later days.
  const later = product.daily.filter((d) => d.date > date);
  const closing = later.reduce((bal, d) => add(sub(bal, d.inward), d.outward), movementSummary(product).closing);
  const today = product.daily.find((d) => d.date === date);
  const opening = today ? add(sub(closing, today.inward), today.outward) : closing;
  return {
    opening,
    inward: today && counts(controls, product.inwardType) ? toMoney(today.inward) : toMoney(0),
    outward: today && counts(controls, product.outwardType) ? toMoney(today.outward) : toMoney(0),
    closing,
  };
}

// ----- grouping -----

const groupKey = (facts: StockFacts, product: Product, groupBy: GroupBy): { id: string; name: string } => {
  if (groupBy === "group") return { id: product.groupId, name: groupLabel(facts, product.groupId) };
  const family = familyOf(facts, product);
  if (groupBy === "parent" && family) return { id: family.id, name: family.name };
  return { id: product.id, name: reportName(facts, product) };
};

const sumQuantities = (list: Quantities[]): Quantities => ({
  opening: add(...list.map((q) => q.opening)),
  inward: add(...list.map((q) => q.inward)),
  outward: add(...list.map((q) => q.outward)),
  closing: add(...list.map((q) => q.closing)),
});

function block(facts: StockFacts, key: string, label: string, controls: ReportControls, quantities: (p: Product) => Quantities): ReportBlock {
  const products = facts.products.filter((p) => counts(controls, p.inwardType) || counts(controls, p.outwardType));
  const groups = new Map<string, { name: string; items: Quantities[] }>();
  for (const product of products) {
    const { id, name } = groupKey(facts, product, controls.groupBy);
    const group = groups.get(id) ?? { name, items: [] };
    group.items.push(quantities(product));
    groups.set(id, group);
  }
  const rows = [...groups].map(([id, g]) => ({ id: `${key}:${id}`, name: g.name, values: sumQuantities(g.items) }));
  return { key, label, rows, totals: sumQuantities(rows.map((r) => r.values)) };
}

export function buildStockReport(facts: StockFacts, controls: ReportControls): StockReport {
  const { period, dailyRange, altUnit } = facts;
  const columns = COLUMNS[controls.reportType].map((key) => ({ key, label: controls.stockUnit === "2" ? `${COLUMN_LABELS[key]} (${altUnit.label})` : COLUMN_LABELS[key] }));
  let blocks: ReportBlock[] = [];
  let note: string | null = null;

  if (controls.fromDate > controls.toDate) {
    note = "The from date is after the to date.";
  } else if (controls.dataType === "daily") {
    const from = controls.fromDate > dailyRange.from ? controls.fromDate : dailyRange.from;
    const to = controls.toDate < dailyRange.to ? controls.toDate : dailyRange.to;
    // Newest day last, like a day book.
    for (let date = from; date <= to; date = addDays(date, 1)) blocks.push(block(facts, date, formatDate(date), controls, (p) => dayQuantities(p, date, controls)));
    if (controls.fromDate < dailyRange.from || controls.toDate > dailyRange.to) {
      note = `Day-wise balances cover ${formatDate(dailyRange.from)} – ${formatDate(dailyRange.to)} only. Use Monthly, Quarterly, Half Yearly or YTD for the rest of the year.`;
    }
  } else {
    blocks = buckets(facts, controls).map((b) => block(facts, b.key, b.label, controls, (p) => bucketQuantities(p, b, controls)));
    if (blocks.length === 0) note = `The books cover ${formatDate(period.from)} – ${formatDate(period.to)}.`;
  }

  const suffix = [
    controls.dataType === "daily" ? "" : labelOf(DATA_TYPES, controls.dataType).toLowerCase().replace("ytd total", "year to date"),
    controls.entryType === "all" ? "" : `${labelOf(ENTRY_TYPES, controls.entryType).toLowerCase()} entries`,
    controls.stockUnit === "2" ? `in ${altUnit.label}` : "",
    controls.percent === "none" ? "" : `% ${controls.percent}-wise`,
  ].filter(Boolean);

  return {
    subtitle: [`${SUBTITLES[controls.reportType]} by ${NAME_HEADINGS[controls.groupBy].toLowerCase()}`, ...suffix].join(" · "),
    periodHeading: PERIOD_HEADINGS[controls.dataType],
    nameHeading: NAME_HEADINGS[controls.groupBy],
    columns,
    blocks,
    altUnit,
    note,
  };
}

/** Quantity in the chosen stock unit, as a plain decimal string. */
export const inUnit = (qty: string, unit: StockUnit, perBase: string): string => (unit === "2" ? dec(qty).dividedBy(perBase).toFixed(3) : qty);

/** Text of one cell, honouring the stock unit and the percentage mode. */
export function cellText(values: Quantities, key: QtyKey, report: StockReport, blockTotals: Quantities, controls: ReportControls): string {
  if (controls.percent === "row") return `${pct(values[key], add(...report.columns.map((c) => values[c.key])), 2)}%`;
  if (controls.percent === "column") return `${pct(values[key], blockTotals[key], 2)}%`;
  return formatIndian(inUnit(values[key], controls.stockUnit, report.altUnit.perBase), controls.stockUnit === "2" ? 3 : 2);
}

/** The rows of the stock report as CSV cells: plain numbers (no thousands separators) in the chosen unit, or percentages. */
export function reportCsvRows(report: StockReport, controls: ReportControls): string[][] {
  const plain = (values: Quantities, key: QtyKey, totals: Quantities): string => {
    if (controls.percent === "row") return dec(report.columns.reduce((s, c) => s.plus(values[c.key]), dec(0))).isZero() ? "0.00" : dec(values[key]).times(100).dividedBy(report.columns.reduce((s, c) => s.plus(values[c.key]), dec(0))).toFixed(2);
    if (controls.percent === "column") return pct(values[key], totals[key], 2);
    return dec(inUnit(values[key], controls.stockUnit, report.altUnit.perBase)).toFixed(controls.stockUnit === "2" ? 3 : 2);
  };
  const header = [report.periodHeading, report.nameHeading, ...report.columns.map((c) => c.label)];
  const body = report.blocks.flatMap((b) => b.rows.map((r) => [b.label, r.name, ...report.columns.map((c) => plain(r.values, c.key, b.totals))]));
  return [header, ...body];
}
