import { useState } from 'react';
import { ExercisePhase, type ExerciseDto, type WorkoutDto } from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { DayEditor } from './DayEditor';
import { ScheduleEditor } from './ScheduleEditor';
import { useExerciseLibrary, useGenerateWorkout, useWorkout } from './useWorkout';

const DAY_LABEL: Record<string, string> = {
  MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu',
  FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun',
};

const PHASE_LABEL: Record<ExercisePhase, string> = {
  WARMUP: 'Warm-up · dynamic',
  MAIN: 'Main work',
  COOLDOWN: 'Cool-down · static',
};

const PHASES: ExercisePhase[] = [ExercisePhase.WARMUP, ExercisePhase.MAIN, ExercisePhase.COOLDOWN];

function ExerciseRow({ e }: { e: ExerciseDto }) {
  return (
    <div className="py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-gray-800">{e.name}</span>
        <span className="text-sm text-gray-500 whitespace-nowrap">
          {e.sets} × {e.reps}
          {e.restSeconds > 0 && ` · ${e.restSeconds}s rest`}
        </span>
      </div>
      {e.notes && <p className="text-xs text-gray-400 mt-0.5">{e.notes}</p>}
      {e.progressiveOverload && (
        <p className="text-xs text-brand/80 mt-0.5">↗ {e.progressiveOverload}</p>
      )}
    </div>
  );
}

function DayRow({
  w,
  editingDay,
  setEditingDay,
}: {
  w: WorkoutDto;
  editingDay: string | null;
  setEditingDay: (d: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const isEditing = editingDay === w.dayOfWeek;
  // Only fetch the library once a day is actually being edited.
  const library = useExerciseLibrary(isEditing);

  // Warm-ups and stretches are not "exercises" in the sense a user counts them.
  const mainCount = w.exercises.filter((e) => e.phase === ExercisePhase.MAIN).length;

  return (
    <div className="border border-gray-100 rounded-xl overflow-hidden">
      <div
        className={`w-full flex items-center justify-between px-4 py-3 ${
          w.isRestDay ? '' : 'hover:bg-gray-50'
        }`}
      >
        <button
          onClick={() => !w.isRestDay && setOpen((o) => !o)}
          className={`flex items-center gap-3 flex-1 text-left ${
            w.isRestDay ? 'cursor-default' : ''
          }`}
        >
          <span className="w-9 text-sm font-semibold text-gray-700">{DAY_LABEL[w.dayOfWeek]}</span>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
              w.isRestDay ? 'bg-gray-100 text-gray-400' : 'bg-brand/10 text-brand'
            }`}
          >
            {w.isRestDay ? 'Rest' : w.type.replace('_', ' ')}
          </span>
          {!w.isRestDay && (
            <span className="text-xs text-gray-400">
              {mainCount} exercises {open ? '▲' : '▼'}
            </span>
          )}
        </button>

        {!w.isRestDay && (
          <button
            onClick={() => {
              setEditingDay(isEditing ? null : w.dayOfWeek);
              setOpen(true);
            }}
            className="text-xs font-medium text-brand hover:underline ml-3"
          >
            {isEditing ? 'Close' : 'Edit'}
          </button>
        )}
      </div>

      {isEditing ? (
        <DayEditor workout={w} library={library.data} onClose={() => setEditingDay(null)} />
      ) : (
        open &&
        !w.isRestDay && (
          <div className="px-4 pb-3 pt-1">
            {PHASES.map((phase) => {
              const rows = w.exercises.filter((e) => e.phase === phase);
              if (rows.length === 0) return null;
              return (
                <div key={phase} className="mb-2 last:mb-0">
                  <h4 className="text-[10px] font-bold uppercase tracking-wide text-gray-400 mt-2">
                    {PHASE_LABEL[phase]}
                  </h4>
                  <div className="divide-y divide-gray-50">
                    {rows.map((e) => (
                      <ExerciseRow key={e.id} e={e} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}

export function WorkoutPlanCard({ enabled }: { enabled: boolean }) {
  const query = useWorkout(enabled);
  const generate = useGenerateWorkout();
  const plan = query.data?.plan ?? null;

  const [editingDay, setEditingDay] = useState<string | null>(null);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const regenerate = () => {
    // Only interrupt when there is actually something to lose.
    if (plan?.isCustomized && !confirmRegenerate) {
      setConfirmRegenerate(true);
      return;
    }
    setConfirmRegenerate(false);
    generate.mutate();
  };

  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
      <div className="flex items-center justify-between mb-4 gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Workout Plan</h2>
          {plan && (
            <p className="text-sm text-gray-500">
              {plan.name}
              {plan.isCustomized && (
                <span className="ml-2 text-xs text-brand font-medium">· customised</span>
              )}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {plan && (
            <button
              onClick={() => {
                setEditingSchedule((s) => !s);
                setEditingDay(null);
              }}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              {editingSchedule ? 'Close' : 'Edit schedule'}
            </button>
          )}
          <button
            onClick={regenerate}
            disabled={generate.isPending}
            className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {generate.isPending ? 'Generating…' : plan ? 'Regenerate' : 'Generate plan'}
          </button>
        </div>
      </div>

      {confirmRegenerate && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 mb-4">
          <p className="text-sm font-semibold text-amber-900">Regenerate workout plan?</p>
          <p className="text-sm text-amber-800 mt-1">
            You have customised this plan. Regenerating builds a fresh one from your profile and
            discards every edit you have made to the schedule and to individual sessions.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={regenerate}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Regenerate anyway
            </button>
            <button
              onClick={() => setConfirmRegenerate(false)}
              className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {generate.isError && (
        <p className="text-sm text-red-600 mb-3">{errorMessage(generate.error)}</p>
      )}

      {query.isLoading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : !plan ? (
        <p className="text-sm text-gray-500">
          Generate a weekly plan tailored to your training days.
        </p>
      ) : (
        <>
          {editingSchedule && (
            <ScheduleEditor plan={plan} onClose={() => setEditingSchedule(false)} />
          )}
          <div className="space-y-2">
            {plan.workouts.map((w) => (
              <DayRow key={w.id} w={w} editingDay={editingDay} setEditingDay={setEditingDay} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
