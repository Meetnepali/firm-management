import Decimal from "decimal.js";

/** Money travels as decimal strings ("1197700.00"), never as JS floats (design doc ch. 04.3). */
export type Money = string;
export type MoneyInput = Money | number | Decimal;

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export const dec = (v: MoneyInput): Decimal => new Decimal(v === "" ? 0 : v);

export const toMoney = (v: MoneyInput): Money => dec(v).toFixed(2);

export const add = (...values: MoneyInput[]): Money =>
  values.reduce<Decimal>((acc, v) => acc.plus(dec(v)), new Decimal(0)).toFixed(2);

export const sub = (a: MoneyInput, b: MoneyInput): Money => dec(a).minus(dec(b)).toFixed(2);

export const mul = (a: MoneyInput, b: MoneyInput): Money => dec(a).times(dec(b)).toFixed(2);

/** `percent` of `base`, rounded to 2 decimals (GST is rounded per line). */
export const percentOf = (base: MoneyInput, percent: MoneyInput): Money =>
  dec(base).times(dec(percent)).dividedBy(100).toFixed(2);

export const isNegative = (v: MoneyInput): boolean => dec(v).isNegative() && !dec(v).isZero();

export const isZero = (v: MoneyInput): boolean => dec(v).isZero();

/** Difference needed to round `v` to the nearest multiple of `step` (₹1 or ₹0.50). */
export const roundOff = (v: MoneyInput, step: MoneyInput = 1): Money => {
  const s = dec(step);
  return dec(v).dividedBy(s).toDecimalPlaces(0).times(s).minus(dec(v)).toFixed(2);
};

/** Indian digit grouping: 20,94,76,096.00 */
export const formatIndian = (v: MoneyInput, decimals = 2): string => {
  const d = dec(v);
  const [int = "0", frac] = d.abs().toFixed(decimals).split(".");
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = rest ? `${rest},${last3}` : last3;
  const sign = d.isNegative() && !d.isZero() ? "-" : "";
  return `${sign}${grouped}${frac ? `.${frac}` : ""}`;
};

export const formatINR = (v: MoneyInput, decimals = 2): string => `₹ ${formatIndian(v, decimals)}`;

/** Ledger-style balance: positive = Dr, negative = Cr. "4,76,750.00 Dr" */
export const formatDrCr = (v: MoneyInput): string =>
  `${formatIndian(dec(v).abs())} ${isNegative(v) ? "Cr" : "Dr"}`;

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const below100 = (n: number): string =>
  n < 20 ? ONES[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;

const below1000 = (n: number): string =>
  n < 100 ? below100(n) : `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${below100(n % 100)}` : ""}`;

const wordsIndian = (n: bigint): string => {
  if (n === 0n) return "Zero";
  const parts: string[] = [];
  const crore = n / 10000000n;
  const lakh = Number((n / 100000n) % 100n);
  const thousand = Number((n / 1000n) % 100n);
  const rest = Number(n % 1000n);
  if (crore > 0n) parts.push(`${wordsIndian(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
};

/** "Rupees Eleven Lakh Ninety Seven Thousand Seven Hundred Only" */
export const amountInWords = (v: MoneyInput): string => {
  const [int = "0", frac = "00"] = dec(v).abs().toFixed(2).split(".");
  const paise = Number(frac);
  const rupees = `Rupees ${wordsIndian(BigInt(int))}`;
  return paise ? `${rupees} and ${below100(paise)} Paise Only` : `${rupees} Only`;
};
