import type { CostHead, CostLine, DayMovement, EntryType, MonthMovement, ProductFamily, ProductGroup, RatePoint } from "@fm/domain";
import { dec } from "@fm/money";
import type { StockFactsRecord } from "../types";

/**
 * Stock analytics facts of Adton Bleach Chem LLP (designs 10, 10b, 10c): cost build-up, monthly and
 * day-wise movement, rate history and party volumes, keyed by product id. These are the totals for the
 * period INCLUDING the seeded invoices; `adton.ts` takes the invoices' share out again so that they are
 * not counted twice when the facts are served.
 */

/** Reporting period of the sample data: financial year start to the working date. */
export const STOCK_PERIOD = { from: "2026-04-01", to: "2026-11-16" } as const;
/** Days for which day-wise balances exist in the sample data. */
export const STOCK_DAILY_RANGE = { from: "2026-11-12", to: "2026-11-16" } as const;
export const SLOW_MOVING_DAYS = 90;
export const ALT_UNIT = { label: "MT", perBase: "1000" } as const;

export const PRODUCT_GROUPS: ProductGroup[] = [
  { id: "raw-material", label: "Raw material" },
  { id: "bleaching-earth", label: "Bleaching Earth" },
  { id: "by-product", label: "By-product" },
];

export const PRODUCT_FAMILIES: ProductFamily[] = [{ id: "bleaching-earth", name: "Bleaching Earth", groupId: "bleaching-earth", unit: "Kg" }];

const MONTHS_FY = ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
const MONTHS_12 = ["2025-12", "2026-01", "2026-02", "2026-03", ...MONTHS_FY];

const movement = (inward: number[], outward: number[]): MonthMovement[] =>
  MONTHS_FY.map((month, i) => ({ month, inward: String(inward[i] ?? 0), outward: String(outward[i] ?? 0) }));

const rates = (cost: string[], sale?: string[]): RatePoint[] =>
  MONTHS_12.map((month, i) => ({ month, landedCost: cost[i] ?? "0", ...(sale ? { saleRate: sale[i] ?? "0" } : {}) }));

const day = (d: number, inward: number, outward: number): DayMovement => ({ date: `2026-11-${d}`, inward: String(inward), outward: String(outward) });

/** Party volume as the design gives it: quantity and average rate. `id` links the row to the account master. */
const vol = (party: string, qty: string, rate: string, partyId?: string): StockFactsRecord["parties"][number] => ({
  ...(partyId ? { partyId } : {}),
  party,
  qty,
  value: dec(qty).times(rate).toString(),
});

// Categorical colours of the cost lines, as drawn in the design.
const C = { bentonite: "#1D4ED8", sulphuric: "#6172F3", hydrochloric: "#9E77ED", power: "#F79009", packing: "#98A2B3", freight: "#12B76A", credit: "#D92D20" };

const BLEACHING_EARTH_HEADS: CostHead[] = [
  { id: "bentonite", label: "Bentonite", colour: C.bentonite, showQty: true },
  { id: "acid", label: "Sulphuric + Hydrochloric acid", colour: C.sulphuric },
  { id: "power", label: "Power & fuel", colour: C.power },
  { id: "packing-freight", label: "Packing & freight", colour: C.freight },
  { id: "spent-acid", label: "Less: Spent acid recovered", colour: "#B42318" },
];

/** Bill of materials of one Bleaching Earth grade. Input rates are the raw materials' landed costs. */
const bleachingEarthBom = (q: { bentonite: string; sulphuric: string; hydrochloric: string; power: string; freight: string }): CostLine[] => [
  { id: "bentonite", label: "Bentonite", colour: C.bentonite, headId: "bentonite", qtyPer: q.bentonite, qtyUnit: "Kg", rate: "9.50" },
  { id: "sulphuric", label: "Sulphuric Acid", colour: C.sulphuric, headId: "acid", qtyPer: q.sulphuric, qtyUnit: "Kg", rate: "11.85" },
  { id: "hydrochloric", label: "Hydrochloric Acid", colour: C.hydrochloric, headId: "acid", qtyPer: q.hydrochloric, qtyUnit: "Kg", rate: "14.00" },
  { id: "power", label: "Power & fuel", colour: C.power, headId: "power", amount: q.power },
  { id: "packing", label: "Packing (HDPE bag 50 Kg)", colour: C.packing, headId: "packing-freight", qtyPer: "0.020", qtyUnit: "Nos", rate: "42.50" },
  { id: "freight", label: "Freight inward", colour: C.freight, headId: "packing-freight", amount: q.freight },
  { id: "spent-acid", label: "Less: Spent Acid recovered", colour: C.credit, headId: "spent-acid", qtyPer: "0.200", qtyUnit: "Kg", rate: "0.90", credit: true },
];

const RAW_HEADS: CostHead[] = [
  { id: "basic", label: "Basic purchase rate", colour: C.bentonite },
  { id: "freight", label: "Freight inward", colour: C.freight },
  { id: "handling", label: "Handling & losses", colour: C.power },
];

const rawCost = (basic: string, freight: string, handling: string, handlingLabel: string): CostLine[] => [
  { id: "basic", label: "Basic purchase rate", colour: C.bentonite, headId: "basic", amount: basic },
  { id: "freight", label: "Freight inward", colour: C.freight, headId: "freight", amount: freight },
  { id: "handling", label: handlingLabel, colour: C.power, headId: "handling", amount: handling },
];

const GRADE = { costHeads: BLEACHING_EARTH_HEADS, inwardType: "production" as EntryType, outwardType: "sales" as EntryType };
const RAW = { costHeads: RAW_HEADS, inwardType: "purchase" as EntryType, outwardType: "consumption" as EntryType };
const GRADE_DESCRIPTION = "Finished good · Made from Bentonite + Sulphuric & Hydrochloric acid";
const RAW_DESCRIPTION = "Raw material · Consumed in Bleaching Earth batches";

/** Keyed by product id, in the display order of the design. */
export const ADTON_STOCK_FACTS: Record<string, StockFactsRecord> = {
  bentonite: {
    ...RAW,
    description: RAW_DESCRIPTION,
    costLines: rawCost("8.20", "0.85", "0.45", "Unloading & moisture loss"),
    periodOpening: "297014.82",
    movement: movement([180000, 210000, 160000, 240000, 200000, 220000, 250000, 140000], [150000, 165000, 172000, 181000, 178000, 196000, 188000, 112000]),
    daily: [day(12, 18000, 9400), day(13, 0, 9800), day(14, 12000, 9100)],
    rateHistory: rates(["9.10", "9.15", "9.20", "9.20", "9.25", "9.30", "9.30", "9.35", "9.40", "9.45", "9.50", "9.50"]),
    parties: [
      vol("Ashapura Minechem Ltd", "720000", "9.45", "ashapura"),
      vol("Kutch Bentoclay", "480000", "9.55", "kutch-bentoclay"),
      vol("Gujarat Mineral Traders", "260000", "9.50", "gujarat-mineral"),
      vol("Others (3 parties)", "140000", "9.60"),
    ],
    lastMovementDate: "2026-11-14",
  },
  "bleaching-earth-pure-choice": {
    ...GRADE,
    description: GRADE_DESCRIPTION,
    costLines: bleachingEarthBom({ bentonite: "1.200", sulphuric: "0.180", hydrochloric: "0.120", power: "2.35", freight: "1.10" }),
    periodOpening: "1500",
    movement: movement([8000, 8500, 26000, 30500, 28000, 34000, 31000, 18500], [7300, 7500, 27700, 28000, 30500, 32500, 30500, 20000]),
    daily: [day(12, 1200, 1500), day(13, 1300, 1000), day(14, 1100, 1400)],
    rateHistory: rates(
      ["17.90", "18.05", "18.20", "18.50", "18.40", "18.50", "18.60", "18.90", "19.10", "19.80", "19.40", "19.33"],
      ["27.50", "27.50", "28.00", "28.00", "28.00", "28.50", "28.50", "28.50", "28.75", "29.00", "29.00", "29.00"],
    ),
    parties: [
      vol("Frigorifico Allana Pvt Ltd", "72000", "29.00", "frigorifico-allana"),
      vol("Sanjivani Edible Oils", "48500", "28.75", "sanjivani"),
      vol("Riddhi Refineries", "36000", "28.50", "riddhi"),
      vol("Others (6 parties)", "27500", "28.40"),
    ],
    // The design shows AD/209 here: that is the invoice the sales form opens with, not saved yet. Once
    // it is saved the product's last sale reads AD/209 · 14/11/2026 as drawn.
    lastSale: { voucherNo: "AD/208", date: "2026-11-14" },
    lastMovementDate: "2026-11-14",
  },
  "bleaching-earth-hyper-clean": {
    ...GRADE,
    description: GRADE_DESCRIPTION,
    costLines: bleachingEarthBom({ bentonite: "1.300", sulphuric: "0.200", hydrochloric: "0.140", power: "2.60", freight: "1.15" }),
    periodOpening: "12000",
    movement: movement([38000, 40000, 42000, 44000, 43000, 46000, 45000, 26000], [37000, 39500, 41000, 43500, 42000, 45500, 44500, 24600]),
    daily: [day(12, 1900, 1600), day(13, 1700, 2100), day(14, 1800, 1500)],
    rateHistory: rates(
      ["19.80", "19.95", "20.10", "20.30", "20.40", "20.50", "20.60", "20.75", "20.90", "21.20", "21.15", "21.10"],
      ["26.50", "26.50", "27.00", "27.00", "27.00", "27.50", "27.50", "27.50", "27.75", "28.00", "28.00", "28.00"],
    ),
    parties: [
      vol("Ruchi Soya Industries", "118000", "28.00", "ruchi-soya"),
      vol("Gokul Agro Resources", "86000", "27.75", "gokul-agro"),
      vol("N K Proteins", "64000", "27.50", "nk-proteins"),
      vol("Others (8 parties)", "49600", "27.40"),
    ],
    lastSale: { voucherNo: "AD/206", date: "2026-11-13" },
    lastMovementDate: "2026-11-14",
  },
  "bleaching-earth-crystal-brite": {
    ...GRADE,
    description: GRADE_DESCRIPTION,
    costLines: bleachingEarthBom({ bentonite: "1.350", sulphuric: "0.240", hydrochloric: "0.180", power: "3.25", freight: "1.29" }),
    periodOpening: "6000",
    movement: movement([14000, 15000, 15500, 16500, 16000, 17500, 17000, 9500], [13500, 14800, 15200, 16400, 15900, 17200, 16700, 7700]),
    daily: [day(12, 700, 500), day(13, 600, 900), day(14, 650, 0)],
    rateHistory: rates(
      ["22.10", "22.25", "22.40", "22.60", "22.70", "22.80", "22.90", "23.00", "23.15", "23.50", "23.45", "23.40"],
      ["32.00", "32.00", "32.50", "32.50", "32.50", "33.00", "33.00", "33.00", "33.50", "34.00", "34.00", "34.00"],
    ),
    parties: [
      vol("Adani Wilmar Ltd", "46000", "34.00", "adani-wilmar"),
      vol("Cargill India Pvt Ltd", "31500", "33.75", "cargill"),
      vol("Kaleesuwari Refinery", "22400", "33.50", "kaleesuwari"),
      vol("Others (4 parties)", "17500", "33.40"),
    ],
    lastSale: { voucherNo: "AD/207", date: "2026-11-13" },
    lastMovementDate: "2026-11-14",
  },
  "hydrochloric-acid": {
    ...RAW,
    description: RAW_DESCRIPTION,
    costLines: rawCost("12.60", "1.10", "0.30", "Tanker handling"),
    periodOpening: "31500",
    movement: movement([22000, 24000, 23000, 26000, 25000, 27000, 26000, 15000], [21000, 23500, 24000, 25500, 24500, 27500, 26500, 14500]),
    daily: [day(12, 0, 900), day(13, 3000, 950), day(14, 0, 880)],
    rateHistory: rates(["13.20", "13.30", "13.40", "13.50", "13.60", "13.60", "13.70", "13.80", "13.90", "13.90", "14.00", "14.00"]),
    parties: [
      vol("Gujarat Alkalies & Chemicals Ltd", "96000", "14.00", "gacl"),
      vol("Meghmani Finechem", "58000", "14.10", "meghmani"),
      vol("Others (2 parties)", "34000", "13.90"),
    ],
    lastMovementDate: "2026-11-14",
  },
  "sulphuric-acid": {
    ...RAW,
    description: RAW_DESCRIPTION,
    costLines: rawCost("10.60", "0.95", "0.30", "Tanker handling"),
    periodOpening: "44000",
    movement: movement([30000, 32000, 34000, 36000, 35000, 38000, 37000, 21000], [29000, 31500, 33000, 35500, 35000, 37500, 36500, 20400]),
    daily: [day(12, 4000, 1300), day(13, 0, 1350), day(14, 0, 1250)],
    rateHistory: rates(["11.20", "11.25", "11.30", "11.40", "11.45", "11.50", "11.55", "11.60", "11.70", "11.75", "11.80", "11.85"]),
    parties: [
      vol("Hindalco Industries (Birla Copper)", "128000", "11.80", "hindalco"),
      vol("Gujarat State Fertilizers", "86000", "11.90", "gsfc"),
      vol("Others (2 parties)", "49000", "11.90"),
    ],
    lastMovementDate: "2026-11-14",
  },
  "spent-acid": {
    description: "By-product · Recovered from Bleaching Earth batches",
    costHeads: [{ id: "realisable", label: "Realisable value", colour: C.bentonite }],
    costLines: [{ id: "realisable", label: "Valued at realisable value", colour: C.bentonite, headId: "realisable", amount: "0.90" }],
    periodOpening: "9500",
    inwardType: "production",
    outwardType: "sales",
    movement: movement([9000, 9500, 8800, 9600, 3100, 0, 0, 0], [8000, 9000, 9200, 9000, 1900, 0, 0, 0]),
    daily: [],
    rateHistory: rates(
      ["0.85", "0.85", "0.85", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90"],
      ["0.85", "0.85", "0.85", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90", "0.90"],
    ),
    parties: [vol("Shree Chem Traders", "22000", "0.90", "shree-chem"), vol("Narmada Effluent Recyclers", "15100", "0.90", "narmada-recyclers")],
    lastSale: { voucherNo: "AD/118", date: "2026-08-10" },
    lastMovementDate: "2026-08-10",
  },
};
