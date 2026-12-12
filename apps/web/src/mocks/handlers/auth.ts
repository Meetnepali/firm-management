import { ApiError, nameFromEmail, validateLogin, type LoginInput, type SessionUser } from "@fm/domain";
import { commit, db } from "../db";

/** Mock rule: any well-formed e-mail address with a password of four characters or more signs in. */
export function login(input: LoginInput): SessionUser {
  const errors = validateLogin(input.email, input.password);
  if (errors.email || errors.password) throw new ApiError("VALIDATION", errors.email ?? errors.password ?? "Check your e-mail address and password.", { ...errors });
  const email = input.email.trim();
  const user: SessionUser = { name: nameFromEmail(email), email };
  db().user = user;
  commit();
  return user;
}

export function logout(): void {
  db().user = null;
  commit();
}
