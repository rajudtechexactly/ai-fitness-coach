import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DietPlanResponse } from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useDiet(enabled: boolean) {
  return useQuery({
    queryKey: ['diet'],
    queryFn: () => apiFetch<DietPlanResponse>('/diet'),
    enabled,
  });
}

export function useGenerateDiet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<DietPlanResponse>('/diet', { method: 'POST' }),
    onSuccess: (data) => {
      qc.setQueryData(['diet'], data);
    },
  });
}
