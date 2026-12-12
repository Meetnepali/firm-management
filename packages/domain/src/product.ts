import type { Money } from "@fm/money";

export type Classification = "Goods" | "Service";
export type ProductKind = "raw" | "finished" | "by-product" | "packing" | "service";
export type ProductGroupId = "raw-material" | "bleaching-earth" | "by-product" | (string & {});

export interface ProductGroup {
  id: ProductGroupId;
  label: string;
}

/** A parent product that only exists as grades, e.g. Bleaching Earth. */
export interface ProductFamily {
  id: string;
  name: string;
  groupId: ProductGroupId;
  /** Short unit, e.g. "Kg". */
  unit: string;
}

export interface Unit {
  /** Name used on documents, e.g. "Kilogram". */
  name: string;
  /** Short form used in reports, e.g. "Kg". */
  short: string;
}

/** The one product master: used by the invoice form, the product master screen and stock analytics. */
export interface Product {
  id: string;
  /** Master name, e.g. "Pure Choice" (a grade of Bleaching Earth) or "Bentonite". */
  name: string;
  /** Name printed on invoices when it differs from the master name, e.g. "Activated Bleaching Earth". */
  printName?: string;
  /** Short tag shown next to the name, e.g. "Used acid". */
  alias?: string;
  hsn: string;
  classification: Classification;
  kind: ProductKind;
  groupId?: ProductGroupId;
  /** Set on grades (variants) of a parent product. */
  parentId?: string;
  gradeNo?: number;
  /** Unit name, e.g. "Kilogram" (see the units lookup for the short form). */
  unit: string;
  /** Quantity in `unit` per bag/package, when the product is sold in bags. */
  bagSize?: string;
  salesRate: string;
  purchaseRate: string;
  /** GST rate in percent. */
  gstRate: string;
  /** Rate the stock is valued at (landed cost per unit for costed products, else the purchase rate). */
  costRate: string;
  /** Stock in `unit` before any invoice in the books: what was brought forward, plus production less consumption. */
  openingStock: string;
  /** Live stock on hand in the primary unit (Q1) and the secondary unit, e.g. bags (Q2). Can go negative. */
  stockQ1: string;
  stockQ2: string;
  /** stockQ1 × costRate */
  stockValue: Money;
}

export interface ProductInput {
  name: string;
  printName?: string;
  hsn: string;
  classification: Classification;
  kind?: ProductKind;
  groupId?: ProductGroupId;
  unit: string;
  bagSize?: string;
  salesRate: string;
  purchaseRate: string;
  gstRate: string;
  openingStock?: string;
}

/** Name to show where a product is picked or printed on a document. */
export const productDocumentName = (p: Pick<Product, "name" | "printName">): string => p.printName ?? p.name;
