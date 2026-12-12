import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { dec } from "@fm/money";
import { cn, focusRing } from "@/shared/ui";
import { cellText } from "../report";
import type { QtyKey, ReportControls, ReportRow, StockReport } from "../report";

type SortKey = "name" | QtyKey;
interface Sort {
  key: SortKey;
  dir: "asc" | "desc";
}

const compare = (a: ReportRow, b: ReportRow, sort: Sort): number => {
  const order = sort.key === "name" ? a.name.localeCompare(b.name) : dec(a.values[sort.key]).comparedTo(b.values[sort.key]);
  return sort.dir === "asc" ? order : -order;
};

const TH = "border-b border-border bg-bg py-2 text-[12px]/[normal] font-semibold text-muted";
const TD = "border-b border-border pt-2 pb-[7px] text-[13px]/[normal]";

/** The stock report grid. Headers sort the rows (within each period); click again to reverse, a third time to clear. */
export function StockReportTable({ report, controls }: { report: StockReport; controls: ReportControls }) {
  const [sort, setSort] = useState<Sort | null>(null);
  // A sort on a column that the report type no longer shows is ignored.
  const activeSort = sort && (sort.key === "name" || report.columns.some((c) => c.key === sort.key)) ? sort : null;
  const cycle = (key: SortKey) => setSort((s) => (s?.key !== key ? { key, dir: key === "name" ? "asc" : "desc" } : s.dir === (key === "name" ? "asc" : "desc") ? { key, dir: key === "name" ? "desc" : "asc" } : null));
  const single = report.blocks.length === 1 ? report.blocks[0] : undefined;
  const showTotals = single !== undefined && single.rows.length > 1 && (controls.groupBy !== "product" || controls.percent !== "none");

  const sortButton = (key: SortKey, label: string, alignRight: boolean) => (
    <button type="button" onClick={() => cycle(key)} title={`Sort by ${label.toLowerCase()}`} className={cn("inline-flex cursor-pointer items-center gap-1 rounded-sm font-semibold hover:text-text", focusRing, alignRight && "flex-row-reverse")}>
      {label}
      {activeSort?.key === key && (activeSort.dir === "asc" ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)}
    </button>
  );
  const ariaSort = (key: SortKey) => (activeSort?.key === key ? (activeSort.dir === "asc" ? "ascending" : "descending") : undefined);

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full min-w-[560px] border-separate border-spacing-0 tabular">
        <caption className="sr-only">{report.subtitle}</caption>
        <thead className="sticky top-0">
          <tr>
            <th scope="col" className={cn(TH, "w-[136px] pl-4 text-left")}>
              {report.periodHeading}
            </th>
            <th scope="col" aria-sort={ariaSort("name")} className={cn(TH, "text-left")}>
              {sortButton("name", report.nameHeading, false)}
            </th>
            {report.columns.map((c, i) => (
              <th key={c.key} scope="col" aria-sort={ariaSort(c.key)} className={cn(TH, "text-right", i === report.columns.length - 1 ? "w-[186px] pr-4" : "w-[170px]")}>
                {sortButton(c.key, c.label, true)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.blocks.map((block) =>
            (activeSort ? [...block.rows].sort((a, b) => compare(a, b, activeSort)) : block.rows).map((row, i) => (
              <tr key={row.id} className="hover:bg-bg/60">
                <td className={cn(TD, "pl-4 whitespace-nowrap text-muted")}>{i === 0 ? block.label : ""}</td>
                <th scope="row" className={cn(TD, "text-left font-normal text-text")}>
                  {row.name}
                </th>
                {report.columns.map((c, ci) => (
                  <td key={c.key} className={cn(TD, "text-right text-text", ci === report.columns.length - 1 && "pr-4")}>
                    {cellText(row.values, c.key, report, block.totals, controls)}
                  </td>
                ))}
              </tr>
            )),
          )}
        </tbody>
        {showTotals && single && (
          <tfoot>
            <tr className="bg-primary-soft">
              <td className="py-2 pl-4" />
              <th scope="row" className="py-2 text-left text-[13px]/[normal] font-semibold text-text">
                Total
              </th>
              {report.columns.map((c, ci) => (
                <td key={c.key} className={cn("py-2 text-right text-[13px]/[normal] font-semibold text-text", ci === report.columns.length - 1 && "pr-4")}>
                  {controls.percent === "row" ? "" : cellText(single.totals, c.key, report, single.totals, controls)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
      {report.blocks.every((b) => b.rows.length === 0) && <p className="px-4 py-6 text-[13px]/[normal] text-muted">No stock rows for these options.</p>}
    </div>
  );
}
