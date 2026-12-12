import type { Firm } from "@fm/domain";
import { formatINR } from "@fm/money";
import { ArrowRight } from "lucide-react";
import { cn } from "@/shared/ui";

interface FirmCardProps {
  firm: Firm;
  /** Highlighted card (2px primary border in the design). */
  active: boolean;
  autoFocus?: boolean;
  onActivate: () => void;
  onOpen: () => void;
}

export function FirmCard({ firm, active, autoFocus, onActivate, onOpen }: FirmCardProps) {
  return (
    <button
      type="button"
      autoFocus={autoFocus}
      onClick={onOpen}
      onFocus={onActivate}
      onMouseEnter={onActivate}
      aria-label={`Open ${firm.name}, ${firm.fyLabel}, net balance ${formatINR(firm.netBalance, 0)}`}
      className={cn(
        "flex w-[300px] cursor-pointer flex-col items-start gap-5 rounded-xl bg-surface p-6 text-left outline focus-visible:ring-4 focus-visible:ring-primary/20",
        active ? "outline-2 -outline-offset-2 outline-primary" : "outline-1 -outline-offset-1 outline-border",
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-[10px] text-[18px]/[normal] font-bold text-white" style={{ backgroundColor: firm.color ?? "#1D4ED8" }} aria-hidden>
        {firm.name.charAt(0).toUpperCase()}
      </span>
      <span className="flex max-w-full flex-col gap-1">
        <span className="truncate text-[18px]/[normal] font-semibold text-text">{firm.name}</span>
        <span className="text-[13px]/[normal] text-muted">{firm.fyLabel}</span>
      </span>
      <span className="h-px w-full bg-border" aria-hidden />
      <span className="flex w-full items-center justify-between">
        <span className="flex flex-col gap-0.5">
          <span className="text-[12px]/[normal] text-muted">Net balance</span>
          <span className="text-[15px]/[normal] font-semibold text-text">{formatINR(firm.netBalance, 0)}</span>
        </span>
        <ArrowRight className={cn("size-5", active ? "text-primary" : "text-muted")} aria-hidden />
      </span>
    </button>
  );
}
