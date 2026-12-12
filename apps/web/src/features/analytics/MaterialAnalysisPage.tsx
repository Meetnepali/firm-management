import { Calendar, Layers, Package, Recycle, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useStockFacts } from "@/shared/api";
import { SearchField } from "@/shared/forms";
import { formatDate } from "@/shared/lib/dates";
import { Card, chipClass, cn, focusRing } from "@/shared/ui";
import { fmtPct, fullName, materialEntries, productMetrics, rupee, stockKpis, totalStockValue } from "./calc";
import { downloadCsv } from "./csv";
import { CostCard } from "./components/CostCard";
import { MaterialTable } from "./components/MaterialTable";
import { ReportTabs } from "./components/ReportTabs";
import { StockAnalyticsHeader } from "./components/StockAnalyticsHeader";
import { PrintStyles } from "./components/PrintStyles";
import { KpiTile } from "./components/ui";
import { useAnalytics } from "./store";
import type { MaterialFilter } from "./store";

const FILTERS: { id: MaterialFilter; label: string; icon: LucideIcon }[] = [
  { id: "all", label: "All products", icon: Layers },
  { id: "raw-material", label: "Raw material", icon: Package },
  { id: "bleaching-earth", label: "Bleaching Earth", icon: Sparkles },
  { id: "by-product", label: "By-product", icon: Recycle },
];

const DEFAULT_SELECTED = "bleaching-earth-pure-choice";

/** 10b · Stock Analytics › Material analysis. */
export function MaterialAnalysisPage() {
  const facts = useStockFacts();
  const filter = useAnalytics((s) => s.materialFilter);
  const setFilter = useAnalytics((s) => s.setMaterialFilter);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(DEFAULT_SELECTED);

  const kpis = useMemo(() => stockKpis(facts), [facts]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return facts.products.filter((p) => (filter === "all" || p.groupId === filter) && (!q || `${fullName(facts, p)} ${p.alias ?? ""}`.toLowerCase().includes(q)));
  }, [facts, filter, query]);
  const entries = useMemo(() => materialEntries(facts, visible), [facts, visible]);
  const selected = facts.products.find((p) => p.id === selectedId);
  const exportCsv = () =>
    downloadCsv(`material-analysis-${facts.period.to}.csv`, [
      ["Product", "Unit", "Closing qty", "Avg cost", "Stock value", "Sale rate", "Margin %"],
      ...visible.map((p) => {
        const m = productMetrics(p);
        return [fullName(facts, p), p.unit, m.closingQty, m.landedCost, m.stockValue, m.saleRate ?? "", m.marginPct === null ? "" : Number(m.marginPct).toFixed(1)];
      }),
    ]);
  const families = entries.flatMap((e) => (e.kind === "family" ? [`${e.family.name} in ${e.grades.length} ${e.grades.length === 1 ? "grade" : "grades"}`] : []));

  return (
    <div data-analytics-print className="@container flex min-h-full flex-col gap-[18px] p-7">
      <PrintStyles />
      <StockAnalyticsHeader subtitle="Cost, margin and movement for every material" onExport={exportCsv} />

      <div className="flex shrink-0 flex-wrap gap-3">
        <KpiTile label="Stock value at cost" value={rupee(kpis.stockValue)} hint="Weighted average cost" />
        <KpiTile label="Materials in stock" value={kpis.productCount} hint={kpis.productBreakdown} />
        <KpiTile label="Average gross margin" value={kpis.avgMargin === null ? "—" : fmtPct(kpis.avgMargin)} hint={kpis.avgMarginHint} hintClass="text-credit" />
        <KpiTile label="Slow-moving" value={kpis.slowMovingCount} hint={kpis.slowMovingHint} hintClass={kpis.hasSlowMoving ? "text-debit" : "text-credit"} />
      </div>

      <Card data-print-flow className="flex min-h-[420px] flex-1 flex-col overflow-hidden">
        <div className="contents print:hidden">
          <ReportTabs active="materials" />
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
          <span className={chipClass()} title="Period of the analysis">
            <Calendar size={14} aria-hidden className="text-muted" />
            {formatDate(facts.period.from)} – {formatDate(facts.period.to)}
          </span>
          <div role="group" aria-label="Filter by product group" className="flex flex-wrap items-center gap-2">
            {FILTERS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={cn(chipClass(filter === id), "cursor-pointer", focusRing, filter !== id && "hover:bg-bg")}>
                <Icon size={14} aria-hidden className={filter === id ? "text-primary" : "text-muted"} />
                {label}
              </button>
            ))}
          </div>
          <div className="flex-1" />
          <SearchField size="sm" nativeClear label="Search product" className="w-[200px]" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search product" />
        </div>

        <div className="flex min-h-0 flex-1 flex-col @4xl:flex-row">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-auto">
              <MaterialTable facts={facts} entries={entries} selectedId={selectedId} onSelect={setSelectedId} forceExpanded={query.trim() !== ""} />
              {visible.length === 0 && <p className="px-4 py-6 text-[13px]/[normal] text-muted">No products match{query.trim() ? ` "${query.trim()}"` : " this filter"}.</p>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border px-4 py-2.5">
              <span className="text-[12px]/[normal] text-muted">{[`${visible.length} ${visible.length === 1 ? "product" : "products"}`, ...families, "sample cost values"].join(" · ")}</span>
              <span className="text-[13px]/[normal] font-semibold text-text tabular">Total stock value&nbsp; {rupee(totalStockValue(visible))}</span>
            </div>
          </div>
          {selected && <CostCard key={selected.id} facts={facts} product={selected} onClose={() => setSelectedId(null)} />}
        </div>
      </Card>
    </div>
  );
}
