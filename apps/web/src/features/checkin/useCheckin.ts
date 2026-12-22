import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CheckinHistoryResponse,
  CheckinInput,
  CheckinResponse,
} from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useTodayCheckin(enabled: boolean) {
  return useQuery({
    queryKey: ['checkin', 'today'],
    queryFn: () => apiFetch<CheckinResponse>('/checkin'),
    enabled,
  });
}

export function useCheckinHistory(enabled: boolean, limit = 14) {
  return useQuery({
    queryKey: ['checkin', 'history', limit],
    queryFn: () => apiFetch<CheckinHistoryResponse>(`/checkin/history?limit=${limit}`),
    enabled,
  });
}

export function useSaveCheckin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckinInput) =>
      apiFetch<CheckinResponse>('/checkin', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      // A check-in feeds more than the check-in card: progress series,
      // recommendation signals and the weekly review are all derived from it.
      // Invalidating only ['checkin'] left those cards showing stale numbers
      // until their staleTime expired.
      for (const key of [['checkin'], ['progress'], ['recommendations'], ['review']]) {
        void qc.invalidateQueries({ queryKey: key });
      }
    },
  });
}
