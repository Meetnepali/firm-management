import { FileWarning } from "lucide-react";
import type { ReactNode } from "react";
import { isApiError } from "@/shared/api";
import { Card, EmptyState } from "@/shared/ui";

interface QueryLike {
  isError: boolean;
  error: unknown;
  data: unknown;
}

/** Shows what a report query is doing instead of its figures: the error, or a quiet loading card on the very first load. Null when data is there. */
export function reportState(query: QueryLike): ReactNode | null {
  if (query.isError && query.data === undefined) {
    return (
      <EmptyState icon={FileWarning} title="This report could not be produced">
        {isApiError(query.error) ? query.error.message : "Something went wrong while reading the books."}
      </EmptyState>
    );
  }
  if (query.data === undefined) {
    return (
      <Card className="flex w-full items-center justify-center px-6 py-16 text-[13px]/[normal] text-muted" aria-busy="true">
        Loading…
      </Card>
    );
  }
  return null;
}

/** One-line grey note under a report. */
export function Note({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <p className="text-[12px]/[normal] text-muted" data-testid={testId}>
      {children}
    </p>
  );
}
