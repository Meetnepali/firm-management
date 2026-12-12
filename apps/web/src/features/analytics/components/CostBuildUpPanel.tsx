import { dec, isNegative } from "@fm/money";
import { Card, cn } from "@/shared/ui";
import { costBuildUp, fmtRate } from "../calc";
import type { Product } from "../calc";
import { PanelTitle } from "./ui";

const TH = "border-b border-border bg-bg py-[7px] text-[12px]/[normal] font-semibold text-muted";
const TD = "border-b border-border pt-[7px] pb-[6px] text-[13px]/[normal]";
const DASH = "—";
const MINUS = "−";

/** Cost build-up per unit: every input of the bill of materials, its cost and its share of the gross cost. */
export function CostBuildUpPanel({ product }: { product: Product }) {
  const build = costBuildUp(product);
  return (
    <Card className="flex min-w-0 flex-1 flex-col self-start overflow-hidden">
      <PanelTitle title={`Cost build-up per ${product.unit}`} sub={product.kind === "finished" ? "Bill of materials · edit in Edit cost heads" : "Cost heads · edit in Edit cost heads"} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-separate border-spacing-0 tabular">
          <thead>
            <tr>
              <th scope="col" className={cn(TH, "pl-4 text-left")}>
                Input
              </th>
              <th scope="col" className={cn(TH, "w-[100px] text-right")}>
                Qty per {product.unit}
              </th>
              <th scope="col" className={cn(TH, "w-[90px] text-right")}>
                Rate ₹
              </th>
              <th scope="col" className={cn(TH, "w-[100px] text-right")}>
                Cost / {product.unit} ₹
              </th>
              <th scope="col" className={cn(TH, "w-[86px] pr-4 text-right")}>
                Share
              </th>
            </tr>
          </thead>
          <tbody>
            {build.rows.map(({ line, cost, share }) => (
              <tr key={line.id}>
                <th scope="row" className={cn(TD, "pl-4 text-left font-normal text-text")}>
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: line.colour }} />
                    {line.label}
                  </span>
                </th>
                <td className={cn(TD, "text-right text-muted")}>{line.qtyPer ? `${line.qtyPer} ${line.qtyUnit ?? ""}` : DASH}</td>
                <td className={cn(TD, "text-right text-muted")}>{line.rate ? fmtRate(line.rate) : DASH}</td>
                <td className={cn(TD, "text-right", line.credit ? "text-credit" : "text-text")}>{isNegative(cost) ? `${MINUS}${fmtRate(dec(cost).abs().toFixed(2))}` : fmtRate(cost)}</td>
                <td className={cn(TD, "pr-4 text-right", line.credit ? "text-credit" : "text-muted")}>{share === null ? "credit" : `${share}%`}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-primary-soft text-[13px]/[normal] font-semibold">
              <th scope="row" className="py-[7px] pl-4 text-left font-semibold text-text">
                Landed cost
              </th>
              <td />
              <td />
              <td className="py-[7px] text-right text-primary" data-testid="landed-cost">
                {fmtRate(build.landed)}
              </td>
              <td className="py-[7px] pr-4 text-right text-muted">100%</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}
