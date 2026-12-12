import { voucherNo, type Book } from "@fm/domain";
import { Link, useSearch } from "@tanstack/react-router";
import { useVoucher } from "@/shared/api";
import { useBook } from "./books";
import { VoucherForm } from "./form/VoucherForm";

/**
 * 05 · Add Cash Entry (form). `/cash/new` adds, `/cash/new?id=C-63` modifies (the link other screens use to open a document:
 * `/<book>/new?id=<voucherId>`), `/cash/new?copy=C-63` starts a new voucher pre-filled from another one. Same for the bank book.
 */
export function VoucherFormPage({ book }: { book: Book }) {
  const cfg = useBook(book);
  const search = useSearch({ strict: false }) as { id?: unknown; copy?: unknown };
  const id = search.id == null ? null : String(search.id);
  const copy = search.copy == null ? null : String(search.copy);
  // The form copies what it needs on mount and ignores later changes, so saving does not reset it.
  const source = useVoucher(book, id ?? copy);

  const problem =
    (id ?? copy) && !source
      ? "This voucher could not be found. It may have been deleted."
      : id && source?.status === "cancelled"
        ? `${voucherNo(source.series, source.number)} is cancelled and can no longer be modified.`
        : null;

  if (problem) {
    return (
      <div className="flex h-full flex-col items-start gap-3 px-8 py-7">
        <h1 className="text-[24px]/[normal] font-semibold text-text">{cfg.title}</h1>
        <p role="alert" className="text-[14px]/[normal] text-muted">
          {problem}
        </p>
        <Link to={cfg.listPath} className="text-[13px]/[normal] font-medium text-primary hover:underline">
          Back to {cfg.title}
        </Link>
      </div>
    );
  }

  return <VoucherForm key={`${book}:${id ?? ""}:${copy ?? ""}`} cfg={cfg} editing={id ? source : undefined} copyOf={!id && copy ? source : undefined} />;
}
