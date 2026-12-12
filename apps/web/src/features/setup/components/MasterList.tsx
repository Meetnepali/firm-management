import type { ReactNode } from "react";
import { SearchField } from "@/shared/forms";
import { Card } from "@/shared/ui";

export const th = "px-2.5 py-2.5 text-[12px]/[normal] font-medium whitespace-nowrap text-muted";
export const td = "px-2.5 py-2.5 text-[13px]/[normal] whitespace-nowrap text-text";

/** Actions column: stays in view while a wide table scrolls sideways. */
export const stickyEnd = "sticky right-0 shadow-[-1px_0_0_var(--color-border)]";
/** First column of a wide table: stays in view while it scrolls sideways. */
export const stickyStart = "sticky left-0 shadow-[1px_0_0_var(--color-border)]";

/** A row action that reads as a link ("Modify"). */
export const rowAction = "cursor-pointer rounded text-[12px]/[normal] font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none";

/** The `—` a master list shows for an empty cell. */
export const dash = (v: string | undefined): ReactNode => v || <span className="text-muted">—</span>;

interface MasterListProps {
  searchLabel: string;
  placeholder: string;
  query: string;
  onQuery: (query: string) => void;
  /** "18 of 18 accounts" */
  count: string;
  /** `<thead>` and `<tbody>` of the table. */
  children: ReactNode;
}

/** The list card shared by Account Master and Product: search box and count on top, a scrolling table below. */
export function MasterList({ searchLabel, placeholder, query, onQuery, count, children }: MasterListProps) {
  return (
    <Card className="flex w-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <SearchField label={searchLabel} className="w-[320px]" data-global-search value={query} onChange={(e) => onQuery(e.target.value)} placeholder={placeholder} />
        <p className="text-[13px]/[normal] text-muted" role="status">
          {count}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">{children}</table>
      </div>
    </Card>
  );
}
