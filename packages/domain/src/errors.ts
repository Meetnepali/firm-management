/** Field path → message, e.g. `{ party: "Choose a party" }`. */
export type FieldErrors = Record<string, string>;

export type ApiErrorCode = "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "DUPLICATE_NUMBER" | "UNBALANCED";

/**
 * The one error type the API throws (the mock today, the HTTP client later: RFC 9457 problem → ApiError).
 * `fields` carries per-field messages a form can show next to its inputs.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly fields?: FieldErrors;

  constructor(code: ApiErrorCode, message: string, fields?: FieldErrors) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.fields = fields;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError || (typeof e === "object" && e !== null && (e as { name?: unknown }).name === "ApiError");
