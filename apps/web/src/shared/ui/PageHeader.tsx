import type { ReactNode } from "react";

/** Title, one muted line under it, and the page's buttons on the right: the top of an entry or list page. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex w-full shrink-0 items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-[24px]/[normal] font-semibold text-text">{title}</h1>
        {subtitle && <p className="truncate text-[14px]/[normal] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2.5">{actions}</div>}
    </header>
  );
}
