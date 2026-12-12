import { useMemo } from "react";
import { dec } from "@fm/money";
import { cellText, inUnit } from "../report";
import type { ReportControls, StockReport } from "../report";
import { CHART_FONT, EChart, token } from "./EChart";
import type { ChartOption } from "./EChart";

const SERIES_COLOURS = ["#C7D7FE", "primary", "#6B8AF0", "#98A2B3"];

/** Chart tab of screen 10: the current report's latest period as bars, one series per quantity column. */
export function StockChart({ report, controls }: { report: StockReport; controls: ReportControls }) {
  const block = report.blocks.at(-1);
  const unit = controls.percent !== "none" ? "%" : controls.stockUnit === "2" ? report.altUnit.label : "Kg";

  const option = useMemo<ChartOption | null>(() => {
    if (!block || block.rows.length === 0) return null;
    const muted = token("muted");
    const value = (v: string, total: string, rowTotal: string): number => {
      if (controls.percent === "column") return dec(total).isZero() ? 0 : dec(v).times(100).dividedBy(total).toDecimalPlaces(2).toNumber();
      if (controls.percent === "row") return dec(rowTotal).isZero() ? 0 : dec(v).times(100).dividedBy(rowTotal).toDecimalPlaces(2).toNumber();
      return Number(inUnit(v, controls.stockUnit, report.altUnit.perBase));
    };
    return {
      textStyle: { fontFamily: CHART_FONT },
      animationDuration: 200,
      grid: { left: 16, right: 16, top: 16, bottom: 8, containLabel: true },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (v) => `${Number(v).toLocaleString("en-IN")} ${unit}` },
      xAxis: { type: "category", data: block.rows.map((r) => r.name), axisTick: { show: false }, axisLine: { lineStyle: { color: token("border") } }, axisLabel: { color: muted, fontSize: 11, interval: 0, width: 110, overflow: "break" } },
      yAxis: { type: "value", axisLabel: { color: muted, fontSize: 11, formatter: (v: number) => v.toLocaleString("en-IN") }, splitLine: { lineStyle: { color: token("border") } } },
      series: report.columns.map((c, i) => {
        const colour = SERIES_COLOURS[i % SERIES_COLOURS.length] ?? "primary";
        return {
          type: "bar" as const,
          name: c.label,
          barMaxWidth: 22,
          itemStyle: { color: colour === "primary" ? token("primary") : colour, borderRadius: [3, 3, 0, 0] },
          data: block.rows.map((r) => value(r.values[c.key], block.totals[c.key], report.columns.reduce((sum, col) => sum.plus(r.values[col.key]), dec(0)).toFixed(2))),
        };
      }),
    };
  }, [block, report.columns, report.altUnit.perBase, controls.percent, controls.stockUnit, unit]);

  if (!block || !option) return <p className="px-4 py-6 text-[13px]/[normal] text-muted">Nothing to chart for these options.</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]/[normal] text-muted">
        <span className="font-medium text-text">
          {block.label} · {unit}
        </span>
        {report.columns.map((c, i) => {
          const colour = SERIES_COLOURS[i % SERIES_COLOURS.length] ?? "primary";
          return (
            <span key={c.key} className="flex items-center gap-1.5">
              <span className="size-2 rounded-[2px]" style={{ background: colour === "primary" ? "var(--color-primary)" : colour }} />
              {c.label}
            </span>
          );
        })}
      </div>
      <EChart option={option} label={`Bar chart: ${report.subtitle}, ${block.label}`} className="min-h-[260px] flex-1">
        <table>
          <caption>
            {report.subtitle}, {block.label}
          </caption>
          <thead>
            <tr>
              <th scope="col">{report.nameHeading}</th>
              {report.columns.map((c) => (
                <th key={c.key} scope="col">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.name}</th>
                {report.columns.map((c) => (
                  <td key={c.key}>{cellText(r.values, c.key, report, block.totals, controls)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </EChart>
    </div>
  );
}
