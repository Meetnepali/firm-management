import type { ReactNode } from "react";
import { Card, cn } from "@/shared/ui";

/** KPI tile: label, big value, one-line hint. */
export function KpiTile({ label, value, hint, hintClass = "text-muted", valueClass = "text-text", className }: { label: string; value: ReactNode; hint: ReactNode; hintClass?: string; valueClass?: string; className?: string }) {
  return (
    <Card className={cn("flex min-w-[180px] flex-1 flex-col gap-1 px-4 py-3.5", className)}>
      <div className="text-[12px]/[normal] font-medium text-muted">{label}</div>
      <div className={cn("text-[20px]/[normal] font-semibold", valueClass)}>{value}</div>
      <div className={cn("text-[12px]/[normal]", hintClass)}>{hint}</div>
    </Card>
  );
}

/** Title bar of a panel: bold title on the left, muted note on the right. */
export function PanelTitle({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
      <h2 className="text-[14px]/[normal] font-semibold text-text">{title}</h2>
      {sub && <div className="truncate text-[12px]/[normal] text-muted">{sub}</div>}
    </div>
  );
}
