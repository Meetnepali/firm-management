import { ChartPie, Database, FileChartColumn, Landmark, LayoutDashboard, Settings, ShoppingCart, TrendingUp, Wallet, type LucideIcon } from "lucide-react";

export interface NavSubItem {
  label: string;
  to: string;
}

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Direct link; for an item with a submenu this is its hub page, opened when the group is expanded. */
  to?: string;
  children?: NavSubItem[];
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export const slugify = (label: string): string =>
  label
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const sub = (base: string, labels: string[]): NavSubItem[] => labels.map((label) => ({ label, to: `${base}/${slugify(label)}` }));

export const REPORTS = ["Daily Reports", "Ledger Account", "Profit & Loss", "Balance Sheet", "TDS Report", "Service Tax", "Order / Challan Reports", "GST Reports"];

export const ANALYTICS = [
  "Account Analytics", "Stock Analytics", "Sales Analytics", "Purchase Analytics", "Production Analytics", "Trading Analytics",
  "Profit & Loss Analytics", "Balance Sheet Analytics", "Order Analytics", "Ratio Analytics", "Cash Flow Statement",
];

export const MASTERS = ["Account Master", "Product", "Other Master"];

export const SETTINGS = [
  "Excise", "Change Company", "User Defined Reports", "Voucher Format Selection", "Change Current Date", "Security",
  "Environment Setting", "Nx Messenger", "Mobile App Setup", "Registration", "Appearance", "Online Banking",
  "Nx Web Reports", "Share Market", "Task Plus Integration", "AI Integration Setup",
];

export const NAV: NavSection[] = [
  { items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard, to: "/dashboard" }] },
  {
    title: "TRANSACTIONS",
    items: [
      { id: "cash", label: "Cash Entry", icon: Wallet, children: [{ label: "Quick cash entry", to: "/cash/quick" }, { label: "Regular cash entry", to: "/cash" }] },
      { id: "bank", label: "Bank Entry", icon: Landmark, children: [{ label: "Quick bank entry", to: "/bank/quick" }, { label: "Regular bank entry", to: "/bank" }] },
      { id: "purchase", label: "Purchase", icon: ShoppingCart, to: "/purchase" },
      { id: "sales", label: "Sales", icon: TrendingUp, to: "/sales" },
    ],
  },
  {
    title: "INSIGHTS",
    items: [
      { id: "reports", label: "Reports", icon: FileChartColumn, to: "/reports", children: sub("/reports", REPORTS) },
      { id: "analytics", label: "Analytics", icon: ChartPie, to: "/analytics", children: sub("/analytics", ANALYTICS) },
    ],
  },
  {
    title: "SETUP",
    items: [
      { id: "masters", label: "Masters", icon: Database, to: "/setup", children: sub("/masters", MASTERS) },
      { id: "settings", label: "Settings", icon: Settings, to: "/setup", children: sub("/settings", SETTINGS) },
    ],
  },
];

const under = (path: string, to: string): boolean => path === to || path.startsWith(`${to}/`);

/** The sub item whose `to` is the longest prefix of the current path. */
export const activeChild = (item: NavItem, path: string): NavSubItem | undefined =>
  item.children?.filter((c) => under(path, c.to)).sort((a, b) => b.to.length - a.to.length)[0];

/** Paths owned by each submenu, so the group stays open on its hub and detail pages. Masters and Settings share the /setup hub. */
const GROUP_ROOTS: Record<string, string[]> = {
  cash: ["/cash"],
  bank: ["/bank"],
  reports: ["/reports"],
  analytics: ["/analytics"],
  masters: ["/masters", "/setup"],
  settings: ["/settings", "/setup"],
};

export const ownsPath = (item: NavItem, path: string): boolean =>
  item.children ? (GROUP_ROOTS[item.id] ?? []).some((root) => under(path, root)) : !!item.to && under(path, item.to);

/** The nav item for the current page. On the shared /setup hub this is Settings (as designed) unless `preferId` also owns the page. */
export const activeItem = (path: string, preferId?: string | null): NavItem | undefined => {
  const owners = NAV.flatMap((s) => s.items).filter((item) => ownsPath(item, path));
  return owners.find((item) => item.id === preferId) ?? owners[owners.length - 1];
};

/** Title of the page at `path` for the browser tab: the sub item, else the nav item, else null. */
export const titleFor = (path: string): string | null => {
  const items = NAV.flatMap((s) => s.items);
  for (const item of items) {
    const child = activeChild(item, path);
    if (child) return child.label;
  }
  const owners = items.filter((item) => ownsPath(item, path));
  const item = owners[owners.length - 1];
  if (!item) return null;
  if (path === "/setup") return "Masters & Settings";
  return item.label;
};
