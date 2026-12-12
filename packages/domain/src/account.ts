import type { Money } from "@fm/money";

export type AccountKind = "party" | "cash" | "bank" | "expense" | "income" | "tax" | "other";

/**
 * Where an account sits in the final accounts. The group decides the Profit & Loss / Balance Sheet line,
 * the dashboard tile and whether a party counts as a receivable or a payable.
 */
export type AccountGroupId =
  | "capital"
  | "bank-borrowings"
  | "sundry-creditors"
  | "gst-payable"
  | "tds-payable"
  | "fixed-assets"
  | "stock"
  | "sundry-debtors"
  | "cash"
  | "bank-accounts"
  | "gst-input"
  | "deposits-advances"
  | "sales"
  | "direct-income"
  | "indirect-income"
  | "purchase"
  | "direct-expenses"
  | "indirect-expenses";

export type AccountNature = "asset" | "liability" | "income" | "expense";

export interface AccountGroup {
  id: AccountGroupId;
  label: string;
  nature: AccountNature;
}

export const ACCOUNT_GROUPS: AccountGroup[] = [
  { id: "capital", label: "Capital account", nature: "liability" },
  { id: "bank-borrowings", label: "Bank borrowings", nature: "liability" },
  { id: "sundry-creditors", label: "Sundry creditors", nature: "liability" },
  { id: "gst-payable", label: "GST payable", nature: "liability" },
  { id: "tds-payable", label: "TDS payable", nature: "liability" },
  { id: "fixed-assets", label: "Fixed assets", nature: "asset" },
  { id: "stock", label: "Stock-in-hand", nature: "asset" },
  { id: "sundry-debtors", label: "Sundry debtors", nature: "asset" },
  { id: "cash", label: "Cash-in-hand", nature: "asset" },
  { id: "bank-accounts", label: "Bank accounts", nature: "asset" },
  { id: "gst-input", label: "GST input credit", nature: "asset" },
  { id: "deposits-advances", label: "Deposits & advances", nature: "asset" },
  { id: "sales", label: "Sales", nature: "income" },
  { id: "direct-income", label: "Direct income", nature: "income" },
  { id: "indirect-income", label: "Indirect income", nature: "income" },
  { id: "purchase", label: "Purchases", nature: "expense" },
  { id: "direct-expenses", label: "Direct expenses", nature: "expense" },
  { id: "indirect-expenses", label: "Indirect expenses", nature: "expense" },
];

export const accountGroup = (id: AccountGroupId): AccountGroup => ACCOUNT_GROUPS.find((g) => g.id === id) ?? ACCOUNT_GROUPS[0]!;

/** Income and expense accounts: they make up the Profit & Loss; everything else is on the Balance Sheet. */
export const isNominalGroup = (id: AccountGroupId): boolean => {
  const nature = accountGroup(id).nature;
  return nature === "income" || nature === "expense";
};

/** The group a new account gets when only its kind is known. */
export const defaultGroupOf = (kind: AccountKind): AccountGroupId => {
  switch (kind) {
    case "party":
      return "sundry-debtors";
    case "cash":
      return "cash";
    case "bank":
      return "bank-accounts";
    case "expense":
      return "indirect-expenses";
    case "income":
      return "indirect-income";
    case "tax":
      return "gst-payable";
    case "other":
      return "deposits-advances";
  }
};

export interface ShippingAddress {
  label: string;
  /** GST state code */
  stateCode: string;
}

/** One ledger account as the API returns it (accounts ⨝ party_profiles ⨝ addresses + balance). */
export interface Account {
  id: string;
  name: string;
  /** Short label for narrow columns, e.g. "HDFC C/A". */
  shortName?: string;
  kind: AccountKind;
  group: AccountGroupId;
  gstin?: string;
  pan?: string;
  city?: string;
  state?: string;
  /** GST state code, from the GSTIN or the state name. */
  stateCode?: string;
  /** Party profile (parties only). */
  creditDays?: number;
  creditLimit?: Money;
  paymentTerms?: string;
  addresses?: ShippingAddress[];
  /** Balance brought forward; positive = Dr. */
  openingBalance: Money;
  /** Live closing balance (opening + every posted document); positive = Dr, negative = Cr. */
  balance: Money;
}

/** What "New account" / "Modify account" sends. The id is assigned by the server. */
export interface AccountInput {
  name: string;
  shortName?: string;
  kind: AccountKind;
  /** Defaults to `defaultGroupOf(kind)`. */
  group?: AccountGroupId;
  gstin?: string;
  pan?: string;
  city?: string;
  state?: string;
  creditDays?: number;
  creditLimit?: Money;
  paymentTerms?: string;
  addresses?: ShippingAddress[];
  /** Positive = Dr. Defaults to 0.00. */
  openingBalance?: Money;
}
