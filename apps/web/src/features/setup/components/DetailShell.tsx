import type { ReactNode } from "react";
import { BackLink } from "@/shared/ui";

/** The one layout every opened master / setting uses: back link to the hub, title + description, then content. */
export function DetailShell({ title, description, actions, children }: { title: string; description: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col gap-5 px-8 py-7">
      <BackLink to="/setup">Masters &amp; Settings</BackLink>
      <header className="flex w-full flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[24px]/[normal] font-semibold text-text">{title}</h1>
          <p className="text-[14px]/[normal] text-muted">{description}</p>
        </div>
        {actions && <div className="flex items-center gap-2.5">{actions}</div>}
      </header>
      {children}
    </div>
  );
}
