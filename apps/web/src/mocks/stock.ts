import { landedCostOf, naturalSide, num, type InvoiceKind, type PartyVolume, type Product, type StockFacts, type StockProduct, type StockProductKind } from "@fm/domain";
import { add, dec, mul, toMoney, type Money } from "@fm/money";
import { accountOf } from "./ledger";
import type { FirmBooks, ProductRecord, StockFactsRecord } from "./types";

/**
 * Stock, derived from the books like everything else: goods lines of posted sales invoices reduce a
 * product's stock, purchase lines increase it, and a line on the opposite side (a return) reverses that.
 * Pure functions over `FirmBooks`.
 */

/** One goods line of a posted invoice. */
export interface StockMovement {
  /** ISO yyyy-mm-dd */
  date: string;
  productId: string;
  kind: InvoiceKind;
  /** Signed quantity in the product's unit: positive = into stock. */
  qty: string;
  /** Quantity in the invoice's own direction (sold / purchased): negative for a return line. */
  docQty: string;
  rate: string;
  /** docQty × rate */
  value: string;
  partyId: string;
  invoiceId: string;
  series: string;
  number: number;
}

const plain = (v: string | number): string => dec(v).toString();
const sum = (values: string[]): string => values.reduce((acc, v) => acc.plus(v), dec(0)).toString();

/** Goods lines of every posted invoice, oldest first. */
export function stockMovements(books: FirmBooks, asOn?: string): StockMovement[] {
  const out: StockMovement[] = [];
  for (const inv of books.invoices) {
    if (inv.status === "cancelled" || (asOn && inv.date > asOn)) continue;
    for (const item of inv.draft.items) {
      const product = books.products.find((p) => p.id === item.productId);
      if (!product || product.classification !== "Goods" || item.quantity === "" || item.rate === "") continue;
      const isNatural = item.side === naturalSide(inv.kind);
      const docQty = dec(num(item.quantity)).times(isNatural ? 1 : -1);
      out.push({
        date: inv.date,
        productId: product.id,
        kind: inv.kind,
        qty: (inv.kind === "purchase" ? docQty : docQty.negated()).toString(),
        docQty: docQty.toString(),
        rate: num(item.rate),
        value: docQty.times(num(item.rate)).toString(),
        partyId: inv.partyId,
        invoiceId: inv.id,
        series: inv.series,
        number: inv.number,
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.number - b.number));
}

/** Rate the stock of a product is valued at: its landed cost when it has a cost build-up, else the purchase rate. */
export function costRateOf(books: FirmBooks, product: ProductRecord): string {
  if (product.classification !== "Goods") return "0.00";
  const facts = books.stock.facts[product.id];
  return facts ? landedCostOf(facts.costLines) : toMoney(product.costRate ?? product.purchaseRate);
}

/** Quantity on hand per product id: opening stock + invoice movements. */
export function stockOnHand(books: FirmBooks, asOn?: string): Map<string, string> {
  const out = new Map<string, string>(books.products.map((p) => [p.id, plain(p.openingStock)]));
  for (const m of stockMovements(books, asOn)) out.set(m.productId, sum([out.get(m.productId) ?? "0", m.qty]));
  return out;
}

/** Value of all stock at cost: the itemised products plus the stock that is not itemised. */
export function stockValue(books: FirmBooks, asOn?: string): Money {
  const onHand = stockOnHand(books, asOn);
  return add(books.stock.unitemisedValue, ...books.products.filter((p) => p.classification === "Goods").map((p) => mul(onHand.get(p.id) ?? "0", costRateOf(books, p))));
}

/** The product as the API returns it, with its live stock. */
export function toProduct(books: FirmBooks, record: ProductRecord, onHand: Map<string, string> = stockOnHand(books)): Product {
  const { costRate: _own, ...rest } = record;
  const stockQ1 = toMoney(onHand.get(record.id) ?? "0");
  const costRate = costRateOf(books, record);
  const hasBags = record.bagSize && !dec(record.bagSize).isZero();
  return { ...rest, costRate, stockQ1, stockQ2: hasBags ? dec(stockQ1).dividedBy(record.bagSize!).toFixed(2) : "0.00", stockValue: mul(stockQ1, costRate) };
}

// ── stock analytics facts ───────────────────────────────────────────────────────────────────────

const STOCK_KINDS: StockProductKind[] = ["raw", "finished", "by-product"];
const later = (a: string, b: string): string => (a > b ? a : b);

/** Customers of what is sold, suppliers of what is bought in. */
const partyKindOf = (facts: StockFactsRecord): InvoiceKind => (facts.inwardType === "purchase" ? "purchase" : "sales");

/**
 * Stock facts for analytics: the seeded aggregates (production, consumption, history that is not in the
 * books as documents) merged with the goods lines of every posted invoice.
 */
export function stockFacts(books: FirmBooks): StockFacts {
  const stock = books.stock;
  const moves = stockMovements(books);
  const inPeriod = moves.filter((m) => m.date >= stock.period.from);
  const lastDate = inPeriod.reduce((acc, m) => later(acc, m.date), stock.period.to);
  const unitShort = (name: string): string => UNIT_SHORT[name] ?? name;

  // Every product reports the same months, so a month that only one product moved in exists for all.
  const seedMonths = Object.values(stock.facts).flatMap((f) => f.movement.map((m) => m.month));
  const months = [...new Set([...seedMonths, ...inPeriod.map((m) => m.date.slice(0, 7))])].sort();

  const products = books.products.flatMap((product): StockProduct[] => {
    const facts = stock.facts[product.id];
    if (!facts) return [];
    const mine = moves.filter((m) => m.productId === product.id);
    const minePeriod = mine.filter((m) => m.date >= stock.period.from);
    const inward = (list: typeof mine): string => sum(list.filter((m) => m.kind === "purchase").map((m) => m.docQty));
    const outward = (list: typeof mine): string => sum(list.filter((m) => m.kind === "sales").map((m) => m.docQty));

    const movement = months.map((month) => {
      const seed = facts.movement.find((m) => m.month === month);
      const docs = minePeriod.filter((m) => m.date.startsWith(month));
      return { month, inward: sum([seed?.inward ?? "0", inward(docs)]), outward: sum([seed?.outward ?? "0", outward(docs)]) };
    });

    const days = [...new Set([...facts.daily.map((d) => d.date), ...minePeriod.map((m) => m.date)])].sort();
    const daily = days
      .map((date) => {
        const seed = facts.daily.find((d) => d.date === date);
        const docs = minePeriod.filter((m) => m.date === date);
        return { date, inward: sum([seed?.inward ?? "0", inward(docs)]), outward: sum([seed?.outward ?? "0", outward(docs)]) };
      })
      .filter((d) => !dec(d.inward).isZero() || !dec(d.outward).isZero());

    const partyKind = partyKindOf(facts);
    const volumes = facts.parties.map((p) => ({ ...p }));
    for (const m of minePeriod.filter((x) => x.kind === partyKind)) {
      let row = volumes.find((v) => v.partyId === m.partyId);
      if (!row) {
        row = { partyId: m.partyId, party: accountOf(books, m.partyId)?.name ?? m.partyId, qty: "0", value: "0" };
        // New parties go above the roll-up rows ("Others (6 parties)").
        const rollUp = volumes.findIndex((v) => !v.partyId);
        volumes.splice(rollUp < 0 ? volumes.length : rollUp, 0, row);
      }
      row.qty = sum([row.qty, m.docQty]);
      row.value = sum([row.value, m.value]);
    }
    const parties = volumes
      .filter((v) => !dec(v.qty).isZero())
      .map((v): PartyVolume => ({ ...(v.partyId ? { partyId: v.partyId } : {}), party: v.party, qty: v.qty, rate: dec(v.value).dividedBy(v.qty).toFixed(2) }));

    const sales = mine.filter((m) => m.kind === "sales" && !dec(m.docQty).isNegative());
    const lastInvoice = sales.at(-1);
    const lastSale = lastInvoice && (!facts.lastSale || lastInvoice.date >= facts.lastSale.date) ? { voucherNo: `${lastInvoice.series}/${lastInvoice.number}`, date: lastInvoice.date } : facts.lastSale;

    const before = mine.filter((m) => m.date < stock.period.from);
    return [
      {
        id: product.id,
        name: product.name,
        kind: STOCK_KINDS.find((k) => k === product.kind) ?? "raw",
        groupId: product.groupId ?? "raw-material",
        unit: unitShort(product.unit),
        hsn: product.hsn,
        ...(product.alias ? { alias: product.alias } : {}),
        ...(product.parentId ? { parentId: product.parentId } : {}),
        ...(product.gradeNo !== undefined ? { gradeNo: product.gradeNo } : {}),
        description: facts.description,
        costHeads: facts.costHeads,
        costLines: facts.costLines,
        periodOpening: sum([facts.periodOpening, ...before.map((m) => m.qty)]),
        inwardType: facts.inwardType,
        outwardType: facts.outwardType,
        movement,
        daily,
        rateHistory: facts.rateHistory,
        parties,
        ...(lastSale ? { lastSale } : {}),
        lastMovementDate: mine.reduce((acc, m) => later(acc, m.date), facts.lastMovementDate),
      },
    ];
  });

  return {
    period: { from: stock.period.from, to: lastDate },
    dailyRange: { from: stock.dailyRange.from, to: later(stock.dailyRange.to, lastDate) },
    slowMovingDays: stock.slowMovingDays,
    altUnit: stock.altUnit,
    groups: stock.groups,
    families: stock.families,
    products,
  };
}

/** Closing quantity of a product according to its facts: period opening + inward − outward. */
export const factsClosing = (p: Pick<StockProduct, "periodOpening" | "movement">): string =>
  sum([p.periodOpening, ...p.movement.map((m) => m.inward), ...p.movement.map((m) => dec(m.outward).negated().toString())]);

/** units lookup: name used on documents → short form used in reports. */
export const UNITS = [
  { name: "Kilogram", short: "Kg" },
  { name: "Tonne", short: "MT" },
  { name: "Litre", short: "Ltr" },
  { name: "Bag", short: "Bag" },
  { name: "Nos", short: "Nos" },
];

const UNIT_SHORT: Record<string, string> = Object.fromEntries(UNITS.map((u) => [u.name, u.short]));
