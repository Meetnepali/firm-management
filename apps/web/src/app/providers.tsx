import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { dropOtherFirmsCache, queryClient } from "@/shared/api";
import { useSession } from "@/shared/session/store";

/** App-wide providers: the TanStack Query cache that holds all server state. */
export function AppProviders({ children }: { children: ReactNode }) {
  // Every query key starts with the firm id. When another firm is opened, the previous firm's data is dropped.
  useEffect(
    () =>
      useSession.subscribe((state, previous) => {
        if (state.firmId && state.firmId !== previous.firmId) dropOtherFirmsCache(state.firmId);
      }),
    [],
  );
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
