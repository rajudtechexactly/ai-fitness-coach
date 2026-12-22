import type { ApiError } from '@fitness/shared';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

/** Thrown on any non-2xx response, carrying the parsed API error envelope. */
export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: ApiError,
  ) {
    super(body.error.message);
    this.name = 'ApiRequestError';
  }
}

/**
 * Minimal typed fetch wrapper. React Query handles caching/retries on top.
 * `credentials: include` so httpOnly auth cookies flow (from Milestone 5).
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });

  const data = (await res.json().catch(() => null)) as unknown;

  if (!res.ok) {
    throw new ApiRequestError(res.status, data as ApiError);
  }
  return data as T;
}
