import type { DocType } from "@fm/domain";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "@/shared/ui";
import { quietLink } from "./table";

/** Where a document opens. Journal entries have no screen. */
export function docPath(docType: DocType, docId: string): { to: string; search?: { id: string } } | null {
  switch (docType) {
    case "cash":
      return { to: "/cash/new", search: { id: docId } };
    case "bank":
      return { to: "/bank/new", search: { id: docId } };
    case "sales":
      return { to: `/sales/${docId}` };
    case "purchase":
      return { to: `/purchase/${docId}` };
    case "journal":
      return null;
  }
}

/** The voucher number (or any text) as a link to the document; plain text for a journal entry. */
export function DocLink({ docType, docId, children, className }: { docType: DocType; docId: string; children: ReactNode; className?: string }) {
  const target = docPath(docType, docId);
  if (!target) return <span className={className}>{children}</span>;
  return (
    <Link to={target.to} search={target.search as never} className={cn(quietLink, className)} data-doc-link>
      {children}
    </Link>
  );
}

/** A name that opens that account's ledger. */
export function AccountLink({ accountId, children, className }: { accountId: string; children: ReactNode; className?: string }) {
  return (
    <Link to="/reports/ledger-account" search={{ account: accountId } as never} className={cn(quietLink, className)} data-account-link>
      {children}
    </Link>
  );
}
