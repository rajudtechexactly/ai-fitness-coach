import { useQuery } from '@tanstack/react-query';
import type { HealthResponse } from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthResponse>('/health'),
    refetchInterval: 10_000,
  });
}
