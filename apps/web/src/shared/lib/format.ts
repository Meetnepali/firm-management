import { dec, formatIndian, isNegative, isZero, toMoney, type Money } from "@fm/money";

/** Display and typing helpers that sit on top of `@fm/money` (which owns the arithmetic and `formatIndian` / `formatINR` / `formatDrCr`). */

/** Digits with at most one decimal point: what a numeric field lets the user type. */
export const NUMERIC = /^\d*\.?\d*$/;

/** Parses what a user typed in an amount cell ("12,500", "₹ 1250.5"); null when it is not a non-negative number. Empty reads as zero. */
export const parseAmount = (text: string): Money | null => {
  const t = text.replace(/[,₹\s]/g, "");
  if (t === "") return "0.00";
  if (!NUMERIC.test(t) || t === ".") return null;
  return toMoney(t);
};

export const isPositive = (v: Money): boolean => !isZero(v) && !isNegative(v);

/**
 * Ledger balance the way the design writes it: "4,76,750.00 Dr", "55,57,043.69 Cr" (positive = Dr).
 * Unlike `formatDrCr`, a nil balance reads "0.00 Cr".
 */
export const formatBalance = (v: Money): string => `${formatIndian(dec(v).abs())} ${isPositive(v) ? "Dr" : "Cr"}`;

/** Cash / bank book balance: "₹ 4,76,750.00" when in hand (Dr), "₹ 55,57,043.69 Cr" when overdrawn. */
export const formatBookBalance = (v: Money): string => `₹ ${formatIndian(dec(v).abs())}${isNegative(v) ? " Cr" : ""}`;

/** Indian-grouped display of typed numeric text ("36000" → "36,000"), keeping between `min` and `max` decimals; "" stays "". */
export const formatNumber = (value: string, min = 0, max = 3): string => {
  if (value === "" || value === ".") return "";
  const d = dec(value);
  return formatIndian(d, Math.min(max, Math.max(min, d.decimalPlaces())));
};
