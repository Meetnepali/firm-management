import type { Dashboard } from "@fm/domain";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { keys } from "./keys";

export const dashboardQuery = (firmId: string) => queryOptions({ queryKey: keys.dashboard(firmId), queryFn: () => api.dashboard.get(firmId) });

/** Dashboard tiles (cash, bank, sales, purchase, stock, outstanding), cash and bank books, licence. */
export const useDashboard = (): Dashboard => useSuspenseQuery(dashboardQuery(useFirmId())).data;
