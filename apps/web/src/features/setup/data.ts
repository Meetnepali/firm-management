import {
  BadgeCheck, Building2, Calendar, ChartCandlestick, FileChartColumn, FileText, FolderCog, Globe, Landmark, ListChecks, MessageSquare,
  Package, Palette, ShieldCheck, SlidersHorizontal, Smartphone, Sparkles, Users, type LucideIcon,
} from "lucide-react";
import { slugify } from "@/shared/nav/nav";

export type SetupSection = "masters" | "settings";

export interface SetupItem {
  section: SetupSection;
  slug: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Where the hub card goes: /masters/<slug> or /settings/<slug>, except Change Company which opens firm selection. */
  to: string;
}

const item = (section: SetupSection, title: string, description: string, icon: LucideIcon, to?: string): SetupItem => {
  const slug = slugify(title);
  return { section, slug, title, description, icon, to: to ?? `/${section}/${slug}` };
};

/** Where the roadmap (chapter 19) plans each setting that is not part of this build. Settings it does not name say so. */
export const ROADMAP: Record<string, string> = {
  security: "Planned for Phase 1 · MVP (months 2–4): users, roles and restrictions.",
  "voucher-format-selection": "Planned for Phase 1 · MVP (months 2–4), with the first two print templates.",
  "mobile-app-setup": "Planned for Phase 1 · MVP (months 2–4), with mobile app v1.",
  "online-banking": "Planned for Phase 1 · MVP (months 2–4) as bank statement import, and Phase 2 · v1 (months 5–9) as bank reconciliation.",
  "user-defined-reports": "Planned for Phase 2 · v1 (months 5–9).",
  "nx-web-reports": "Planned for Phase 2 · v1 (months 5–9), as web reports sharing.",
  "nx-messenger": "Planned for Phase 3 · Scale & Intelligence (month 10 onwards).",
  "ai-integration-setup": "Planned for Phase 3 · Scale & Intelligence (month 10 onwards), with the AI service.",
  excise: "Not scheduled: whether to import legacy excise data at all is an open question in chapter 19.",
};

export const SETUP_ITEMS: SetupItem[] = [
  item("masters", "Account Master", "Parties, ledgers, GSTIN, PAN, opening balance", Users),
  item("masters", "Product", "Items, HSN, units, rates, stock", Package),
  item("masters", "Other Master", "Groups, cities, units and other lists", FolderCog),

  item("settings", "Excise", "Legacy excise configuration", Landmark),
  item("settings", "Change Company", "Switch to another company", Building2, "/firms"),
  item("settings", "User Defined Reports", "Build and save custom reports", FileChartColumn),
  item("settings", "Voucher Format Selection", "Print formats for each voucher", FileText),
  item("settings", "Change Current Date", "Working date for entries", Calendar),
  item("settings", "Security", "Users, passwords and rights", ShieldCheck),
  item("settings", "Environment Setting", "General behaviour and defaults", SlidersHorizontal),
  item("settings", "Nx Messenger", "Internal messaging", MessageSquare),
  item("settings", "Mobile App Setup", "Mobile app access and data sync", Smartphone),
  item("settings", "Registration", "Licence and subscription", BadgeCheck),
  item("settings", "Appearance", "Theme, font and layout", Palette),
  item("settings", "Online Banking", "Bank connection and statements", Landmark),
  item("settings", "Nx Web Reports", "Reports shared on the web", Globe),
  item("settings", "Share Market", "Share market module", ChartCandlestick),
  item("settings", "Task Plus Integration", "Connect Task Plus", ListChecks),
  item("settings", "AI Integration Setup", "Configure AI assistant", Sparkles),
];

/** Older / alternative names for the same page. */
const SLUG_ALIASES: Record<string, string> = { "web-reports": "nx-web-reports" };

export const setupItem = (section: SetupSection, slug: string): SetupItem | undefined => {
  const resolved = SLUG_ALIASES[slug] ?? slug;
  return SETUP_ITEMS.find((i) => i.section === section && i.slug === resolved);
};

export const SECTION_LABEL: Record<SetupSection, string> = { masters: "MASTERS", settings: "SETTINGS" };
