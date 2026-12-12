import { SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { useLicence } from "@/shared/api";
import { SearchField } from "@/shared/forms";
import { formatDate } from "@/shared/lib/dates";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { Card, cn, linkClass } from "@/shared/ui";
import { SetupCard } from "./components/SetupCard";
import { SECTION_LABEL, SETUP_ITEMS, type SetupSection } from "./data";

const SECTIONS: Array<{ id: SetupSection; grid: string }> = [
  { id: "masters", grid: "grid-cols-[repeat(auto-fill,minmax(300px,1fr))]" },
  { id: "settings", grid: "grid-cols-[repeat(auto-fill,minmax(230px,1fr))]" },
];

/** 11 · Masters & Settings: every master and setting as a card, filtered by the search box. */
export function SetupHub() {
  const licence = useLicence();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  // The Registration card quotes the licence from the API.
  const items = useMemo(
    () => SETUP_ITEMS.map((i) => (i.slug === "registration" ? { ...i, description: `Licence ${licence.licenceNo} · valid till ${formatDate(licence.validTill)}` } : i)),
    [licence],
  );
  const matches = useMemo(() => items.filter((i) => !q || `${i.title} ${i.description}`.toLowerCase().includes(q)), [items, q]);

  useHotkeys({ Escape: () => setQuery("") }, query !== "");

  return (
    <div className="flex min-h-full flex-col gap-[22px] px-8 py-7">
      <header className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">Masters &amp; Settings</h1>
          <p className="text-[14px]/[normal] text-muted">Master data and software configuration — same for every firm</p>
        </div>
        <SearchField size="lg" label="Search masters and settings" className="w-[280px]" data-global-search value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search settings…" />
      </header>

      {SECTIONS.map(({ id, grid }) => {
        const items = matches.filter((i) => i.section === id);
        if (items.length === 0) return null;
        return (
          <section key={id} className="flex w-full flex-col gap-2.5" aria-labelledby={`setup-${id}`}>
            <h2 id={`setup-${id}`} className="text-[12px]/[normal] font-semibold tracking-[0.6px] text-muted">
              {SECTION_LABEL[id]}
            </h2>
            <div className={cn("grid items-start gap-3", grid)}>
              {items.map((item) => (
                <SetupCard key={item.slug} item={item} />
              ))}
            </div>
          </section>
        );
      })}

      {matches.length === 0 && (
        <Card className="flex w-full flex-col items-center gap-2 px-6 py-14 text-center" role="status">
          <SearchX size={20} className="text-muted" aria-hidden />
          <p className="text-[14px]/[normal] font-semibold text-text">No master or setting matches “{query.trim()}”</p>
          <button type="button" onClick={() => setQuery("")} className={cn("cursor-pointer text-[13px]/[normal] font-medium", linkClass)}>
            Clear search
          </button>
        </Card>
      )}
    </div>
  );
}
