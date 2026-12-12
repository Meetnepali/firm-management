import { DetailShell } from "../components/DetailShell";
import { EmptyState } from "@/shared/ui";
import { ROADMAP, type SetupItem } from "../data";

/** A setting that exists in the product plan but not in this build: one honest page, no fake form. */
export function NotBuilt({ item }: { item: SetupItem }) {
  const Icon = item.icon;
  const plan = ROADMAP[item.slug];
  return (
    <DetailShell title={item.title} description={item.description}>
      <EmptyState icon={Icon} title={`${item.title} is not part of this build yet`}>
        <p>{WHAT[item.slug] ?? `${item.description}.`}</p>
        <p className="mt-2 font-medium text-text">{plan ?? "Not scheduled yet: it is not named in the roadmap."}</p>
      </EmptyState>
    </DetailShell>
  );
}

/** One sentence on what each page will do. */
const WHAT: Record<string, string> = {
  excise: "It will keep the legacy excise configuration for books that still carry excise duty.",
  "user-defined-reports": "It will let you design your own reports and save them next to the standard ones.",
  "voucher-format-selection": "It will let you choose the print format used for each voucher and invoice.",
  security: "It will manage users, passwords, roles and the rights each role has.",
  "nx-messenger": "It will let people in the firm send messages to each other inside the app.",
  "mobile-app-setup": "It will set up access for the mobile app and the data it syncs.",
  "online-banking": "It will connect your bank so statements can be brought in and matched with the books.",
  "nx-web-reports": "It will share chosen reports on the web with people outside the app.",
  "share-market": "It will keep share market holdings and trades with the rest of the books.",
  "task-plus-integration": "It will connect Task Plus so tasks and entries can follow each other.",
  "ai-integration-setup": "It will configure the AI assistant that drafts entries from bills and answers questions about the books.",
};

