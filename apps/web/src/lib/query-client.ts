import { QueryClient } from '@tanstack/react-query';

/**
 * A longer staleTime is only safe because mutations invalidate every query they
 * affect - a check-in invalidates progress, recommendations and the review, not
 * just the check-in card. Without that, caching for longer would simply mean
 * showing wrong numbers for longer.
 *
 * Five minutes suits this data: plans and reviews change only when the user
 * explicitly regenerates them, and anything they DO change is invalidated
 * immediately rather than waited out.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      // Keep unused data around so returning to a card renders instantly from
      // cache while any refetch happens in the background.
      gcTime: 30 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      // The dashboard mounts several cards at once; refetching everything on
      // every remount made the same data fly over the wire repeatedly.
      refetchOnMount: false,
    },
  },
});
