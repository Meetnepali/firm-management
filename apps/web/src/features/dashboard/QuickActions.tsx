import { Link } from "@tanstack/react-router";
import { Card, cn, Kbd } from "@/shared/ui";
import { QUICK_ACTIONS } from "./actions";

export function QuickActions({ className }: { className?: string }) {
  return (
    <Card className={cn("flex flex-col py-2", className)}>
      <h2 className="px-5 py-2.5 text-[15px]/[normal] font-semibold text-text">Quick actions</h2>
      <ul>
        {QUICK_ACTIONS.map((action) => (
          <li key={action.to}>
            <Link
              to={action.to}
              aria-keyshortcuts={action.shortcut.replace(/\s/g, "")}
              className="flex items-center justify-between px-5 py-[6.5px] text-[13px]/[normal] text-text hover:bg-bg focus-visible:bg-primary-soft focus-visible:outline-none"
            >
              {action.label}
              <Kbd>{action.shortcut}</Kbd>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
