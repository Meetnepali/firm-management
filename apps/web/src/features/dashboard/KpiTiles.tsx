import { formatINR, isNegative, isZero } from "@fm/money";
import { Link } from "@tanstack/react-router";
import { Boxes, HandCoins, Landmark, ShoppingCart, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/ui";
import type { Kpi, KpiId } from "@fm/domain";

const ICONS: Record<KpiId, LucideIcon> = { cash: Wallet, bank: Landmark, sales: TrendingUp, purchase: ShoppingCart, stock: Boxes, outstanding: HandCoins };

/** Where each tile drills down to, and which amounts always read as "money owed" (red). Sales and Purchase open their registers. */
const TILE: Record<KpiId, { to: string; alert?: boolean }> = {
  cash: { to: "/cash" },
  bank: { to: "/bank" },
  sales: { to: "/sales/register" },
  purchase: { to: "/purchase/register" },
  stock: { to: "/analytics/stock-analytics" },
  outstanding: { to: "/reports/outstanding", alert: true },
};

export function KpiTiles({ kpis }: { kpis: Kpi[] }) {
  return (
    <ul className="grid w-full shrink-0 grid-cols-2 gap-x-4 xl:grid-cols-3 gap-y-6" aria-label="Key figures">
      {kpis.map((kpi) => {
        const Icon = ICONS[kpi.id];
        const { to, alert } = TILE[kpi.id];
        const red = alert ? !isZero(kpi.amount) : isNegative(kpi.amount);
        return (
          <li key={kpi.id} className="min-w-0">
            <Link
              to={to}
              className="flex items-center gap-3.5 rounded-[10px] bg-surface p-[18px] outline outline-1 -outline-offset-1 outline-border transition-colors hover:outline-primary/50 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft">
                <Icon className="size-5 text-primary" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[13px]/[normal] text-muted">{kpi.label}</span>
                <span className={cn("text-[22px]/[normal] font-semibold whitespace-nowrap", red ? "text-debit" : "text-text")}>{formatINR(kpi.amount)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
