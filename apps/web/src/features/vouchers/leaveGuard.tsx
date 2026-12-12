import { useBlocker } from "@tanstack/react-router";
import { useRef, type ReactNode } from "react";
import { ConfirmDialog } from "@/shared/ui";

/**
 * Asks before unsaved work is lost, whichever way the user leaves: Escape / Close, a global F-key, the sidebar,
 * the browser's back button (in-app navigation blocker) and a reload or closing the tab (`beforeunload`).
 * Call `allowLeave()` right before navigating on purpose (after a save), so the user is not asked about work that was just saved.
 *
 * Chosen over keeping the rows in a persisted store: an accountant typing a bank statement wants to be told, not to find
 * half-entered rows (without numbers or a posting) waiting on the next visit; Save and Leave are both one key away.
 */
export function useLeaveGuard(when: boolean) {
  const active = useRef(when);
  active.current = when;
  const bypass = useRef(false);
  const blocker = useBlocker({ shouldBlockFn: () => active.current && !bypass.current, enableBeforeUnload: () => active.current && !bypass.current, withResolver: true });
  return {
    blocker,
    allowLeave: () => {
      bypass.current = true;
    },
  };
}

type Guard = ReturnType<typeof useLeaveGuard>;

/** The question shown while the blocker holds a navigation. */
export function LeaveDialog({ guard, title, children }: { guard: Guard; title: string; children: ReactNode }) {
  const { blocker } = guard;
  if (blocker.status !== "blocked") return null;
  return (
    <ConfirmDialog title={title} confirmLabel="Leave" cancelLabel="Keep editing" danger onClose={blocker.reset} onConfirm={blocker.proceed}>
      {children}
    </ConfirmDialog>
  );
}
