import { useState } from 'react';
import { WorkoutType, type UpdateScheduleInput, type WorkoutPlanDto } from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useUpdateSchedule } from './useWorkout';

/**
 * Reassign which session type sits on which weekday.
 *
 * Changing a day's type refills it from the library for that type - a day
 * labelled LEGS full of bench pressing would be incoherent - so the warning
 * below is not decoration, it is what actually happens.
 */

const DAY_LABEL: Record<string, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};

const SELECTABLE: WorkoutType[] = [
  WorkoutType.PUSH,
  WorkoutType.PULL,
  WorkoutType.LEGS,
  WorkoutType.UPPER,
  WorkoutType.LOWER,
  WorkoutType.FULL_BODY,
  WorkoutType.CARDIO,
  WorkoutType.REST,
];

const label = (t: WorkoutType) => (t === WorkoutType.REST ? 'Rest' : t.replace('_', ' '));

export function ScheduleEditor({ plan, onClose }: { plan: WorkoutPlanDto; onClose: () => void }) {
  const original = plan.workouts.map((w) => ({ dayOfWeek: w.dayOfWeek, type: w.type }));
  const [days, setDays] = useState(original);
  const save = useUpdateSchedule();

  const changed = days.filter(
    (d, i) => d.type !== original[i]!.type && original[i]!.type !== WorkoutType.REST,
  );
  const trainingDays = days.filter((d) => d.type !== WorkoutType.REST).length;

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 mb-4">
      <h3 className="text-sm font-semibold text-gray-800 mb-1">Weekly schedule</h3>
      <p className="text-xs text-gray-500 mb-3">
        Choose what you train each day. Changing a day&apos;s focus refills it with exercises for
        that session.
      </p>

      <div className="space-y-2 mb-3">
        {days.map((d, i) => (
          <div key={d.dayOfWeek} className="flex items-center gap-3">
            <span className="w-24 text-sm text-gray-600">{DAY_LABEL[d.dayOfWeek]}</span>
            <select
              value={d.type}
              onChange={(e) =>
                setDays((prev) =>
                  prev.map((p, pi) =>
                    pi === i ? { ...p, type: e.target.value as WorkoutType } : p,
                  ),
                )
              }
              className="rounded-lg border border-gray-300 px-2 py-1 text-sm focus:border-brand focus:ring-brand"
            >
              {SELECTABLE.map((t) => (
                <option key={t} value={t}>
                  {label(t)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {trainingDays === 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
          Every day is a rest day. That is allowed, but you will not have anything to train.
        </p>
      )}

      {changed.length > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
          {changed.map((d) => DAY_LABEL[d.dayOfWeek]).join(', ')}{' '}
          {changed.length === 1 ? 'has' : 'have'} a new focus, so{' '}
          {changed.length === 1 ? 'its' : 'their'} exercises will be replaced. Days you have not
          changed keep their edits.
        </p>
      )}

      {save.isError && <p className="text-sm text-red-600 mb-2">{errorMessage(save.error)}</p>}

      <div className="flex items-center gap-2">
        <button
          onClick={() =>
            save.mutate({ days } as UpdateScheduleInput, { onSuccess: onClose })
          }
          disabled={save.isPending}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {save.isPending ? 'Saving…' : 'Save schedule'}
        </button>
        <button
          onClick={onClose}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
