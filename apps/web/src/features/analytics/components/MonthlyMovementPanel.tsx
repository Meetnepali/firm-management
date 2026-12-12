import type { StockFacts } from "@fm/domain";
import { useState } from "react";
import { formatDate } from "@/shared/lib/dates";
import { Card, cn, focusRing } from "@/shared/ui";
import { fmtQty, fmtRate, inwardLabel, monthlyMovement, movementSummary, outwardLabel } from "../calc";
import type { Product } from "../calc";
import { PanelTitle } from "./ui";

const TH = "border-b border-border bg-bg py-[7px] text-[12px]/[normal] font-semibold text-muted text-right";
const TD = "border-b border-border pt-[7px] pb-[6px] text-[13px]/[normal] text-right";
const DASH = "—";
const RECENT = 6;

const SOURCE: Record<Product["kind"], string> = {
  finished: "produced from Bentonite batches",
  raw: "purchased, consumed in production",
  "by-product": "recovered from Bleaching Earth batches",
};

/** Month-wise opening, inward, outward and closing stock, with that month's cost and sale rate. */
export function MonthlyMovementPanel({ facts, product }: { facts: StockFacts; product: Product }) {
  const [showAll, setShowAll] = useState(false);
  const months = monthlyMovement(product, facts.period.to);
  const total = movementSummary(product);
  const rows = showAll ? months : months.slice(-RECENT);

  return (
    <Card className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <PanelTitle title="Monthly movement" sub={`${product.unit} · ${SOURCE[product.kind]}`} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-separate border-spacing-0 tabular">
          <thead>
            <tr>
              <th scope="col" className={cn(TH, "pl-4 !text-left")}>
                Month
              </th>
              <th scope="col" className={cn(TH, "w-[90px]")}>
                Opening
              </th>
              <th scope="col" className={cn(TH, "w-[90px]")}>
                {inwardLabel(product)}
              </th>
              <th scope="col" className={cn(TH, "w-[90px]")}>
                {outwardLabel(product)}
              </th>
              <th scope="col" className={cn(TH, "w-[90px]")}>
                Closing
              </th>
              <th scope="col" className={cn(TH, "w-[80px]")}>
                Avg cost ₹
              </th>
              <th scope="col" className={cn(TH, "w-[96px] pr-4")}>
                Sale rate ₹
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.month}>
                <th scope="row" className={cn(TD, "pl-4 !text-left font-normal text-text")}>
                  {m.label}
                </th>
                <td className={cn(TD, "text-muted")}>{fmtQty(m.opening)}</td>
                <td className={cn(TD, "text-muted")}>{fmtQty(m.inward)}</td>
                <td className={cn(TD, "text-text")}>{fmtQty(m.outward)}</td>
                <td className={cn(TD, "text-muted")}>{fmtQty(m.closing)}</td>
                <td className={cn(TD, "text-muted")}>{m.landedCost ? fmtRate(m.landedCost) : DASH}</td>
                <td className={cn(TD, "pr-4 text-muted")}>{m.saleRate ? fmtRate(m.saleRate) : DASH}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-[13px]/[normal] font-semibold text-text" data-testid="movement-total">
              <th scope="row" className="py-[7px] pl-4 text-left font-semibold">
                {formatDate(facts.period.from).slice(0, 5)} – {formatDate(facts.period.to)}
              </th>
              <td className="py-[7px] text-right">{fmtQty(total.opening)}</td>
              <td className="py-[7px] text-right text-credit">{fmtQty(total.inward)}</td>
              <td className="py-[7px] text-right text-debit">{fmtQty(total.outward)}</td>
              <td className="py-[7px] text-right">{fmtQty(total.closing)}</td>
              <td />
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {months.length > RECENT && (
        <div className="mt-auto flex items-center gap-2 border-t border-border px-4 py-2 text-[12px]/[normal] text-muted">
          {showAll ? `All ${months.length} months of the period` : `Last ${RECENT} of ${months.length} months`}
          <button type="button" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)} className={cn("cursor-pointer rounded-sm font-medium text-primary hover:underline", focusRing)}>
            {showAll ? `Show last ${RECENT}` : "Show all"}
          </button>
        </div>
      )}
    </Card>
  );
}
