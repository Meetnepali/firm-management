import { BookOpen, CalendarDays, ClipboardList, FileCheck, HandCoins, Landmark, ReceiptIndianRupee, Scale, TrendingUp, type LucideIcon } from "lucide-react";

export interface ReportView {
  /** Passed as the `view` search param, e.g. /reports/gst-reports?view=gstr-1 */
  id: string;
  label: string;
}

export interface ReportDefinition {
  slug: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Global shortcut that opens the report (handled in AppLayout). */
  shortcut?: string;
  /** Sub-reports listed in the card footer; each is a link. */
  views: ReportView[];
  /** Views reachable only through the tabs of the opened report, not listed on the hub card (e.g. Trial balance under Balance Sheet). */
  extraViews?: ReportView[];
  /** Footer text for cards that list no sub-reports. */
  footnote?: string;
  /** Whether the report has a card on the hub (design 09). */
  onHub: boolean;
}

const views = (...labels: string[]): ReportView[] => labels.map((label) => ({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), label }));

export const REPORT_CATALOG: ReportDefinition[] = [
  { slug: "daily-reports", title: "Daily Reports", description: "Day book, cash book and bank book for any date range", icon: CalendarDays, views: views("Day book", "Cash book", "Bank book"), onHub: true },
  { slug: "ledger-account", title: "Ledger Account", description: "Account-wise ledger with opening, entries and running balance", icon: BookOpen, shortcut: "Shift + L", views: [], footnote: "All accounts", onHub: true },
  { slug: "profit-and-loss", title: "Profit & Loss", description: "Income and expenses with net profit for the period", icon: TrendingUp, shortcut: "Shift + P", views: views("Detailed", "Summary"), onHub: true },
  { slug: "balance-sheet", title: "Balance Sheet", description: "Assets, liabilities and capital as on a date", icon: Scale, shortcut: "Shift + B", views: views("Detailed", "Summary"), extraViews: views("Trial balance"), onHub: true },
  { slug: "tds-report", title: "TDS Report", description: "TDS deducted by section, party and challan", icon: ReceiptIndianRupee, views: views("Section-wise", "Party-wise"), extraViews: views("Voucher-wise"), onHub: true },
  { slug: "service-tax", title: "Service Tax", description: "Service tax summary for older periods", icon: Landmark, views: [], footnote: "Pre-GST periods", onHub: true },
  { slug: "order-challan-reports", title: "Order / Challan Reports", description: "Pending and completed sales / purchase orders and challans", icon: ClipboardList, views: views("Orders", "Challans", "Pending"), onHub: true },
  { slug: "gst-reports", title: "GST Reports", description: "GSTR-1, GSTR-3B, HSN summary and tax register", icon: FileCheck, views: views("GSTR-1", "GSTR-3B", "HSN"), onHub: true },
  // Opened from the dashboard (Shift + O); it has no card on the hub in the design.
  { slug: "outstanding", title: "Outstanding", description: "Party-wise receivables with ageing", icon: HandCoins, shortcut: "Shift + O", views: [], onHub: false },
];

/** The tabs of an opened report: the hub's sub-reports plus the extra views. */
export const tabsOf = (report: ReportDefinition): ReportView[] => [...report.views, ...(report.extraViews ?? [])];

export const HUB_REPORTS = REPORT_CATALOG.filter((r) => r.onHub);

export const reportBySlug = (slug: string): ReportDefinition | undefined => REPORT_CATALOG.find((r) => r.slug === slug);
