import { NAV } from "@/shared/nav/nav";

export interface QuickAction {
  label: string;
  to: string;
  /** Shortcut as shown on screen; the key handlers themselves live in AppLayout. */
  shortcut: string;
}

export const QUICK_ACTIONS: QuickAction[] = [
  { label: "Quick cash entry", to: "/cash/quick", shortcut: "F3" },
  { label: "Regular cash entry", to: "/cash/new", shortcut: "Shift + F3" },
  { label: "Quick bank entry", to: "/bank/quick", shortcut: "F4" },
  { label: "Regular bank entry", to: "/bank/new", shortcut: "Shift + F4" },
  { label: "Sales entry", to: "/sales", shortcut: "F6" },
  { label: "Purchase entry", to: "/purchase", shortcut: "F7" },
  { label: "Ledger", to: "/reports/ledger-account", shortcut: "Shift + L" },
  { label: "Profit & Loss", to: "/reports/profit-and-loss", shortcut: "Shift + P" },
  { label: "Balance sheet", to: "/reports/balance-sheet", shortcut: "Shift + B" },
  { label: "Outstanding", to: "/reports/outstanding", shortcut: "Shift + O" },
];

export interface NewEntryOption {
  label: string;
  to: string;
  shortcut: string;
}

export const NEW_ENTRY_OPTIONS: NewEntryOption[] = [
  { label: "Cash entry", to: "/cash/new", shortcut: "Shift + F3" },
  { label: "Bank entry", to: "/bank/new", shortcut: "Shift + F4" },
  { label: "Sales entry", to: "/sales", shortcut: "F6" },
  { label: "Purchase entry", to: "/purchase", shortcut: "F7" },
];

export interface SearchItem {
  label: string;
  to: string;
  /** Sidebar group the destination belongs to, e.g. "Reports". */
  group?: string;
  shortcut?: string;
}

/** Everything "Search anything" can jump to: the quick actions, then every sidebar destination. */
export const SEARCH_ITEMS: SearchItem[] = (() => {
  const items: SearchItem[] = QUICK_ACTIONS.map((a) => ({ label: a.label, to: a.to, shortcut: a.shortcut }));
  const seen = new Set(items.map((i) => i.to));
  const push = (item: SearchItem) => {
    if (seen.has(item.to)) return;
    seen.add(item.to);
    items.push(item);
  };
  for (const section of NAV) {
    for (const item of section.items) {
      if (item.to) push({ label: item.label, to: item.to });
      for (const child of item.children ?? []) push({ label: child.label, to: child.to, group: item.label });
    }
  }
  return items;
})();

export function searchItems(query: string): SearchItem[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return SEARCH_ITEMS;
  return SEARCH_ITEMS.filter((item) => {
    const haystack = `${item.label} ${item.group ?? ""}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
}
