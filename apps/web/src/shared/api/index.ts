/**
 * The API layer: typed TanStack Query hooks over `api` (see README.md for the list).
 * Components read server state with the `useXxx` query hooks and change it with the mutation hooks;
 * a mutation invalidates what it affects, so screens never copy server data into their own state.
 */
export * from "./accounts";
export * from "./analytics";
export * from "./auth";
export * from "./contract";
export * from "./dashboard";
export * from "./firms";
export * from "./invoices";
export * from "./lookups";
export * from "./products";
export * from "./reports";
export * from "./settings";
export * from "./vouchers";
export { api } from "./client";
export { useFirmId } from "./firmId";
export { dropFirmCache, dropOtherFirmsCache, invalidateFirm, resetDemoData } from "./invalidate";
export { keys } from "./keys";
export { queryClient } from "./queryClient";
