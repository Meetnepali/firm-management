import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "./Card";

/** Card that says there is nothing to show here: icon, title, a line of explanation and an optional action. */
export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Card className="flex w-full flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
        <Icon size={20} aria-hidden />
      </span>
      <h2 className="text-[16px]/[normal] font-semibold text-text">{title}</h2>
      {children && <div className="max-w-[460px] text-[13px]/[19px] text-muted">{children}</div>}
      {action}
    </Card>
  );
}
