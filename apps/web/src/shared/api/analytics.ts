import type { SavedView, SavedViewInput, StockFacts } from "@fm/domain";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { keys } from "./keys";
import { queryClient } from "./queryClient";

export const stockFactsQuery = (firmId: string) => queryOptions({ queryKey: keys.stockFacts(firmId), queryFn: () => api.analytics.stockFacts(firmId) });
export const savedViewsQuery = (firmId: string) => queryOptions({ queryKey: keys.savedViews(firmId), queryFn: () => api.analytics.listViews(firmId) });

/** Raw stock facts for the analytics screens (period, products with cost lines, movement, rate history, party volumes). The calculations stay on the client. */
export const useStockFacts = (): StockFacts => useSuspenseQuery(stockFactsQuery(useFirmId())).data;

/** Saved analytics views. The definition is whatever the screen stored: pass its type as `T`. */
export const useSavedViews = <T = unknown>(): SavedView<T>[] => useSuspenseQuery(savedViewsQuery(useFirmId())).data as SavedView<T>[];

const invalidateViews = (firmId: string) => queryClient.invalidateQueries({ queryKey: keys.savedViews(firmId) });

export const saveViewMutation = (firmId: string) => ({ mutationFn: (input: SavedViewInput) => api.analytics.saveView(firmId, input), onSuccess: () => invalidateViews(firmId) });
export const deleteViewMutation = (firmId: string) => ({ mutationFn: (id: string) => api.analytics.deleteView(firmId, id), onSuccess: () => invalidateViews(firmId) });

/** Save a view `{ name, definition }`; a view with the same name is overwritten. Resolves to the saved view. */
export const useSaveView = () => useMutation(saveViewMutation(useFirmId()));

/** Delete a saved view by id. */
export const useDeleteView = () => useMutation(deleteViewMutation(useFirmId()));
