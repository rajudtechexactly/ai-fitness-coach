import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ProgressEntriesResponse,
  ProgressEntryInput,
  ProgressEntryResponse,
  ProgressSummaryResponse,
} from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useProgressSummary(enabled: boolean, days = 60) {
  return useQuery({
    queryKey: ['progress', 'summary', days],
    queryFn: () => apiFetch<ProgressSummaryResponse>(`/progress/summary?days=${days}`),
    enabled,
  });
}

export function useProgressEntries(enabled: boolean) {
  return useQuery({
    queryKey: ['progress', 'entries'],
    queryFn: () => apiFetch<ProgressEntriesResponse>('/progress/entries'),
    enabled,
  });
}

export function useSaveProgressEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProgressEntryInput) =>
      apiFetch<ProgressEntryResponse>('/progress/entries', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      // Measurements change the weight trend, which changes the recommendations.
      void qc.invalidateQueries({ queryKey: ['progress'] });
      void qc.invalidateQueries({ queryKey: ['recommendations'] });
    },
  });
}
