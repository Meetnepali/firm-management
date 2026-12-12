import { validateLogin, type LoginErrors } from "@fm/domain";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState, type FormEvent } from "react";
import { isApiError, useLogin } from "@/shared/api";
import { Field, TextInput } from "@/shared/forms";
import { useDocumentTitle } from "@/shared/nav/useDocumentTitle";
import { useSession } from "@/shared/session/store";
import { Button, cn, linkClass } from "@/shared/ui";

export function LoginPage() {
  const navigate = useNavigate();
  const user = useSession((s) => s.user);
  const startSession = useSession((s) => s.login);
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  /** A failure that belongs to no field (the server could not be reached, …). */
  const [failure, setFailure] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const id = useId();
  useDocumentTitle("Sign in");

  if (user) return <Navigate to="/firms" replace />;

  const show = (found: LoginErrors): boolean => {
    setErrors(found);
    if (found.email) emailRef.current?.focus();
    else if (found.password) passwordRef.current?.focus();
    return !!(found.email || found.password);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (login.isPending) return;
    setFailure(null);
    // Same rule as the server, checked here first so an obvious slip costs no round trip.
    if (show(validateLogin(email, password))) return;
    try {
      startSession(await login.mutateAsync({ email: email.trim().toLowerCase(), password }));
      void navigate({ to: "/firms" });
    } catch (error) {
      const fields = isApiError(error) ? error.fields : undefined;
      if (!show({ email: fields?.email, password: fields?.password })) setFailure(error instanceof Error ? error.message : "Could not sign in. Try again.");
    }
  };

  return (
    <main className="flex min-h-full items-center justify-center bg-bg p-6">
      <form onSubmit={(e) => void onSubmit(e)} noValidate aria-labelledby={`${id}-title`} className="flex w-full max-w-[400px] flex-col gap-5 rounded-xl bg-surface p-8 outline outline-1 -outline-offset-1 outline-border">
        <div className="flex flex-col gap-1.5">
          <h1 id={`${id}-title`} className="text-[24px]/[normal] font-semibold text-text">
            Sign in
          </h1>
          <p className="text-[14px]/[normal] text-muted">Manage accounts for all your firms in one place.</p>
        </div>

        <Field size="md" label="Email" error={errors.email}>
          <TextInput
            ref={emailRef}
            size="lg"
            name="email"
            type="email"
            autoComplete="username"
            autoFocus
            placeholder="you@company.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
          />
        </Field>

        <Field size="md" label="Password" error={errors.password}>
          <TextInput
            ref={passwordRef}
            size="lg"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
          />
        </Field>

        {failure && (
          <p role="alert" className="rounded-lg bg-debit-soft px-3 py-2 text-[12px]/[normal] text-debit">
            {failure}
          </p>
        )}

        <Button type="submit" variant="primary" size="xl" aria-busy={login.isPending} className="w-full focus-visible:ring-offset-2">
          Sign in
        </Button>

        <div className="flex flex-col items-start gap-2">
          <button
            type="button"
            onClick={() => setForgotOpen((open) => !open)}
            aria-expanded={forgotOpen}
            aria-controls={`${id}-forgot`}
            className={cn("cursor-pointer text-[13px]/[normal]", linkClass)}
          >
            Forgot password?
          </button>
          {forgotOpen && (
            <p id={`${id}-forgot`} role="status" className="w-full rounded-lg bg-primary-soft px-3 py-2 text-[12px]/[normal] text-text">
              Password reset is not available in this preview. Any email and a password of 4 or more characters will sign you in.
            </p>
          )}
        </div>
      </form>
    </main>
  );
}
