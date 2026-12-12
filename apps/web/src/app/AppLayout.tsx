import { Navigate, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useFirm } from "@/shared/api";
import { titleFor } from "@/shared/nav/nav";
import { useDocumentTitle } from "@/shared/nav/useDocumentTitle";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { useSession } from "@/shared/session/store";
import { Sidebar } from "./Sidebar";

/** Mark the page's search box with this attribute so F12 focuses it. */
export const GLOBAL_SEARCH_ATTR = "data-global-search";

/**
 * The signed-in shell. `children` replaces the routed page (the not-found page uses that).
 * Nothing renders for a session that points nowhere: no user goes to /login, a firm that no longer exists to /firms.
 */
export function AppLayout({ children }: { children?: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <FirmGate>
        <Shell>{children ?? <Outlet />}</Shell>
      </FirmGate>
    </Suspense>
  );
}

function FirmGate({ children }: { children: ReactNode }) {
  const user = useSession((s) => s.user);
  const firmId = useSession((s) => s.firmId);
  const firm = useFirm();
  const missing = !!user && !!firmId && !firm;
  useEffect(() => {
    if (missing) useSession.getState().clearFirm();
  }, [missing]);
  if (!user) return <Navigate to="/login" replace />;
  if (!firmId || !firm) return <Navigate to="/firms" replace />;
  return children;
}

function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const path = useLocation({ select: (l) => l.pathname });
  const firm = useFirm();
  const go = (to: string) => () => void navigate({ to });

  useDocumentTitle(titleFor(path), firm?.name);

  // Global shortcuts from the flow map. Pages may claim a key first (see useHotkeys).
  useHotkeys({
    F3: go("/cash/quick"),
    "Shift+F3": go("/cash/new"),
    F4: go("/bank/quick"),
    "Shift+F4": go("/bank/new"),
    F6: go("/sales"),
    F7: go("/purchase"),
    "Shift+L": go("/reports/ledger-account"),
    "Shift+P": go("/reports/profit-and-loss"),
    "Shift+B": go("/reports/balance-sheet"),
    "Shift+O": go("/reports/outstanding"),
    F12: () => {
      const search = document.querySelector<HTMLInputElement>(`[${GLOBAL_SEARCH_ATTR}]`);
      if (search) search.focus();
      else void navigate({ to: "/dashboard" });
    },
  });

  return (
    <div className="flex h-full min-w-[1024px]">
      <Sidebar />
      <main className="h-full min-w-0 flex-1 overflow-auto">
        <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      </main>
    </div>
  );
}

/** Whole-shell placeholder while the firm list loads (first load only: it is cached afterwards). */
function ShellSkeleton() {
  return (
    <div className="flex h-full min-w-[1024px]" aria-busy="true">
      <aside className="h-full w-60 shrink-0 border-r border-border bg-surface" />
      <main className="h-full min-w-0 flex-1" />
    </div>
  );
}

/**
 * Quiet placeholder for the main area while a page loads. It stays invisible for the first 150 ms, so an
 * API that answers quickly never flashes it, and a slow one shows calm blocks instead of an empty page.
 */
function PageSkeleton() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <div role="status" aria-label="Loading" className="flex min-h-full animate-pulse flex-col gap-6 px-8 py-7">
      <div className="flex flex-col gap-2">
        <div className="h-7 w-48 rounded-md bg-border/60" />
        <div className="h-4 w-80 rounded-md bg-border/40" />
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[78px] rounded-[10px] bg-surface outline outline-1 -outline-offset-1 outline-border" />
        ))}
      </div>
      <div className="min-h-[260px] flex-1 rounded-[10px] bg-surface outline outline-1 -outline-offset-1 outline-border" />
    </div>
  );
}
