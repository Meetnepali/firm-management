import { useMemo } from "react";
import { dec, sub } from "@fm/money";
import { Card, cn } from "@/shared/ui";
import type { StockFacts } from "@fm/domain";
import { fullName, monthLabel, monthShort, rupee } from "../calc";
import type { Product } from "../calc";
import { CHART_FONT, EChart, token } from "./EChart";
import type { ChartOption } from "./EChart";
import { PanelTitle } from "./ui";

/** Lighter blues of the design's chart: past months' cost bars, and the sale rate bars. */
const PAST_COST = "#6B8AF0";
const SALE = "#C7D7FE";

/** One-line reading of the chart: how the margin (or, for materials that are not sold, the cost) moved over the 12 months. */
function trend(product: Product): { text: string; tone: string } {
  const first = product.rateHistory[0];
  const last = product.rateHistory.at(-1);
  if (!first || !last) return { text: "", tone: "text-muted" };
  if (first.saleRate !== undefined && last.saleRate !== undefined) {
    const from = sub(first.saleRate, first.landedCost);
    const to = sub(last.saleRate, last.landedCost);
    const cmp = dec(to).comparedTo(from);
    if (cmp === 0) return { text: `Margin held at ${rupee(to)}`, tone: "text-muted" };
    return { text: `Margin ${cmp > 0 ? "widened" : "narrowed"} from ${rupee(from)} to ${rupee(to)}`, tone: cmp > 0 ? "text-credit" : "text-debit" };
  }
  const cmp = dec(last.landedCost).comparedTo(first.landedCost);
  if (cmp === 0) return { text: `Cost held at ${rupee(last.landedCost)}`, tone: "text-muted" };
  return { text: `Cost ${cmp > 0 ? "rose" : "fell"} from ${rupee(first.landedCost)} to ${rupee(last.landedCost)}`, tone: cmp > 0 ? "text-debit" : "text-credit" };
}

/** Landed cost vs sale rate per unit for the last 12 months (echarts bar chart). */
export function CostVsSalePanel({ facts, product }: { facts: StockFacts; product: Product }) {
  const history = product.rateHistory;
  const hasSale = history.some((m) => m.saleRate !== undefined);
  const note = trend(product);

  const option = useMemo<ChartOption>(() => {
    const primary = token("primary");
    const lastIndex = history.length - 1;
    const bar = { type: "bar" as const, barWidth: 10, barGap: "20%", emphasis: { disabled: true } };
    return {
      textStyle: { fontFamily: CHART_FONT },
      animationDuration: 250,
      grid: { left: 10, right: 10, top: 16, bottom: 22 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        textStyle: { fontSize: 12, color: token("text") },
        valueFormatter: (v) => `₹${Number(v).toFixed(2)}`,
      },
      xAxis: {
        type: "category",
        data: history.map((m) => monthShort(m.month)),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          interval: 0,
          margin: 6,
          fontSize: 11,
          color: token("muted"),
          // The current month is picked out, as in the design.
          formatter: (value: string, index: number) => (index === lastIndex ? `{current|${value}}` : value),
          rich: { current: { fontSize: 11, fontWeight: 600, color: token("text") } },
        },
      },
      yAxis: { type: "value", show: false, min: 0 },
      series: [
        { ...bar, name: "Landed cost", data: history.map((m, i) => ({ value: Number(m.landedCost), itemStyle: { color: i === lastIndex ? primary : PAST_COST, borderRadius: [3, 3, 0, 0] } })) },
        ...(hasSale ? [{ ...bar, name: "Sale rate", data: history.map((m) => Number(m.saleRate ?? 0)), itemStyle: { color: SALE, borderRadius: [3, 3, 0, 0] } }] : []),
      ],
    };
  }, [history, hasSale]);

  return (
    <Card className="flex w-full shrink-0 flex-col overflow-hidden @4xl:w-[440px]">
      <PanelTitle title={hasSale ? "Cost vs sale rate" : "Landed cost"} sub={`Last 12 months · ₹ per ${product.unit}`} />
      <EChart option={option} label={`Bar chart of ${hasSale ? "landed cost and sale rate" : "landed cost"} per ${product.unit} for ${fullName(facts, product)}, last 12 months. ${note.text}.`} className="min-h-[200px] flex-1">
        <table>
          <caption>
            {fullName(facts, product)}: {hasSale ? "landed cost and sale rate" : "landed cost"} per {product.unit} by month
          </caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Landed cost</th>
              {hasSale && <th scope="col">Sale rate</th>}
            </tr>
          </thead>
          <tbody>
            {history.map((m) => (
              <tr key={m.month}>
                <th scope="row">{monthLabel(m.month, facts.period.to)}</th>
                <td>{rupee(m.landedCost)}</td>
                {hasSale && <td>{m.saleRate ? rupee(m.saleRate) : "—"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </EChart>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1 px-4 pb-3 text-[11px]/[normal] text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-[2px] bg-primary" />
          Landed cost
        </span>
        {hasSale && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-[2px]" style={{ background: SALE }} />
            Sale rate
          </span>
        )}
        <span className="flex-1" />
        <span className={cn("font-medium", note.tone)} data-testid="chart-note">
          {note.text}
        </span>
      </div>
    </Card>
  );
}
