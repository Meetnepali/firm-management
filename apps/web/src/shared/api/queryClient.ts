import { QueryClient } from "@tanstack/react-query";

/**
 * The one QueryClient. Server state never goes stale by itself: it changes only through mutations,
 * and those invalidate what they affect (see `invalidate.ts`). So no refetch on focus, no retry.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false },
    mutations: { retry: false },
  },
});
