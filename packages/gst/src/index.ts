/** GST state codes (first two digits of a GSTIN). */
export const GST_STATES: Record<string, string> = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
  "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha",
  "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra & Nagar Haveli and Daman & Diu",
  "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman & Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

export const stateCodeOf = (gstin: string): string => gstin.slice(0, 2);

export const stateNameOf = (gstin: string): string | undefined => GST_STATES[stateCodeOf(gstin)];

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Check character for the first 14 characters of a GSTIN (mod-36 Luhn variant). */
export const gstinCheckChar = (first14: string): string => {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const product = CHARS.indexOf(first14[i]!) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36]!;
};

export const isValidGstin = (gstin: string): boolean =>
  /^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(gstin) &&
  stateCodeOf(gstin) in GST_STATES &&
  gstinCheckChar(gstin.slice(0, 14)) === gstin[14];

export type GstTreatment = "intra_state" | "inter_state";

/** Place of supply vs the firm's state decides CGST+SGST (same state) or IGST (different state). */
export const gstTreatment = (firmStateCode: string, placeOfSupplyStateCode: string): GstTreatment =>
  firmStateCode === placeOfSupplyStateCode ? "intra_state" : "inter_state";

export interface TaxSplit {
  igst: string;
  cgst: string;
  sgst: string;
}

/** Split a GST rate (percent) into its components for the given treatment. */
export const splitRate = (ratePercent: number, treatment: GstTreatment): TaxSplit =>
  treatment === "inter_state"
    ? { igst: String(ratePercent), cgst: "0", sgst: "0" }
    : { igst: "0", cgst: String(ratePercent / 2), sgst: String(ratePercent / 2) };
