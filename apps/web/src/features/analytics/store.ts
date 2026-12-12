import type { ProductGroupId } from "@fm/domain";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useSession } from "@/shared/session/store";
import { defaultControls, fyStart } from "./report";
import type { DataType, ReportControls } from "./report";

export type MaterialFilter = "all" | ProductGroupId;

/** What a saved view stores (the opaque `definition` of the API's saved view). */
export interface ViewDefinition {
  controls: ReportControls;
  materialFilter: MaterialFilter;
}

export type ReportTab = "report" | "chart";

/** Client state only: the saved views themselves come from `useSavedViews()`. */
interface AnalyticsState {
  controls: ReportControls;
  materialFilter: MaterialFilter;
  /** Which of the two in-page tabs of screen 10 is showing (Material analysis is its own route). */
  tab: ReportTab;
  /** The saved view the controls currently match; cleared as soon as a control changes. */
  activeViewId: string | null;
  /** The view most recently saved or restored: its name is offered again when saving. */
  lastViewId: string | null;
  setControls: (patch: Partial<ReportControls>) => void;
  setDataType: (dataType: DataType) => void;
  setMaterialFilter: (filter: MaterialFilter) => void;
  setTab: (tab: ReportTab) => void;
  /** Make a saved view current (after saving it, or choosing it). */
  applyView: (id: string, definition?: ViewDefinition) => void;
  clearView: () => void;
  forgetView: (id: string) => void;
}

/** A stored definition is opaque JSON: accept it only when it has the shape of this screen's controls. */
export const isViewDefinition = (value: unknown): value is ViewDefinition => {
  const v = value as Partial<ViewDefinition> | null;
  const c = v?.controls as Partial<ReportControls> | undefined;
  return Boolean(v && typeof v.materialFilter === "string" && c && typeof c.dataType === "string" && typeof c.fromDate === "string" && typeof c.toDate === "string" && typeof c.reportType === "string" && typeof c.groupBy === "string");
};

/**
 * Controls, filter and tab survive a reload (localStorage "fm-analytics"): coming back to the screen you were looking at is
 * what an analyst expects, and the saved views already cover "named" setups. The first visit starts on the working date's day book.
 */
export const useAnalytics = create<AnalyticsState>()(
  persist(
    (set) => ({
      controls: defaultControls(useSession.getState().workingDate),
      materialFilter: "all",
      tab: "report",
      activeViewId: null,
      lastViewId: null,
      setControls: (patch) => set((s) => ({ controls: { ...s.controls, ...patch }, activeViewId: null })),
      setDataType: (dataType) =>
        set((s) => {
          const { fromDate, toDate } = s.controls;
          // A single day makes no sense for a periodic report, and a whole year is too much for a day book.
          const from = dataType === "daily" ? toDate : fromDate === toDate ? fyStart(toDate) : fromDate;
          return { controls: { ...s.controls, dataType, fromDate: from }, activeViewId: null };
        }),
      setMaterialFilter: (materialFilter) => set({ materialFilter, activeViewId: null }),
      setTab: (tab) => set({ tab }),
      applyView: (id, definition) =>
        set(definition ? { controls: { ...definition.controls }, materialFilter: definition.materialFilter, activeViewId: id, lastViewId: id } : { activeViewId: id, lastViewId: id }),
      clearView: () => set({ activeViewId: null }),
      forgetView: (id) => set((s) => ({ activeViewId: s.activeViewId === id ? null : s.activeViewId, lastViewId: s.lastViewId === id ? null : s.lastViewId })),
    }),
    {
      name: "fm-analytics",
      partialize: (s) => ({ controls: s.controls, materialFilter: s.materialFilter, tab: s.tab, activeViewId: s.activeViewId, lastViewId: s.lastViewId }),
    },
  ),
);
