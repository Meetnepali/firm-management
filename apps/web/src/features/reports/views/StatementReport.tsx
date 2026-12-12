import { statementGroupTotal, statementSideTotal, type Statement, type StatementGroup, type StatementSide } from "@fm/domain";
import { formatIndian, isZero, sub } from "@fm/money";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Card } from "@/shared/ui";
import { AccountLink } from "../components/Links";

/** A group that is just one line with the group's own name needs no breakdown. */
const isSingle = (group: StatementGroup): boolean => group.lines.length === 1 && group.lines[0]?.label === group.label;

function Side({ side, detailed }: { side: StatementSide; detailed: boolean }) {
  return (
    <section className="flex min-w-0 flex-col" aria-label={side.title}>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-bg text-left">
            <th scope="col" className="px-4 py-2.5 text-[12px]/[normal] font-medium text-muted">{side.title}</th>
            <th scope="col" className="px-4 py-2.5 text-right text-[12px]/[normal] font-medium text-muted">Amount (₹)</th>
          </tr>
        </thead>
        {side.groups.map((group) => {
          const single = isSingle(group);
          const only = group.lines[0];
          return (
            <tbody key={group.label} className="border-b border-border last:border-b-0">
              <tr>
                <th scope="row" className="px-4 py-2.5 text-left text-[13px]/[normal] font-semibold text-text">
                  {single && only?.accountId ? <AccountLink accountId={only.accountId}>{group.label}</AccountLink> : group.label}
                </th>
                <td className="px-4 py-2.5 text-right text-[13px]/[normal] font-semibold text-text tabular">{formatIndian(statementGroupTotal(group))}</td>
              </tr>
              {detailed &&
                !single &&
                group.lines.map((line) => (
                  <tr key={line.label}>
                    <td className="py-1.5 pr-4 pl-8 text-[13px]/[normal] text-muted">{line.accountId ? <AccountLink accountId={line.accountId}>{line.label}</AccountLink> : line.label}</td>
                    <td className="px-4 py-1.5 text-right text-[13px]/[normal] text-muted tabular">{formatIndian(line.amount)}</td>
                  </tr>
                ))}
              {detailed && !single && <tr aria-hidden className="h-1.5" />}
            </tbody>
          );
        })}
      </table>
      <div className="mt-auto flex items-center justify-between border-t border-border bg-bg px-4 py-3 text-[13px]/[normal] font-semibold text-text">
        <span>Total</span>
        <span className="tabular" data-testid={`total-${side.title.toLowerCase()}`}>₹ {formatIndian(statementSideTotal(side))}</span>
      </div>
    </section>
  );
}

/** Two-sided statement (T-form) used by Profit & Loss and Balance Sheet. Totals are computed from the lines. */
export function StatementReport({ statement, detailed }: { statement: Statement; detailed: boolean }) {
  const difference = sub(statementSideTotal(statement.left), statementSideTotal(statement.right));
  const balanced = isZero(difference);
  return (
    <>
      <Card className="grid w-full grid-cols-1 overflow-hidden min-[1100px]:grid-cols-2 min-[1100px]:divide-x min-[1100px]:divide-border print:grid-cols-2 print:divide-x print:divide-border">
        <Side side={statement.left} detailed={detailed} />
        <Side side={statement.right} detailed={detailed} />
      </Card>
      <p role="status" className={`flex items-center gap-1.5 text-[12px]/[normal] ${balanced ? "text-credit" : "text-debit"}`}>
        {balanced ? <CircleCheck size={14} aria-hidden /> : <CircleAlert size={14} aria-hidden />}
        {balanced ? "Both sides tally" : `Difference of ₹ ${formatIndian(difference)} between the two sides`}
      </p>
    </>
  );
}

/** The statement as CSV rows: both sides one under the other, group totals and line detail (as shown). */
export function statementCsv(statement: Statement, detailed: boolean): string[][] {
  const rows: string[][] = [];
  for (const side of [statement.left, statement.right]) {
    rows.push([side.title, "Amount (INR)"]);
    for (const group of side.groups) {
      rows.push([group.label, statementGroupTotal(group)]);
      if (detailed && !isSingle(group)) for (const line of group.lines) rows.push([`  ${line.label}`, line.amount]);
    }
    rows.push(["Total", statementSideTotal(side)], []);
  }
  return rows;
}
