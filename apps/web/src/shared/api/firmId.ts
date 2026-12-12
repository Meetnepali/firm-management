import { useSession } from "@/shared/session/store";

let lastFirmId = "";

/**
 * Id of the firm in use. While the session is being cleared (log out, "Change company") the pages of
 * the firm are still mounted for a moment: they keep reading the firm they were showing.
 */
export function useFirmId(): string {
  const firmId = useSession((s) => s.firmId);
  if (firmId) lastFirmId = firmId;
  return firmId ?? lastFirmId;
}
