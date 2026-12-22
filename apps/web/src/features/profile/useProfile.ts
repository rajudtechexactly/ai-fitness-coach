import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProfileInput, ProfileResponse } from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useProfile(enabled: boolean) {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => apiFetch<ProfileResponse>('/profile'),
    enabled,
  });
}

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileInput) =>
      apiFetch<ProfileResponse>('/profile', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(['profile'], data);
    },
  });
}
