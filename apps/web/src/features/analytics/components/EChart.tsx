import { BarChart } from "echarts/charts";
import type { BarSeriesOption } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import type { GridComponentOption, TooltipComponentOption } from "echarts/components";
import * as echarts from "echarts/core";
import type { ComposeOption } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { cn } from "@/shared/ui";

// Modular import: only the bar chart, the grid and the tooltip end up in the bundle.
echarts.use([BarChart, GridComponent, TooltipComponent, SVGRenderer]);

export type ChartOption = ComposeOption<BarSeriesOption | GridComponentOption | TooltipComponentOption>;

/** Design token colour, read from the CSS variables so charts follow the theme. */
export const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
export const CHART_FONT = '"Inter Variable", Inter, system-ui, sans-serif';

/**
 * Thin echarts wrapper. The chart follows the size of its container, and is exposed to
 * assistive tech as one image with `label`; pass the data as a visually hidden table in `children`.
 */
export function EChart({ option, label, className, children }: { option: ChartOption; label: string; className?: string; children?: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const instance = echarts.init(el, undefined, { renderer: "svg" });
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(el);
    return () => {
      observer.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(option, true);
  }, [option]);

  return (
    <div className={cn("relative", className)}>
      <div ref={host} role="img" aria-label={label} className="absolute inset-0" />
      {children && <div className="sr-only">{children}</div>}
    </div>
  );
}
