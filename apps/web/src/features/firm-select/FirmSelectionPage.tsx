import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Suspense, useState } from "react";
import { useFirms } from "@/shared/api";
import { useDocumentTitle } from "@/shared/nav/useDocumentTitle";
import { useSession } from "@/shared/session/store";
import { cn, linkClass } from "@/shared/ui";
import { AddFirmDialog } from "./AddFirmDialog";
import { FirmCard } from "./FirmCard";

export function FirmSelectionPage() {
  useDocumentTitle("Select a firm");
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-8 bg-bg px-6 py-10">
      <header className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-[28px]/[normal] font-semibold text-text">Select a firm</h1>
        <p className="text-[15px]/[normal] text-muted">Every firm has the same modules — each keeps its own books.</p>
      </header>
      {/* This page sits outside the app layout, so it brings its own boundary for the firm list. */}
      <Suspense fallback={<FirmsLoading />}>
        <FirmList />
      </Suspense>
    </main>
  );
}

function FirmList() {
  const navigate = useNavigate();
  const firms = useFirms();
  const currentFirmId = useSession((s) => s.firmId);
  const selectFirm = useSession((s) => s.selectFirm);
  // The highlighted card: the firm in use (when arriving from the sidebar switcher), else the first one.
  const [activeId, setActiveId] = useState<string | undefined>(() => firms.find((f) => f.id === currentFirmId)?.id ?? firms[0]?.id);
  const [adding, setAdding] = useState(false);

  const open = (firmId: string) => {
    selectFirm(firmId);
    void navigate({ to: "/dashboard" });
  };

  return (
    <>
      {firms.length === 0 ? (
        <p className="text-[14px]/[normal] text-muted">There are no firms yet. Add the first one to start.</p>
      ) : (
        <ul className="flex max-w-[1300px] flex-wrap justify-center gap-5" aria-label="Firms">
          {firms.map((firm) => (
            <li key={firm.id}>
              <FirmCard firm={firm} active={firm.id === activeId} autoFocus={firm.id === activeId} onActivate={() => setActiveId(firm.id)} onOpen={() => open(firm.id)} />
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => setAdding(true)}
        className={cn("flex cursor-pointer items-center gap-1.5 text-[14px]/[normal] font-medium focus-visible:ring-offset-4 focus-visible:ring-offset-bg", linkClass)}
      >
        <Plus className="size-4" aria-hidden />
        Add new firm
      </button>

      {adding && <AddFirmDialog onClose={() => setAdding(false)} onAdded={(firm) => setActiveId(firm.id)} />}
    </>
  );
}

/** Card-shaped placeholders while the firm list loads. */
function FirmsLoading() {
  return (
    <>
      <ul role="status" aria-label="Loading firms" className="animate-pulse flex max-w-[1300px] flex-wrap justify-center gap-5">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="h-[217px] w-[300px] rounded-xl bg-surface outline outline-1 -outline-offset-1 outline-border" />
        ))}
      </ul>
      <div className="h-[17px]" aria-hidden />
    </>
  );
}
