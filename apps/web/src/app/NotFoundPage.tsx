import { Link } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { useDocumentTitle } from "@/shared/nav/useDocumentTitle";
import { useSession } from "@/shared/session/store";
import { buttonClass, Card } from "@/shared/ui";

/** Unknown URL. Rendered inside the app layout when signed in with a firm open, alone otherwise. */
export function NotFoundPage() {
  const signedIn = useSession((s) => !!s.user);
  useDocumentTitle("Page not found");
  return (
    <div className="flex min-h-full items-center justify-center bg-bg p-8">
      <Card className="flex w-full max-w-[460px] flex-col items-center gap-4 px-8 py-10 text-center">
        <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Compass size={20} aria-hidden />
        </span>
        <h1 className="text-[18px]/[normal] font-semibold text-text">Page not found</h1>
        <p className="text-[13px]/[19px] text-muted">There is no page at this address. It may have moved, or the link may be mistyped.</p>
        <Link to={signedIn ? "/dashboard" : "/login"} className={buttonClass({ variant: "primary" })}>
          {signedIn ? "Go to dashboard" : "Go to sign in"}
        </Link>
      </Card>
    </div>
  );
}
