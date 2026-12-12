import { Link } from "@tanstack/react-router";
import { add, dec } from "@fm/money";
import { Card, linkClass } from "@/shared/ui";
import { fmtQty, pct, rupee } from "../calc";
import type { Product } from "../calc";
import { PanelTitle } from "./ui";

/** Customers (or, for raw materials, suppliers) by quantity for the period, with their share of the total as a bar. */
export function TopPartiesPanel({ product }: { product: Product }) {
  const total = add(...product.parties.map((p) => p.qty));
  const suppliers = product.kind === "raw";
  return (
    <Card className="flex w-full shrink-0 flex-col overflow-hidden @4xl:w-[440px]">
      <PanelTitle title={suppliers ? "Top suppliers" : "Top customers"} sub={`${product.parentId ? "This grade" : "This product"} · this period`} />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <ul className="flex flex-col gap-3">
          {product.parties.map((p) => {
            // A negative quantity (a return) has no bar.
            const share = pct(dec(p.qty).isNegative() ? "0" : p.qty, total);
            return (
              <li key={p.partyId ?? p.party} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  {p.partyId ? (
                    <Link to="/reports/ledger-account" search={{ account: p.partyId }} title={`Open the ledger of ${p.party}`} className={`min-w-0 flex-1 truncate text-[13px]/[normal] font-medium ${linkClass}`}>
                      {p.party}
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-[13px]/[normal] font-medium text-text">{p.party}</span>
                  )}
                  <span className="text-[12px]/[normal] text-muted tabular">
                    {fmtQty(p.qty)} {product.unit}
                  </span>
                  <span className="text-[12px]/[normal] font-semibold text-text tabular">@ {rupee(p.rate)}</span>
                </div>
                <div role="img" aria-label={`${share}% of the quantity`} className="h-1.5 rounded-[3px] bg-[#EEF0F3]">
                  <div className="h-1.5 rounded-[3px] bg-primary" style={{ width: `${Math.min(100, Math.max(0, Number(share)))}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex-1" />
        <p className="text-[11px]/[normal] text-muted">Cost and {suppliers ? "supplier" : "customer"} figures are sample values</p>
      </div>
    </Card>
  );
}
