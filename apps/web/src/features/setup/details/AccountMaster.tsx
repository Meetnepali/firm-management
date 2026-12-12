import { accountGroup, type Account } from "@fm/domain";
import { formatDrCr, isNegative } from "@fm/money";
import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useAccounts } from "@/shared/api";
import { Button, cn, Notice, useNotice } from "@/shared/ui";
import { AccountForm } from "../components/AccountForm";
import { DetailShell } from "../components/DetailShell";
import { dash, MasterList, rowAction, stickyEnd, td, th } from "../components/MasterList";
import type { SetupItem } from "../data";

const haystack = (a: Account): string => [a.name, a.gstin, a.city, a.state, a.pan, accountGroup(a.group).label].filter(Boolean).join(" ").toLowerCase();

/** Account Master: searchable list of every account with its tax ids and live closing balance; add and modify in a dialog. */
export function AccountMaster({ item }: { item: SetupItem }) {
  const accounts = useAccounts();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [notice, showNotice] = useNotice();
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => accounts.filter((a) => !q || haystack(a).includes(q)), [accounts, q]);

  return (
    <DetailShell
      title={item.title}
      description={item.description}
      actions={
        <Button variant="primary" icon={<Plus size={14} aria-hidden />} onClick={() => setEditing("new")}>
          New account
        </Button>
      }
    >
      <MasterList searchLabel="Search accounts" placeholder="Search name, group, GSTIN, city…" query={query} onQuery={setQuery} count={`${rows.length} of ${accounts.length} accounts`}>
        <thead>
          <tr className="border-b border-border bg-bg text-left">
            <th scope="col" className={`${th} w-full`}>Account name</th>
            <th scope="col" className={th}>Group</th>
            <th scope="col" className={th}>GSTIN</th>
            <th scope="col" className={th}>City</th>
            <th scope="col" className={th}>State</th>
            <th scope="col" className={th}>PAN</th>
            <th scope="col" className={`${th} text-right`}>Closing balance (₹)</th>
            <th scope="col" className={cn(th, "bg-bg text-right", stickyEnd)}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-b border-border last:border-b-0">
              <th scope="row" className={`${td} text-left font-medium`}>{a.name}</th>
              <td className={`${td} text-muted`}>{accountGroup(a.group).label}</td>
              <td className={`${td} tabular`}>{dash(a.gstin)}</td>
              <td className={td}>{dash(a.city)}</td>
              <td className={td}>{dash(a.state)}</td>
              <td className={`${td} tabular`}>{dash(a.pan)}</td>
              <td className={`${td} text-right tabular ${isNegative(a.balance) ? "text-credit" : ""}`}>
                <Link to="/reports/ledger-account" search={{ account: a.id }} title={`Open the ledger of ${a.name}`} aria-label={`${a.name}: ${formatDrCr(a.balance)}, open ledger`} className="rounded hover:underline focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none">
                  {formatDrCr(a.balance)}
                </Link>
              </td>
              <td className={cn(td, "bg-surface text-right", stickyEnd)}>
                <button type="button" aria-label={`Modify ${a.name}`} className={rowAction} onClick={() => setEditing(a)}>
                  Modify
                </button>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={8} className="px-4 py-10 text-center text-[13px]/[normal] text-muted">
                No account matches “{query.trim()}”.
              </td>
            </tr>
          )}
        </tbody>
      </MasterList>
      <Notice notice={notice} />
      {editing && (
        <AccountForm
          key={editing === "new" ? "new" : editing.id}
          account={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            showNotice(`${saved.name} ${editing === "new" ? "added" : "saved"}`, { tone: "success" });
            setEditing(null);
          }}
        />
      )}
    </DetailShell>
  );
}
