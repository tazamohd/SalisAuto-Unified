import { QueryClient } from "@tanstack/react-query";

/**
 * Server state lives here; session/role/theme live in the zustand store.
 *
 * Defaults are tuned for an operations console: data is refetched on focus
 * because a service advisor leaves the tab open all day, but not on every
 * remount, which would hammer the API as they move between screens.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      refetchOnMount: false,
      retry: (failureCount, error) => {
        // Never retry an auth/permission failure — it will not succeed.
        const status = (error as { status?: number })?.status;
        if (status === 401 || status === 403 || status === 404) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: false },
  },
});
