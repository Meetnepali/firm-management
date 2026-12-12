import { useSavedViews, useStockFacts } from "@/shared/api";
import { Checkbox, DateField, Field, Select } from "@/shared/forms";
import { Card, cn, focusRing, pillClass } from "@/shared/ui";
import { DATA_TYPES, ENTRY_TYPES, GROUP_BYS, REPORT_TYPES, stockUnitOptions } from "../report";
import type { DataType, EntryFilter, GroupBy, Percent, ReportType, StockUnit } from "../report";
import { isViewDefinition, useAnalytics } from "../store";
import type { ViewDefinition } from "../store";

const CHECK_LABEL = "flex cursor-pointer items-center gap-1.5 text-[12px]/[normal] text-text";

/** Order of the Data type dropdown: fine to coarse. */
const DATA_TYPE_SELECT: DataType[] = ["daily", "monthly", "quarterly", "half-yearly", "ytd"];

/** The report controls of screen 10. Every control writes to the analytics store; the table is rebuilt from it. */
export function ReportFilters() {
  const { controls, activeViewId, setControls, setDataType, applyView, clearView } = useAnalytics();
  const savedViews = useSavedViews<ViewDefinition>();
  const facts = useStockFacts();
  const chosen = savedViews.some((v) => v.id === activeViewId) ? (activeViewId ?? "") : "";
  const choose = (id: string) => {
    const view = savedViews.find((v) => v.id === id);
    if (view && isViewDefinition(view.definition)) applyView(view.id, view.definition);
    else clearView();
  };
  const togglePercent = (mode: Percent) => (checked: boolean) => setControls({ percent: checked ? mode : "none" });

  return (
    <Card className="flex shrink-0 flex-col gap-3.5 p-[18px]">
      <div className="flex flex-wrap items-start gap-3">
        <Field label="Saved report" className="min-w-[220px] flex-1">
          <Select size="sm" value={chosen} placeholder="Choose a saved view" options={savedViews.map((v) => ({ value: v.id, label: v.name }))} onChange={(e) => choose(e.target.value)} />
        </Field>
        <Field label="Data type" className="w-[150px]">
          <Select size="sm" value={controls.dataType} options={DATA_TYPE_SELECT.flatMap((value) => DATA_TYPES.filter((o) => o.value === value))} onChange={(e) => setDataType(e.target.value as DataType)} />
        </Field>
        <Field label="From date" className="w-[140px]">
          <DateField size="sm" className="tabular" errorText="Use dd/mm/yyyy" value={controls.fromDate} onChange={(fromDate) => setControls({ fromDate })} />
        </Field>
        <Field label="To date" className="w-[140px]">
          <DateField size="sm" className="tabular" errorText="Use dd/mm/yyyy" value={controls.toDate} onChange={(toDate) => setControls({ toDate })} />
        </Field>
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <Field label="Entry type" className="min-w-[160px] flex-1">
          <Select size="sm" value={controls.entryType} options={ENTRY_TYPES} onChange={(e) => setControls({ entryType: e.target.value as EntryFilter })} />
        </Field>
        <Field label="Report type" className="min-w-[160px] flex-1">
          <Select size="sm" value={controls.reportType} options={REPORT_TYPES} onChange={(e) => setControls({ reportType: e.target.value as ReportType })} />
        </Field>
        <Field label="Group by" className="min-w-[160px] flex-1">
          <Select size="sm" value={controls.groupBy} options={GROUP_BYS} onChange={(e) => setControls({ groupBy: e.target.value as GroupBy })} />
        </Field>
        <Field label="Stock unit" className="w-[100px]">
          <Select size="sm" value={controls.stockUnit} options={stockUnitOptions(facts.altUnit.label)} onChange={(e) => setControls({ stockUnit: e.target.value as StockUnit })} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span id="data-type-options" className="text-[12px]/[normal] text-muted">
          Data type options:
        </span>
        <div role="group" aria-labelledby="data-type-options" className="flex flex-wrap items-center gap-4">
          {DATA_TYPES.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={controls.dataType === o.value}
              onClick={() => setDataType(o.value)}
              className={cn(pillClass(controls.dataType === o.value), focusRing)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <label className={CHECK_LABEL}>
          <Checkbox size="sm" checked={controls.percent === "row"} onChange={(e) => togglePercent("row")(e.target.checked)} />
          Percentage row-wise
        </label>
        <label className={CHECK_LABEL}>
          <Checkbox size="sm" checked={controls.percent === "column"} onChange={(e) => togglePercent("column")(e.target.checked)} />
          Percentage column-wise
        </label>
      </div>
    </Card>
  );
}
