import { add, dec, formatIndian, mul, sub, toMoney } from "@fm/money";
import { costLineAmount, type CostHead, type CostLine, type EntryType, type ProductFamily, type StockFacts, type StockProduct } from "@fm/domain";
import { MONTHS, MONTHS_SHORT } from "@/shared/lib/dates";

/** Everything here is a pure function of the stock facts the API serves (`useStockFacts()`), passed in. */

export type Product = StockProduct;

// ---------- formatting ----------

/** "2026-06" -> "Jun" */
export const monthShort = (month: string): string => MONTHS_SHORT[Number(month.slice(5, 7)) - 1] ?? month;
export const monthLong = (month: string): string => MONTHS[Number(month.slice(5, 7)) - 1] ?? month;
const ordinal = (n: number): string => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const daysInMonth = (month: string): number => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
/** The period (ending on `periodTo`) ends part-way through this month. */
export const isPartialMonth = (month: string, periodTo: string): boolean => month === periodTo.slice(0, 7) && Number(periodTo.slice(8)) < daysInMonth(month);
export const partialSuffix = (month: string, periodTo: string): string => (isPartialMonth(month, periodTo) ? ` (to ${ordinal(Number(periodTo.slice(8)))})` : "");
/** "2026-11" -> "Nov 2026 (to 16th)" */
export const monthLabel = (month: string, periodTo: string): string => `${monthShort(month)} ${month.slice(0, 4)}${partialSuffix(month, periodTo)}`;

/** Whole quantities without decimals, fractional ones with two: "3,200", "5,55,014.82". */
export const fmtQty = (v: string): string => formatIndian(v, dec(v).isInteger() ? 0 : 2);
export const fmtRate = (v: string): string => formatIndian(v, 2);
/** "₹1,000.00"; a negative amount reads "-₹1,000.00". */
export const rupee = (v: string, decimals = 2): string => (dec(v).isNegative() ? `-₹${formatIndian(dec(v).abs(), decimals)}` : `₹${formatIndian(v, decimals)}`);

// ---------- cost build-up ----------

/** Unsigned cost of one line per unit of output. */
export const lineCost = costLineAmount;

/** `part` as a percentage of `whole`, one decimal: "58.4". */
export const pct = (part: string, whole: string, decimals = 1): string => (dec(whole).isZero() ? (0).toFixed(decimals) : dec(part).times(100).dividedBy(whole).toFixed(decimals));

export interface CostRow {
  line: CostLine;
  /** Signed: credits are negative. */
  cost: string;
  /** Share of the gross cost (before credits); null for credit lines. */
  share: string | null;
}

export interface CostHeadRow {
  head: CostHead;
  label: string;
  cost: string;
  share: string | null;
}

export interface CostBuildUp {
  rows: CostRow[];
  heads: CostHeadRow[];
  /** Sum of the cost lines before credits. */
  gross: string;
  /** Gross less credits = landed cost per unit. */
  landed: string;
}

export function costBuildUp(product: Product): CostBuildUp {
  const signed = product.costLines.map((line) => ({ line, cost: line.credit ? sub(0, lineCost(line)) : lineCost(line) }));
  const gross = add(...signed.filter((r) => !r.line.credit).map((r) => r.cost));
  const landed = add(...signed.map((r) => r.cost));
  const rows = signed.map((r) => ({ ...r, share: r.line.credit ? null : pct(r.cost, gross) }));
  const heads = product.costHeads.map((head) => {
    const lines = rows.filter((r) => r.line.headId === head.id);
    const cost = add(...lines.map((r) => r.cost));
    const only = lines.length === 1 ? lines[0]?.line : undefined;
    const label = head.showQty && only?.qtyPer ? `${head.label} · ${dec(only.qtyPer).toFixed(2)} ${only.qtyUnit ?? ""}`.trim() : head.label;
    return { head, label, cost, share: lines.every((r) => r.line.credit) ? null : pct(cost, gross) };
  });
  return { rows, heads, gross, landed };
}

// ---------- movement ----------

export interface MonthRow {
  month: string;
  label: string;
  opening: string;
  inward: string;
  outward: string;
  closing: string;
  landedCost: string | null;
  saleRate: string | null;
}

/** Month-wise running balance for the period, joined with that month's cost snapshot. */
export function monthlyMovement(product: Product, periodTo: string): MonthRow[] {
  let balance = toMoney(product.periodOpening);
  return product.movement.map((m) => {
    const opening = balance;
    balance = sub(add(opening, m.inward), m.outward);
    const snapshot = product.rateHistory.find((r) => r.month === m.month);
    return { month: m.month, label: monthLabel(m.month, periodTo), opening, inward: toMoney(m.inward), outward: toMoney(m.outward), closing: balance, landedCost: snapshot?.landedCost ?? null, saleRate: snapshot?.saleRate ?? null };
  });
}

export interface MovementSummary {
  opening: string;
  inward: string;
  outward: string;
  closing: string;
}

export function movementSummary(product: Product): MovementSummary {
  const opening = toMoney(product.periodOpening);
  const inward = add(...product.movement.map((m) => m.inward));
  const outward = add(...product.movement.map((m) => m.outward));
  return { opening, inward, outward, closing: sub(add(opening, inward), outward) };
}

const MOVEMENT_WORDS: Record<EntryType, string> = { purchase: "Purchased", production: "Produced", consumption: "Consumed", sales: "Sold" };
export const inwardLabel = (p: Product): string => (p.kind === "by-product" ? "Recovered" : MOVEMENT_WORDS[p.inwardType]);
export const outwardLabel = (p: Product): string => MOVEMENT_WORDS[p.outwardType];

// ---------- per-product metrics ----------

export interface ProductMetrics {
  landedCost: string;
  saleRate: string | null;
  /** Sale rate less landed cost; null when the product is not sold. */
  marginPerUnit: string | null;
  /** Margin as a percentage of the sale rate, unrounded (use `.toFixed(1)` to show). */
  marginPct: string | null;
  closingQty: string;
  /** Closing quantity x landed cost. */
  stockValue: string;
}

export function productMetrics(product: Product): ProductMetrics {
  const landedCost = costBuildUp(product).landed;
  const saleRate = product.rateHistory.at(-1)?.saleRate ?? null;
  const marginPerUnit = saleRate === null ? null : sub(saleRate, landedCost);
  const marginPct = saleRate === null || marginPerUnit === null || dec(saleRate).isZero() ? null : dec(marginPerUnit).times(100).dividedBy(saleRate).toFixed(6);
  const closingQty = movementSummary(product).closing;
  return { landedCost, saleRate, marginPerUnit, marginPct, closingQty, stockValue: mul(closingQty, landedCost) };
}

export const fmtPct = (v: string): string => `${dec(v).toFixed(1)}%`;

/** `add` keeps two decimals, so average high-precision percentages with Decimal directly. */
const meanPrecise = (values: string[]): string | null =>
  values.length ? values.reduce((acc, v) => acc.plus(v), dec(0)).dividedBy(values.length).toFixed(6) : null;

/** How many days the closing stock lasts at the current month's rate of outward movement. */
export function daysOfCover(product: Product, periodTo: string): number | null {
  const current = product.movement.at(-1);
  if (!current || dec(current.outward).isZero()) return null;
  const closing = productMetrics(product).closingQty;
  // Negative stock (sold more than was on hand) covers no days.
  if (!dec(closing).greaterThan(0)) return 0;
  const daysElapsed = isPartialMonth(current.month, periodTo) ? Number(periodTo.slice(8)) : daysInMonth(current.month);
  const perDay = dec(current.outward).dividedBy(daysElapsed);
  return Number(dec(closing).dividedBy(perDay).toFixed(0));
}

// ---------- lookups ----------

type Families = Pick<StockFacts, "families">;

export const gradesOf = (facts: Pick<StockFacts, "products">, familyId: string): Product[] =>
  facts.products.filter((p) => p.parentId === familyId).sort((a, b) => (a.gradeNo ?? 0) - (b.gradeNo ?? 0));
export const familyOf = (facts: Families, product: Product): ProductFamily | undefined => facts.families.find((f) => f.id === product.parentId);
/** "Bleaching Earth · Pure Choice" for grades, the plain name otherwise. */
export const fullName = (facts: Families, product: Product): string => {
  const family = familyOf(facts, product);
  return family ? `${family.name} · ${product.name}` : product.name;
};
/** Name used in the stock report: "Bleaching Earth · 1 Pure Choice", "Spent Acid (used acid)". */
export const reportName = (facts: Families, product: Product): string => {
  const family = familyOf(facts, product);
  if (family) return `${family.name} · ${product.gradeNo ?? ""} ${product.name}`;
  return product.alias ? `${product.name} (${product.alias.toLowerCase()})` : product.name;
};
/** Resolve a route id: a leaf product, or a family (opens its first grade). */
export const resolveProduct = (facts: Pick<StockFacts, "products">, id: string): Product | undefined => facts.products.find((p) => p.id === id) ?? gradesOf(facts, id)[0];
export const groupLabel = (facts: Pick<StockFacts, "groups">, groupId: string): string => facts.groups.find((g) => g.id === groupId)?.label ?? groupId;

/** 1-based rank of the product's margin among its sibling grades (1 = best). */
export function marginRank(facts: Pick<StockFacts, "products">, product: Product): { rank: number; of: number } | null {
  if (!product.parentId) return null;
  const margins = gradesOf(facts, product.parentId).map((g) => ({ id: g.id, pct: productMetrics(g).marginPct }));
  const mine = margins.find((m) => m.id === product.id)?.pct;
  if (!mine) return null;
  return { rank: 1 + margins.filter((m) => m.pct !== null && dec(m.pct).greaterThan(mine)).length, of: margins.length };
}

// ---------- material analysis (10b) ----------

export interface MaterialRow {
  kind: "product";
  product: Product;
  metrics: ProductMetrics;
}

export interface FamilyRow {
  kind: "family";
  family: ProductFamily;
  grades: MaterialRow[];
  closingQty: string;
  stockValue: string;
  /** Simple average of the grades' margin percentages. */
  marginPct: string | null;
}

export type MaterialEntry = MaterialRow | FamilyRow;

const materialRow = (product: Product): MaterialRow => ({ kind: "product", product, metrics: productMetrics(product) });

export function familyRow(family: ProductFamily, grades: Product[]): FamilyRow {
  const rows = grades.map(materialRow);
  return {
    kind: "family",
    family,
    grades: rows,
    closingQty: add(...rows.map((r) => r.metrics.closingQty)),
    stockValue: add(...rows.map((r) => r.metrics.stockValue)),
    marginPct: meanPrecise(rows.flatMap((r) => (r.metrics.marginPct === null ? [] : [r.metrics.marginPct]))),
  };
}

/** Top-level rows of the material table: stand-alone products, and one row per family with its grades nested. */
export function materialEntries(facts: Families, products: Product[]): MaterialEntry[] {
  const entries: MaterialEntry[] = [];
  const seen = new Set<string>();
  for (const product of products) {
    const family = familyOf(facts, product);
    if (!family) entries.push(materialRow(product));
    else if (!seen.has(family.id)) {
      seen.add(family.id);
      entries.push(familyRow(family, products.filter((p) => p.parentId === family.id)));
    }
  }
  return entries;
}

export const totalStockValue = (products: Product[]): string => add(...products.map((p) => productMetrics(p).stockValue));

const daysBetween = (fromIso: string, toIso: string): number => Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86_400_000);
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export interface StockKpis {
  stockValue: string;
  productCount: string;
  productBreakdown: string;
  avgMargin: string | null;
  avgMarginHint: string;
  slowMovingCount: string;
  slowMovingHint: string;
  hasSlowMoving: boolean;
}

export function stockKpis(facts: StockFacts, products: Product[] = facts.products): StockKpis {
  const count = (kind: Product["kind"]) => products.filter((p) => p.kind === kind).length;
  const finished = products.filter((p) => p.kind === "finished");
  const families = [...new Set(finished.map((p) => p.parentId))];
  const onlyFamily = families.length === 1 ? facts.families.find((f) => f.id === families[0]) : undefined;
  const slow = products.filter((p) => daysBetween(p.lastMovementDate, facts.period.to) >= facts.slowMovingDays);
  return {
    stockValue: totalStockValue(products),
    productCount: plural(products.length, "product"),
    productBreakdown: `${count("raw")} raw · ${plural(finished.length, "grade")} · ${plural(count("by-product"), "by-product")}`,
    avgMargin: meanPrecise(finished.flatMap((p) => productMetrics(p).marginPct ?? [])),
    avgMarginHint: onlyFamily ? `${onlyFamily.name}, all ${plural(finished.length, "grade")}` : `${plural(finished.length, "finished good")}`,
    slowMovingCount: plural(slow.length, "product"),
    slowMovingHint: slow.length ? `${slow.map((p) => p.name).join(", ")} · no movement in ${facts.slowMovingDays} days` : `Everything moved in the last ${facts.slowMovingDays} days`,
    hasSlowMoving: slow.length > 0,
  };
}
