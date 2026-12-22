import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AssessmentResponse } from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useAssessment(enabled: boolean) {
  return useQuery({
    queryKey: ['assessment'],
    queryFn: () => apiFetch<AssessmentResponse>('/assessment'),
    enabled,
  });
}

export function useRunAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<AssessmentResponse>('/assessment', { method: 'POST' }),
    onSuccess: (data) => {
      qc.setQueryData(['assessment'], data);
    },
  });
}
