import type { Money } from "@fm/money";
import type { FirmRecord } from "../types";

/** Avatar badge colours, handed out in turn to new firms. */
export const BADGE_COLORS = ["#1D4ED8", "#7A5AF8", "#E8590C", "#0E9384", "#C11574", "#B54708"];

/**
 * Firms the signed-in user can see. Only Adton has full sample books; the others get a default chart
 * of accounts with `SEED_OPENING_CASH` as cash in hand.
 *
 * The firm card's net balance is `netBalanceOffset` + cash in hand + receivables. Adton's card shows
 * its receivables only (1,28,08,363.07), so its offset takes the seeded cash (4,76,750.00) out again.
 */
export const SEED_FIRMS: FirmRecord[] = [
  { id: "shree", name: "Shree", legalName: "Shree Enterprises", gstin: "24AAAFS1234A1Z5", stateCode: "24", fyLabel: "FY 2026–27", netBalanceOffset: "0.00", color: "#1D4ED8" },
  { id: "voltora", name: "Voltora", legalName: "Voltora Industries", gstin: "24AAACV1234B1Z3", stateCode: "24", fyLabel: "FY 2026–27", netBalanceOffset: "0.00", color: "#7A5AF8" },
  { id: "maruti", name: "Maruti Logistics", legalName: "Maruti Logistics", gstin: "24AAAFM1234C1Z1", stateCode: "24", fyLabel: "FY 2026–27", netBalanceOffset: "0.00", color: "#E8590C" },
  { id: "adton", name: "Adton Bleach Chem", legalName: "Adton Bleach Chem LLP", gstin: "24ACAFA9729Q1ZV", stateCode: "24", fyLabel: "FY 2026–27", netBalanceOffset: "-476750.00", color: "#0E9384" },
];

/** Cash in hand of the firms that only have default books (their dashboard's Cash tile). */
export const SEED_OPENING_CASH: Record<string, Money> = { shree: "1842300.00", voltora: "915750.00", maruti: "0.00" };
