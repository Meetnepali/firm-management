import { formatDrCr, isNegative } from "@fm/money";
import { Link } from "@tanstack/react-router";
import { Landmark, Wallet } from "lucide-react";
import { Card, cn } from "@/shared/ui";
import type { BookBalance } from "@fm/domain";

export function BooksCard({ books, className }: { books: BookBalance[]; className?: string }) {
  return (
    <Card className={cn("flex min-h-0 flex-col overflow-hidden", className)}>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Cash and bank books with their closing balances</caption>
          <thead>
            <tr>
              <th scope="col" className="px-5 py-4 text-[15px]/[normal] font-semibold text-text">
                Cash &amp; bank books
              </th>
              <th scope="col" className="px-5 py-4 text-right text-[12px]/[normal] font-normal whitespace-nowrap text-muted">
                Closing balance
              </th>
            </tr>
          </thead>
          <tbody>
            {books.map((book) => {
              const Icon = book.kind === "cash" ? Wallet : Landmark;
              return (
                <tr key={book.id} className="relative border-t border-border hover:bg-bg has-focus-visible:bg-primary-soft">
                  <th scope="row" className="px-5 py-[12.5px] font-normal">
                    <Link to={book.kind === "cash" ? "/cash" : "/bank"} className="flex items-center gap-2.5 text-[14px]/[normal] text-text outline-none after:absolute after:inset-0">
                      <Icon className="size-4 shrink-0 text-muted" aria-hidden />
                      {book.name}
                    </Link>
                  </th>
                  <td className={cn("px-5 py-[12.5px] text-right text-[14px]/[normal] font-medium whitespace-nowrap", isNegative(book.closing) ? "text-credit" : "text-text")}>
                    ₹ {formatDrCr(book.closing)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
