import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { SetupItem } from "../data";

export function SetupCard({ item }: { item: SetupItem }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className="flex items-center gap-3 rounded-[10px] bg-surface px-4 py-3.5 outline outline-1 -outline-offset-1 outline-border transition-shadow hover:shadow-[0_1px_6px_rgba(16,24,40,0.08)] focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="flex size-[34px] shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
        <Icon size={17} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[14px]/[normal] font-semibold whitespace-nowrap text-text">{item.title}</span>
        <span className="text-[12px]/[normal] text-muted">{item.description}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
    </Link>
  );
}
