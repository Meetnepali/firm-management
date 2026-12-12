import { isValidGstin } from "@fm/gst";
import type { Money } from "@fm/money";
import type { FieldErrors } from "./errors";

export interface Firm {
  id: string;
  name: string;
  legalName: string;
  gstin: string;
  /** GST state code of the firm (first two digits of its GSTIN): decides IGST vs CGST + SGST. */
  stateCode: string;
  /** e.g. "FY 2026–27" */
  fyLabel: string;
  /** Net balance shown on the firm card; positive = Dr. Live: moves with cash and receivables. */
  netBalance: Money;
  /** Avatar badge colour on the firm card (hex). */
  color?: string;
}

export interface NewFirmInput {
  name: string;
  gstin: string;
  fyLabel: string;
}

export interface SessionUser {
  name: string;
  email: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

// ---- rules ----

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MIN_PASSWORD_LENGTH = 4;

export interface LoginErrors {
  email?: string;
  password?: string;
}

export function validateLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  const address = email.trim();
  if (!address) errors.email = "Enter your email address.";
  else if (!EMAIL.test(address)) errors.email = "Enter a valid email address, like you@company.com.";
  if (!password) errors.password = "Enter your password.";
  else if (password.length < MIN_PASSWORD_LENGTH) errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  return errors;
}

/** "meet.nepali@adton.in" → "Meet Nepali" (display name until the API returns the real one). */
export const nameFromEmail = (email: string): string =>
  (email.split("@")[0] ?? "")
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || "User";

/** Checks a new firm against the firms that already exist (same messages as the Add firm dialog). */
export function validateNewFirm(input: Pick<NewFirmInput, "name" | "gstin">, existing: Array<Pick<Firm, "name" | "gstin">>): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.name.trim().replace(/\s+/g, " ");
  if (!name) errors.name = "Enter the firm name.";
  else if (existing.some((f) => f.name.toLowerCase() === name.toLowerCase())) errors.name = "A firm with this name already exists.";
  if (!input.gstin) errors.gstin = "Enter the firm's GSTIN.";
  else if (!isValidGstin(input.gstin)) errors.gstin = "This is not a valid GSTIN (15 characters, e.g. 24ACAFA9729Q1ZV).";
  else if (existing.some((f) => f.gstin === input.gstin)) errors.gstin = "A firm with this GSTIN already exists.";
  return errors;
}

/** "Shree Traders" → "shree-traders" */
export const slugify = (name: string, fallback = "item"): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || fallback;
