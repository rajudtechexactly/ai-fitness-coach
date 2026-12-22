import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthResponse, LoginInput, RegisterInput } from '@fitness/shared';
import { apiFetch, ApiRequestError } from '../../lib/api-client';

/** Current session. A 401 means "not logged in", not a hard error. */
export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<AuthResponse>('/auth/me'),
    retry: false,
    // Don't surface 401 as an error banner — it's the logged-out state.
    throwOnError: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries();
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries();
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      qc.clear();
    },
  });
}

/** Extract a user-friendly message from an API error. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiRequestError) return err.body.error.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
