import { GST_STATES } from "@fm/gst";
import { naturalSide, type Account, type ChargeAccount, type ChargeRow, type EwayBill, type InvoiceDraft, type InvoiceKind, type ItemRow, type Lookups, type ShippingAddress } from "@fm/domain";

/** Client-side helpers for the invoice form: blank drafts, row ids, party addresses. Server rules live in @fm/domain. */

export const STATE_OPTIONS = Object.entries(GST_STATES)
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name));

export const stateName = (code: string): string => GST_STATES[code] ?? code;

let seq = 0;
export const newId = (prefix: string): string => `${prefix}-${++seq}`;

export const isParty = (a: Account): boolean => a.kind === "party";

export const chargeAccountById = (accounts: ChargeAccount[], id: string): ChargeAccount => accounts.find((c) => c.id === id) ?? accounts[0]!;

export const blankItem = (kind: InvoiceKind): ItemRow => ({ id: newId("item"), productId: null, classification: "Goods", bags: "", side: naturalSide(kind), quantity: "", unit: "", rate: "" });

/** Keep one empty row at the end of the grid: it is where the next product is typed. */
export const withTrailingBlank = (kind: InvoiceKind, items: ItemRow[]): ItemRow[] =>
  items.length > 0 && !items[items.length - 1]!.productId ? items : [...items, blankItem(kind)];

export const defaultCharges = (accounts: ChargeAccount[]): ChargeRow[] =>
  (["discount", "insurance", "freight"] as const).map((accountId) => {
    const account = chargeAccountById(accounts, accountId);
    return { id: newId("charge"), accountId: account.id, sign: account.defaultSign, mode: account.defaultMode, value: "0" };
  });

export const blankDraft = (kind: InvoiceKind, series: string, number: number, date: string, lookups: Lookups): InvoiceDraft => ({
  series,
  number: String(number),
  date,
  payment: "Debit",
  invoiceTypeId: lookups.invoiceTypes[0]?.id ?? "tax",
  ledgerAccountId: lookups.ledgerAccounts[kind][0]?.id ?? "",
  partyId: null,
  shippingAddress: "",
  placeOfSupply: lookups.firmStateCode,
  gstRate: "18",
  items: [blankItem(kind)],
  charges: defaultCharges(lookups.chargeAccounts),
  eway: null,
});

export const defaultEway = (draft: InvoiceDraft, lookups: Lookups): EwayBill => ({
  fromAddress: lookups.eway.fromAddresses[0] ?? "",
  transporterId: "",
  transportId: "",
  mode: lookups.eway.transportModes[0] ?? "Road",
  distanceKm: "0.00",
  vehicleType: lookups.eway.vehicleTypes[0] ?? "Regular",
  vehicleNo1: "",
  vehicleNo2: "",
  lrNo: "",
  transDate: draft.date,
  preparationDate: draft.date,
  preparationTime: "",
  removalDate: draft.date,
  removalTime: "",
  dispatchState: lookups.firmStateCode,
  shipToState: draft.placeOfSupply,
  transactionType: lookups.eway.transactionTypes[0] ?? "Regular",
});

/** The party's state code: its own, else the first two digits of its GSTIN. */
export const partyStateCode = (a: Account | undefined): string | undefined => a?.stateCode ?? a?.gstin?.slice(0, 2);

/** Shipping addresses of a party; a party without any ships to its billing city and state. */
export const addressesOf = (a: Account | undefined, fallbackState: string): ShippingAddress[] => {
  if (!a) return [];
  if (a.addresses && a.addresses.length > 0) return a.addresses;
  return [{ label: [a.city, a.state].filter(Boolean).join(", ") || "Same as billing address", stateCode: partyStateCode(a) ?? fallbackState }];
};
