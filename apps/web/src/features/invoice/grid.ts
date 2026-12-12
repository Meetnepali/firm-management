import type { KeyboardEvent } from "react";

/**
 * Enter moves to the next `[data-cell]` control inside the grid (Shift+Enter: previous).
 * After the last cell, `onExit` decides where focus goes.
 */
export function gridEnterNav(e: KeyboardEvent<HTMLElement>, onExit: () => void): void {
  if (e.key !== "Enter" || e.ctrlKey || e.metaKey || e.altKey) return;
  const target = e.target as HTMLElement;
  if (!target.matches("[data-cell]")) return;
  e.preventDefault();
  const grid = e.currentTarget;
  const back = e.shiftKey;
  const move = () => {
    const cells = Array.from(grid.querySelectorAll<HTMLElement>("[data-cell]"));
    const next = cells[cells.indexOf(target) + (back ? -1 : 1)];
    if (next) next.focus();
    else if (!back) onExit();
  };
  // A product picker may have just filled its row: wait a tick so the new cells exist.
  if (target.getAttribute("role") === "combobox") setTimeout(move);
  else move();
}

/** Borderless control that sits directly in a grid cell. */
export const CELL =
  "block h-4 w-full min-w-0 rounded-[4px] bg-transparent p-0 text-[13px]/[normal] text-text outline-none placeholder:text-muted focus:bg-primary-soft focus:shadow-[0_0_0_3px_var(--color-primary-soft)]";
