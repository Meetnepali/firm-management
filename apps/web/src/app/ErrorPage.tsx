import { Link, useNavigate } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { isApiError } from "@/shared/api";
import { useDocumentTitle } from "@/shared/nav/useDocumentTitle";
import { useSession } from "@/shared/session/store";
import { Button, buttonClass, Card } from "@/shared/ui";

/** Router-level error boundary: shown in place of the page that failed, so the sidebar stays usable. */
export function ErrorPage({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const navigate = useNavigate();
  const signedIn = useSession((s) => !!s.user);
  useDocumentTitle("Something went wrong");

  // The open firm no longer exists (e.g. after "Reset demo data"): pick again instead of showing an error.
  const firmGone = isApiError(error) && error.code === "NOT_FOUND" && /^Firm "/.test(message);
  useEffect(() => {
    if (!firmGone) return;
    useSession.getState().clearFirm();
    void navigate({ to: "/firms", replace: true });
  }, [firmGone, navigate]);
  if (firmGone) return <div className="min-h-full bg-bg" />;

  return (
    <div className="flex min-h-full items-center justify-center bg-bg p-8">
      <Card className="flex w-full max-w-[460px] flex-col items-center gap-4 px-8 py-10 text-center" role="alert">
        <span className="flex size-10 items-center justify-center rounded-lg bg-debit-soft text-debit">
          <TriangleAlert size={20} aria-hidden />
        </span>
        <h1 className="text-[18px]/[normal] font-semibold text-text">Something went wrong</h1>
        <p className="max-w-full text-[13px]/[19px] break-words text-muted">{message || "An unexpected error stopped this page from loading."}</p>
        <div className="flex gap-2.5">
          <Button variant="primary" onClick={() => window.location.reload()}>
            Reload
          </Button>
          <Link to={signedIn ? "/dashboard" : "/login"} className={buttonClass({ variant: "secondary" })}>
            {signedIn ? "Go to dashboard" : "Go to sign in"}
          </Link>
        </div>
      </Card>
    </div>
  );
}
