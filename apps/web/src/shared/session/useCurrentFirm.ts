import type { Firm } from "@fm/domain";
import { useFirm } from "@/shared/api/firms";

/**
 * @deprecated The firm in use comes from the API now: call `useFirm()` from `@/shared/api`. Kept so older imports keep working.
 * (A function, not an alias: `shared/api` reads the session store, so the two modules import each other.)
 */
export const useCurrentFirm = (): Firm | undefined => useFirm();
