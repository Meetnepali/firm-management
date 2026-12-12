import type { Firm, NewFirmInput } from "@fm/domain";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { keys } from "./keys";
import { queryClient } from "./queryClient";

export const firmsQuery = () => queryOptions({ queryKey: keys.firms(), queryFn: () => api.firms.list() });

/** Firms the signed-in user can open, each with the net balance shown on its card. */
export const useFirms = (): Firm[] => useSuspenseQuery(firmsQuery()).data;

/** The firm in use (or the one with `firmId`), from the firm list; undefined when it no longer exists. */
export const useFirm = (firmId?: string): Firm | undefined => {
  const current = useFirmId();
  const id = firmId ?? current;
  return useSuspenseQuery({ ...firmsQuery(), select: (firms: Firm[]) => firms.find((f) => f.id === id) }).data;
};

export const createFirmMutation = () => ({
  mutationFn: (input: NewFirmInput) => api.firms.create(input),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.firms() }),
});

/** "Add new firm". Rejects with an `ApiError` carrying `fields.name` / `fields.gstin`. */
export const useCreateFirm = () => useMutation(createFirmMutation());
