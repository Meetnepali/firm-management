/** Report period presets. Dates are ISO `yyyy-mm-dd` strings throughout (compare lexicographically). */

import { formatDate, fyOf, monthOf } from "@/shared/lib/dates";

export type PeriodPreset = "today" | "month" | "fy" | "custom";

export interface PeriodRange {
  preset: PeriodPreset;
  from: string;
  to: string;
  /** e.g. "FY 2026–27 (01/04/2026 – 31/03/2027)" */
  label: string;
}

export const PERIOD_PRESETS: Array<{ id: PeriodPreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "month", label: "This month" },
  { id: "fy", label: "This FY" },
  { id: "custom", label: "Custom" },
];

const span = (from: string, to: string): string => `${formatDate(from)} – ${formatDate(to)}`;

export function resolvePeriod(preset: PeriodPreset, workingDate: string, customFrom: string, customTo: string): PeriodRange {
  switch (preset) {
    case "today":
      return { preset, from: workingDate, to: workingDate, label: `Today (${formatDate(workingDate)})` };
    case "month": {
      const m = monthOf(workingDate);
      return { preset, from: m.from, to: m.to, label: `${m.label} (${span(m.from, m.to)})` };
    }
    case "fy": {
      const fy = fyOf(workingDate);
      return { preset, from: fy.from, to: fy.to, label: `${fy.label} (${span(fy.from, fy.to)})` };
    }
    case "custom": {
      // Keep the range well-formed even while the user is mid-edit.
      const [from, to] = customFrom <= customTo ? [customFrom, customTo] : [customTo, customFrom];
      return { preset, from, to, label: `Custom (${span(from, to)})` };
    }
  }
}
