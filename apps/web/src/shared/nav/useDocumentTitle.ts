import { useEffect } from "react";

export const APP_NAME = "Firm Management";

/** Sets the browser tab title, e.g. "Cash Entry · Adton Bleach Chem". Pass `null` to leave it alone. */
export function useDocumentTitle(title: string | null, suffix: string = APP_NAME): void {
  useEffect(() => {
    if (title) document.title = suffix ? `${title} · ${suffix}` : title;
  }, [title, suffix]);
}
