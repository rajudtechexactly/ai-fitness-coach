import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ExerciseLibraryResponse,
  UpdateDayExercisesInput,
  UpdateScheduleInput,
  WorkoutPlanResponse,
} from '@fitness/shared';
import { apiFetch } from '../../lib/api-client';

export function useWorkout(enabled: boolean) {
  return useQuery({
    queryKey: ['workout'],
    queryFn: () => apiFetch<WorkoutPlanResponse>('/workout'),
    enabled,
  });
}

export function useGenerateWorkout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<WorkoutPlanResponse>('/workout', { method: 'POST' }),
    onSuccess: (data) => {
      qc.setQueryData(['workout'], data);
    },
  });
}

/**
 * The curated library, for swap menus. Effectively static reference data, so it
 * is fetched once and kept - refetching it on every card open would be waste.
 */
export function useExerciseLibrary(enabled: boolean) {
  return useQuery({
    queryKey: ['workout', 'library'],
    queryFn: () => apiFetch<ExerciseLibraryResponse>('/workout/library'),
    enabled,
    staleTime: Infinity,
  });
}

/** Replace one day's exercises. The response is the whole updated plan. */
export function useUpdateDayExercises() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ day, input }: { day: string; input: UpdateDayExercisesInput }) =>
      apiFetch<WorkoutPlanResponse>(`/workout/days/${day}/exercises`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(['workout'], data);
    },
  });
}

export function useUpdateSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateScheduleInput) =>
      apiFetch<WorkoutPlanResponse>('/workout/schedule', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      qc.setQueryData(['workout'], data);
    },
  });
}
