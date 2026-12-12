import type { Account, EwayBill, InvoiceDraft, Lookups, Product } from "@fm/domain";
import { blankDraft, blankItem, newId } from "./draft";

/**
 * Demo content, not server data: the invoice drawn in design 07 (AD / 209 to Frigorifico Allana, 35,000 Kg at 29.00,
 * place of supply Maharashtra) and the e-way bill of design 08. /sales opens on it until AD / 209 exists in the books.
 */
const PARTY_ID = "frigorifico-allana";
const PRODUCT_ID = "bleaching-earth-pure-choice";
const SERIES = "AD";
const NUMBER = 209;

export const sampleApplies = (lookups: Lookups, accounts: Account[], products: Product[], taken: Array<{ series: string; number: number }>): boolean =>
  lookups.invoiceSeries.sales.includes(SERIES) &&
  accounts.some((a) => a.id === PARTY_ID) &&
  products.some((p) => p.id === PRODUCT_ID) &&
  !taken.some((i) => i.series === SERIES && i.number === NUMBER);

export const sampleSalesDraft = (lookups: Lookups): InvoiceDraft => ({
  ...blankDraft("sales", SERIES, NUMBER, "2026-11-14", lookups),
  partyId: PARTY_ID,
  shippingAddress: "Village Sarsan, Khalapur, Raigad",
  placeOfSupply: "27",
  items: [{ id: newId("item"), productId: PRODUCT_ID, classification: "Goods", bags: "1400", side: "Cr", quantity: "35000", unit: "Kilogram", rate: "29.00" }, blankItem("sales")],
});

export const sampleEway = (lookups: Lookups): EwayBill => ({
  fromAddress: lookups.eway.fromAddresses[0] ?? "",
  transporterId: "raza",
  transportId: "",
  mode: "Road",
  distanceKm: "0.00",
  vehicleType: "Regular",
  vehicleNo1: "MH 46 C 2357",
  vehicleNo2: "",
  lrNo: "503",
  transDate: "2026-11-14",
  preparationDate: "2026-11-14",
  preparationTime: "17:56",
  removalDate: "2026-11-14",
  removalTime: "17:56",
  dispatchState: lookups.firmStateCode,
  shipToState: "27",
  transactionType: "Regular",
});
