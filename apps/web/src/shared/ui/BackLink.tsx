import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";
import { linkClass } from "./focus";

/** "← Reports": the link above a detail page's title that goes back to its hub. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn("flex w-fit items-center gap-1.5 text-[13px]/[normal] font-medium", linkClass)}>
      <ArrowLeft size={14} aria-hidden />
      {children}
    </Link>
  );
}
