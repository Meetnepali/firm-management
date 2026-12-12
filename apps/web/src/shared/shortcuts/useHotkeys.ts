import { useEffect, useRef } from "react";

export type HotkeyMap = Record<string, (e: KeyboardEvent) => void>;

const isTyping = (el: EventTarget | null): boolean =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/** "Shift+F3", "F2", "Ctrl+Delete", "Shift+L", "Escape". Modifier order: Ctrl, Alt, Shift. */
export const comboOf = (e: KeyboardEvent): string => {
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return `${e.ctrlKey || e.metaKey ? "Ctrl+" : ""}${e.altKey ? "Alt+" : ""}${e.shiftKey ? "Shift+" : ""}${key}`;
};

/**
 * Register keyboard shortcuts while the component is mounted.
 * Function keys, Escape and Ctrl combos fire everywhere; plain/Shift+letter combos
 * are ignored while the user is typing in a field.
 */
export function useHotkeys(map: HotkeyMap, enabled = true): void {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // A page-level handler (registered before the layout's) already claimed this key.
      if (e.defaultPrevented) return;
      const combo = comboOf(e);
      const handler = ref.current[combo];
      if (!handler) return;
      const printable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (printable && isTyping(e.target)) return;
      e.preventDefault();
      handler(e);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
