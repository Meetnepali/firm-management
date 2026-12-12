import type { Money } from "@fm/money";

export type KpiId = "cash" | "bank" | "sales" | "purchase" | "stock" | "outstanding";

export interface Kpi {
  id: KpiId;
  label: string;
  /** Cash, bank: closing balance (positive = Dr). Sales, purchase: value for the year. Stock: value at cost. Outstanding: receivable. */
  amount: Money;
}

/** One row of "Cash & bank books". `id` is the account id. */
export interface BookBalance {
  id: string;
  name: string;
  kind: "cash" | "bank";
  /** Closing balance; positive = Dr, negative = Cr. */
  closing: Money;
}

/** Software licence (organisation-level, the same for every firm). */
export interface Licence {
  licenceNo: string;
  /** ISO yyyy-mm-dd */
  activatedOn: string;
  /** ISO yyyy-mm-dd */
  validTill: string;
}

export interface Dashboard {
  kpis: Kpi[];
  books: BookBalance[];
  licence: Licence;
}

/** saved_views: the definition is opaque JSON to the server. */
export interface SavedView<TDefinition = unknown> {
  id: string;
  name: string;
  definition: TDefinition;
}

export interface SavedViewInput<TDefinition = unknown> {
  /** A view with the same name (ignoring case) is overwritten. */
  name: string;
  definition: TDefinition;
}
