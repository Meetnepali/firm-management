import { cn } from "./cn";

/** Key cap for a shortcut hint ("F2", "Shift + L"). */
export function Kbd({ children, className }: { children: string; className?: string }) {
  return <kbd className={cn("block shrink-0 rounded bg-bg px-[7px] py-0.5 font-sans text-[11px]/[normal] text-muted outline outline-1 -outline-offset-1 outline-border", className)}>{children}</kbd>;
}
