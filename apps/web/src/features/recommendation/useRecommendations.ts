import { useQuery } from '@tanstack/react-query';
import type { RecommendationsResponse } from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useRecommendations() {
  return useQuery<RecommendationsResponse>({
    queryKey: ['recommendations'],
    queryFn: () => apiFetch<RecommendationsResponse>('/recommendations'),
  });
}
