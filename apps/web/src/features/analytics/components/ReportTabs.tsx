import { Link } from "@tanstack/react-router";
import { cn, focusRing } from "@/shared/ui";
import { STOCK_ANALYTICS_PATH, MATERIALS_PATH } from "../paths";
import { useAnalytics } from "../store";
import type { ReportTab } from "../store";

type TabId = ReportTab | "materials";

const TABS: { id: TabId; label: string; to: string }[] = [
  { id: "report", label: "Stock report", to: STOCK_ANALYTICS_PATH },
  { id: "materials", label: "Material analysis", to: MATERIALS_PATH },
  { id: "chart", label: "Chart", to: STOCK_ANALYTICS_PATH },
];

/** Stock report · Material analysis · Chart. Material analysis is its own route (10b); the other two share screen 10. */
export function ReportTabs({ active }: { active: TabId }) {
  const setTab = useAnalytics((s) => s.setTab);
  return (
    <nav aria-label="Stock analytics views" className="flex shrink-0 gap-5 border-b border-border px-4">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          to={tab.to}
          aria-current={tab.id === active ? "page" : undefined}
          onClick={() => tab.id !== "materials" && setTab(tab.id)}
          className={cn(
            "-mb-px border-b-2 py-3 text-[13px]/[normal] whitespace-nowrap",
            focusRing,
            tab.id === active ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-text",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
