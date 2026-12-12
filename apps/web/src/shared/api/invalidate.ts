import { api } from "./client";
import { keys } from "./keys";
import { queryClient } from "./queryClient";

/**
 * Everything of one firm is out of date. A saved voucher or invoice moves account balances, the
 * dashboard, every report, the series numbers and the stock facts, so mutations that touch the books
 * invalidate the whole firm scope (and the firm list, whose cards show a net balance).
 * Queries on screen refetch in the background and keep showing their data meanwhile.
 */
export const invalidateFirm = (firmId: string): Promise<void> =>
  Promise.all([queryClient.invalidateQueries({ queryKey: keys.firm(firmId) }), queryClient.invalidateQueries({ queryKey: keys.firms() })]).then(() => undefined);

/** Drop a firm's cached data, e.g. after switching to another firm. */
export const dropFirmCache = (firmId: string): void => queryClient.removeQueries({ queryKey: keys.firm(firmId) });

/** Drop the cached data of every firm except `keepFirmId`. */
export const dropOtherFirmsCache = (keepFirmId: string): void =>
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] === "firm" && query.queryKey[1] !== keepFirmId });

/**
 * Settings → Registration → Reset demo data: restore the sample books and forget everything cached.
 * Queries on screen load again from the restored data.
 */
export async function resetDemoData(): Promise<void> {
  await api.settings.resetDemoData();
  await queryClient.resetQueries();
}
