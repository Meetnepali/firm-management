import { add, mul, sub, toMoney } from "@fm/money";
import type { ProductFamily, ProductGroup, ProductGroupId } from "./product";

/**
 * Stock analytics facts, as the API serves them. Only raw facts: stock value, margins, shares, closing
 * quantities and KPI tiles are derived on the client. Quantities and rates are decimal strings.
 */

export type StockProductKind = "raw" | "finished" | "by-product";
export type EntryType = "purchase" | "production" | "consumption" | "sales";

/** One line of the cost build-up per unit. `cost` = qtyPer x rate when both are given, else `amount`. */
export interface CostLine {
  id: string;
  label: string;
  /** Categorical chart colour of the line (data palette, not a UI token). */
  colour: string;
  /** Cost head the line rolls up into on the short cost card. */
  headId: string;
  qtyPer?: string;
  qtyUnit?: string;
  rate?: string;
  amount?: string;
  /** A recovery that reduces the landed cost (e.g. spent acid sold back). */
  credit?: boolean;
}

export interface CostHead {
  id: string;
  label: string;
  colour: string;
  /** Append the quantity of the (single) line to the label: "Bentonite · 1.20 Kg". */
  showQty?: boolean;
}

/** Stock moved in and out during one month, in the product's unit. */
export interface MonthMovement {
  /** "2026-06" */
  month: string;
  inward: string;
  outward: string;
}

export interface DayMovement {
  /** "2026-11-14" */
  date: string;
  inward: string;
  outward: string;
}

/** Monthly cost snapshot. `saleRate` is absent for materials that are not sold. */
export interface RatePoint {
  month: string;
  landedCost: string;
  saleRate?: string;
}

export interface PartyVolume {
  /** Account id of the party; absent on roll-up rows such as "Others (6 parties)". */
  partyId?: string;
  party: string;
  qty: string;
  /** Average rate. */
  rate: string;
}

/** Stock facts of one product (a leaf product: the rows that carry stock). */
export interface StockProduct {
  id: string;
  name: string;
  kind: StockProductKind;
  /** Product group used by "Group by" and the filter chips. */
  groupId: ProductGroupId;
  /** Short unit, e.g. "Kg". */
  unit: string;
  hsn: string;
  /** Short tag shown next to the name, e.g. "Used acid". */
  alias?: string;
  /** Set on grades (variants) of a parent product. */
  parentId?: string;
  gradeNo?: number;
  description: string;
  costHeads: CostHead[];
  costLines: CostLine[];
  /** Quantity on hand at the start of the period. */
  periodOpening: string;
  inwardType: EntryType;
  outwardType: EntryType;
  /** One entry per month of the period, oldest first. Invoices saved in the app are included. */
  movement: MonthMovement[];
  /** Day-wise movement (days without an entry had no movement). */
  daily: DayMovement[];
  /** Last 12 months, oldest first; the last entry is the current month. */
  rateHistory: RatePoint[];
  /** Customers (finished goods, by-products) or suppliers (raw materials) for the period. */
  parties: PartyVolume[];
  lastSale?: { voucherNo: string; date: string };
  lastMovementDate: string;
}

export interface StockFacts {
  /** Reporting period of the facts: financial year start to the latest date with data. */
  period: { from: string; to: string };
  /** Days for which day-wise balances exist. */
  dailyRange: { from: string; to: string };
  /** A product with no movement for this many days counts as slow-moving. */
  slowMovingDays: number;
  /** Alternate stock unit ("Stock unit 2"). */
  altUnit: { label: string; perBase: string };
  groups: ProductGroup[];
  families: ProductFamily[];
  /** Leaf products in display order. */
  products: StockProduct[];
}

// ---- rules ----

/** Unsigned cost of one line per unit of output. */
export const costLineAmount = (line: CostLine): string => (line.qtyPer && line.rate ? mul(line.qtyPer, line.rate) : toMoney(line.amount ?? 0));

/** Landed cost per unit: the cost lines added up, less the credit lines. Stock is valued at this rate. */
export const landedCostOf = (costLines: CostLine[]): string =>
  costLines.reduce((acc, line) => (line.credit ? sub(acc, costLineAmount(line)) : add(acc, costLineAmount(line))), toMoney(0));
