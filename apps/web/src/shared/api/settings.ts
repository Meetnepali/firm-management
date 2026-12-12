import type { Licence } from "@fm/domain";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { resetDemoData } from "./invalidate";
import { keys } from "./keys";

export const licenceQuery = () => queryOptions({ queryKey: keys.licence(), queryFn: () => api.settings.licence() });

/** Software licence (number, activated on, valid till): the same for every firm. */
export const useLicence = (): Licence => useSuspenseQuery(licenceQuery()).data;

/** Settings → Registration → Reset demo data, as a mutation (pending state, errors). */
export const useResetDemoData = () => useMutation({ mutationFn: () => resetDemoData() });
