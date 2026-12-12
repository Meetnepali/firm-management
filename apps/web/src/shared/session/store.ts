import type { SessionUser } from "@fm/domain";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type { SessionUser };

interface SessionState {
  user: SessionUser | null;
  firmId: string | null;
  /** "Change Current Date" working date, ISO yyyy-mm-dd. */
  workingDate: string;
  login: (user: SessionUser) => void;
  logout: () => void;
  selectFirm: (firmId: string) => void;
  clearFirm: () => void;
  setWorkingDate: (isoDate: string) => void;
}

const DEFAULT_WORKING_DATE = "2026-11-16";

const isUser = (value: unknown): value is SessionUser =>
  typeof value === "object" && value !== null && typeof (value as SessionUser).name === "string" && typeof (value as SessionUser).email === "string";

/** Keep only what has the right shape, so a stale or hand-edited "fm-session" can never crash the app. */
function restore(persisted: unknown): Pick<SessionState, "user" | "firmId" | "workingDate"> {
  const stored = (typeof persisted === "object" && persisted !== null ? persisted : {}) as Record<string, unknown>;
  const user = isUser(stored.user) ? stored.user : null;
  return {
    user,
    firmId: user && typeof stored.firmId === "string" && stored.firmId ? stored.firmId : null,
    workingDate: typeof stored.workingDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(stored.workingDate) ? stored.workingDate : DEFAULT_WORKING_DATE,
  };
}

/**
 * Client side of the session: who is signed in, which firm is open and the working date.
 * Persisted under localStorage key "fm-session". It holds ids only; the firm itself comes from the API (`useFirm`).
 */
export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      user: null,
      firmId: null,
      workingDate: DEFAULT_WORKING_DATE,
      login: (user) => set({ user }),
      logout: () => set({ user: null, firmId: null }),
      selectFirm: (firmId) => set({ firmId }),
      clearFirm: () => set({ firmId: null }),
      setWorkingDate: (workingDate) => set({ workingDate }),
    }),
    {
      name: "fm-session",
      partialize: ({ user, firmId, workingDate }) => ({ user, firmId, workingDate }),
      merge: (persisted, current) => ({ ...current, ...restore(persisted) }),
    },
  ),
);
export { useCurrentFirm } from "./useCurrentFirm";
