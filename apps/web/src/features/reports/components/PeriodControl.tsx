import { inputClass } from "@/shared/forms";
import { isIsoDate } from "@/shared/lib/dates";
import { chipClass, cn } from "@/shared/ui";
import { PERIOD_PRESETS } from "../period";
import { useReportPeriod, useSetReportPeriod } from "../periodStore";

const dateInput = cn(inputClass(), "px-2.5 py-[6px] text-[13px]/[normal]");

/** Today / This month / This FY / Custom single-select, with from/to inputs for Custom. */
export function PeriodControl() {
  const period = useReportPeriod();
  const setPeriod = useSetReportPeriod();
  const { from, to } = period;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {period.preset === "custom" && (
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[12px]/[normal] text-muted">
            From
            <input type="date" className={dateInput} value={from} max={to} onChange={(e) => isIsoDate(e.target.value) && setPeriod("custom", { from: e.target.value, to })} />
          </label>
          <label className="flex items-center gap-1.5 text-[12px]/[normal] text-muted">
            To
            <input type="date" className={dateInput} value={to} min={from} onChange={(e) => isIsoDate(e.target.value) && setPeriod("custom", { from, to: e.target.value })} />
          </label>
        </div>
      )}
      <div role="radiogroup" aria-label="Report period" className="flex gap-2">
        {PERIOD_PRESETS.map((p) => {
          const selected = p.id === period.preset;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={selected}
              title={selected ? period.label : undefined}
              onClick={() => setPeriod(p.id, p.id === "custom" ? { from, to } : undefined)}
              className={cn(chipClass(selected, "md"), "cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/40", !selected && "hover:bg-bg")}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
