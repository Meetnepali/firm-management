/** Table classes shared by every report, taken from the Ledger Account report so all of them look alike. */
export const th = "px-4 py-2.5 text-[12px]/[normal] font-medium whitespace-nowrap text-muted";
export const thR = `${th} text-right`;
export const td = "px-4 py-2.5 text-[13px]/[normal] whitespace-nowrap text-text";
export const num = "text-right tabular";
export const tdNum = `${td} ${num}`;
export const rowLine = "border-b border-border";
export const headRow = "border-b border-border bg-bg text-left";
export const totalRow = "bg-bg";
export const totalCell = `${td} font-semibold`;
/** A name that opens something: quiet until hovered or focused, so the table keeps its look. */
export const quietLink = "rounded-sm hover:text-primary hover:underline focus-visible:text-primary focus-visible:underline focus-visible:outline-none";
export const dr = "text-debit";
export const cr = "text-credit";
