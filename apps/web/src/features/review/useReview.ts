import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { WeeklyReviewResponse } from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useReview(enabled: boolean) {
  return useQuery({
    queryKey: ['review'],
    queryFn: () => apiFetch<WeeklyReviewResponse>('/review'),
    enabled,
  });
}

export function useGenerateReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<WeeklyReviewResponse>('/review', { method: 'POST', body: '{}' }),
    onSuccess: (data) => {
      qc.setQueryData(['review'], data);
    },
  });
}
