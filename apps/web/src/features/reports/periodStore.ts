import { useNavigate, useSearch } from "@tanstack/react-router";
import { create } from "zustand";
import { fyOf, isIsoDate } from "@/shared/lib/dates";
import { useSession } from "@/shared/session/store";
import { PERIOD_PRESETS, resolvePeriod, type PeriodPreset, type PeriodRange } from "./period";

interface PeriodState {
  preset: PeriodPreset;
  /** Custom range; `null` until the user first edits it (defaults to FY start → working date). */
  customFrom: string | null;
  customTo: string | null;
  setPreset: (preset: PeriodPreset) => void;
  setCustom: (range: { from?: string; to?: string }) => void;
}

/** The period chosen last (hub or a report): the default of a report opened without `?p=` in its address. */
export const useReportPeriodStore = create<PeriodState>()((set) => ({
  preset: "fy",
  customFrom: null,
  customTo: null,
  setPreset: (preset) => set({ preset }),
  setCustom: ({ from, to }) => set((s) => ({ customFrom: from ?? s.customFrom, customTo: to ?? s.customTo })),
}));

interface PeriodSearch {
  p?: unknown;
  from?: unknown;
  to?: unknown;
}

const asPreset = (v: unknown): PeriodPreset | null => PERIOD_PRESETS.find((p) => p.id === v)?.id ?? null;
const asDate = (v: unknown): string | null => (typeof v === "string" && isIsoDate(v) ? v : null);

/**
 * The period of the open report. The address carries it (`?p=month`, or `?p=custom&from=…&to=…`), so a reload or a
 * shared link shows the same figures; without it the last chosen period applies.
 */
export function useReportPeriod(): PeriodRange {
  const workingDate = useSession((s) => s.workingDate);
  const store = useReportPeriodStore();
  const search = useSearch({ strict: false }) as PeriodSearch;
  const preset = asPreset(search.p) ?? store.preset;
  const urlFrom = asDate(search.from);
  const urlTo = asDate(search.to);
  const fromUrl = asPreset(search.p) === "custom" && urlFrom && urlTo;
  const from = (fromUrl ? urlFrom : store.customFrom) ?? fyOf(workingDate).from;
  const to = (fromUrl ? urlTo : store.customTo) ?? workingDate;
  return resolvePeriod(preset, workingDate, from, to);
}

/** Changes the period: into the store (the default for the next report) and into the address of the open page. */
export function useSetReportPeriod(): (preset: PeriodPreset, custom?: { from: string; to: string }) => void {
  const navigate = useNavigate();
  const store = useReportPeriodStore();
  return (preset, custom) => {
    store.setPreset(preset);
    if (custom) store.setCustom(custom);
    void navigate({ search: ((prev: Record<string, unknown>) => ({ ...prev, p: preset, from: custom?.from, to: custom?.to })) as never, replace: true });
  };
}

/** "As on" date for position reports: the period end, but never later than the working date. */
export function useAsOnDate(): string {
  const workingDate = useSession((s) => s.workingDate);
  const { to } = useReportPeriod();
  return to < workingDate ? to : workingDate;
}
