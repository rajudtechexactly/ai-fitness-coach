import { useState } from 'react';
import {
  ExercisePhase,
  type ExerciseDto,
  type ExerciseInput,
  type ExerciseLibraryResponse,
  type LibraryExerciseDto,
  type WorkoutDto,
} from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useUpdateDayExercises } from './useWorkout';

/**
 * Edit one day's session.
 *
 * The whole day is edited locally and saved in one request. That mirrors the
 * API (a day is replaced wholesale) and means a user can rearrange freely and
 * still back out with Cancel without having half-applied their changes.
 */

const PHASE_META: Record<ExercisePhase, { title: string; blurb: string }> = {
  WARMUP: {
    title: 'Warm-up',
    blurb: 'Dynamic stretching and movement prep. Raises temperature and rehearses the patterns.',
  },
  MAIN: { title: 'Main work', blurb: 'The training itself, heaviest compounds first.' },
  COOLDOWN: {
    title: 'Cool-down',
    blurb: 'Static stretching, held while the muscle is warm. Only ever after training.',
  },
};

const PHASES: ExercisePhase[] = [ExercisePhase.WARMUP, ExercisePhase.MAIN, ExercisePhase.COOLDOWN];

const toInput = (e: ExerciseDto): ExerciseInput => ({
  phase: e.phase,
  name: e.name,
  sets: e.sets,
  reps: e.reps,
  restSeconds: e.restSeconds,
  notes: e.notes,
});

const fromLibrary = (e: LibraryExerciseDto, phase: ExercisePhase): ExerciseInput => ({
  phase,
  name: e.name,
  sets: e.sets,
  reps: e.reps,
  restSeconds: e.restSeconds,
  notes: e.notes,
});

const input = 'rounded-lg border border-gray-300 px-2 py-1 text-sm focus:border-brand focus:ring-brand';

export function DayEditor({
  workout,
  library,
  onClose,
}: {
  workout: WorkoutDto;
  library: ExerciseLibraryResponse | undefined;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ExerciseInput[]>(workout.exercises.map(toInput));
  const save = useUpdateDayExercises();

  const optionsFor = (phase: ExercisePhase): LibraryExerciseDto[] => {
    if (!library) return [];
    const source =
      phase === ExercisePhase.WARMUP
        ? library.warmups
        : phase === ExercisePhase.COOLDOWN
          ? library.cooldowns
          : library.library;
    return source[workout.type] ?? [];
  };

  /** Indices are per-phase in the UI but the draft is one flat list. */
  const indicesOf = (phase: ExercisePhase) =>
    draft.map((e, i) => ({ e, i })).filter((x) => x.e.phase === phase);

  const update = (index: number, patch: Partial<ExerciseInput>) =>
    setDraft((d) => d.map((e, i) => (i === index ? { ...e, ...patch } : e)));

  const remove = (index: number) => setDraft((d) => d.filter((_, i) => i !== index));

  const add = (phase: ExercisePhase, exercise: ExerciseInput) =>
    setDraft((d) => [...d, { ...exercise, phase }]);

  /** Move within a phase; the flat list keeps phases contiguous after save. */
  const move = (index: number, direction: -1 | 1) => {
    setDraft((d) => {
      const sameePhase = d
        .map((e, i) => ({ e, i }))
        .filter((x) => x.e.phase === d[index]!.phase);
      const position = sameePhase.findIndex((x) => x.i === index);
      const target = sameePhase[position + direction];
      if (!target) return d;
      const next = [...d];
      [next[index], next[target.i]] = [next[target.i]!, next[index]!];
      return next;
    });
  };

  const mainCount = draft.filter((e) => e.phase === ExercisePhase.MAIN).length;

  return (
    <div className="px-4 pb-4 pt-2 bg-gray-50/60 border-t border-gray-100">
      {PHASES.map((phase) => {
        const rows = indicesOf(phase);
        const options = optionsFor(phase);
        return (
          <div key={phase} className="mb-4">
            <div className="mb-1">
              <h4 className="text-xs font-bold uppercase tracking-wide text-gray-500">
                {PHASE_META[phase].title}
              </h4>
              <p className="text-[11px] text-gray-400">{PHASE_META[phase].blurb}</p>
            </div>

            {rows.length === 0 && (
              <p className="text-xs text-gray-400 italic py-1">Nothing here yet.</p>
            )}

            <div className="space-y-2">
              {rows.map(({ e, i }, position) => (
                <div key={i} className="rounded-lg bg-white border border-gray-200 p-2">
                  <div className="flex items-center gap-2">
                    {/* Swap: replacing from the library keeps its sets/reps. */}
                    <select
                      value={options.some((o) => o.name === e.name) ? e.name : '__custom'}
                      onChange={(ev) => {
                        const picked = options.find((o) => o.name === ev.target.value);
                        if (picked) update(i, fromLibrary(picked, phase));
                      }}
                      className={`${input} flex-1 min-w-0`}
                    >
                      {!options.some((o) => o.name === e.name) && (
                        <option value="__custom">{e.name} (custom)</option>
                      )}
                      {options.map((o) => (
                        <option key={o.name} value={o.name}>
                          {o.name}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => move(i, -1)}
                      disabled={position === 0}
                      title="Move up"
                      className="px-1.5 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => move(i, 1)}
                      disabled={position === rows.length - 1}
                      title="Move down"
                      className="px-1.5 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => remove(i)}
                      title="Remove"
                      className="px-1.5 text-gray-400 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <label className="flex items-center gap-1">
                      sets
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={e.sets}
                        onChange={(ev) => update(i, { sets: Number(ev.target.value) })}
                        className={`${input} w-14`}
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      reps
                      <input
                        value={e.reps}
                        onChange={(ev) => update(i, { reps: ev.target.value })}
                        placeholder="8-10"
                        className={`${input} w-24`}
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      rest
                      <input
                        type="number"
                        min={0}
                        max={600}
                        value={e.restSeconds}
                        onChange={(ev) => update(i, { restSeconds: Number(ev.target.value) })}
                        className={`${input} w-16`}
                      />
                      s
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <AddExercise
              options={options}
              onAddLibrary={(picked) => add(phase, fromLibrary(picked, phase))}
              onAddCustom={(name) =>
                add(phase, {
                  phase,
                  name,
                  sets: phase === ExercisePhase.MAIN ? 3 : 1,
                  reps: phase === ExercisePhase.MAIN ? '8-10' : '30 s',
                  restSeconds: phase === ExercisePhase.MAIN ? 90 : 0,
                  notes: null,
                })
              }
            />
          </div>
        );
      })}

      {mainCount > 12 && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
          {mainCount} main exercises is more than a productive session. Remove a few to save.
        </p>
      )}
      {save.isError && <p className="text-sm text-red-600 mb-2">{errorMessage(save.error)}</p>}

      <div className="flex items-center gap-2">
        <button
          onClick={() =>
            save.mutate(
              { day: workout.dayOfWeek, input: { exercises: draft } },
              { onSuccess: onClose },
            )
          }
          disabled={save.isPending || mainCount > 12}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {save.isPending ? 'Saving…' : 'Save session'}
        </button>
        <button
          onClick={onClose}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100"
        >
          Cancel
        </button>
        {draft.length === 0 && (
          <span className="text-xs text-gray-400">Saving an empty session makes it a rest day.</span>
        )}
      </div>
    </div>
  );
}

function AddExercise({
  options,
  onAddLibrary,
  onAddCustom,
}: {
  options: LibraryExerciseDto[];
  onAddLibrary: (e: LibraryExerciseDto) => void;
  onAddCustom: (name: string) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const [name, setName] = useState('');

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <select
        value=""
        onChange={(e) => {
          const picked = options.find((o) => o.name === e.target.value);
          if (picked) onAddLibrary(picked);
        }}
        className={`${input} text-gray-600`}
      >
        <option value="">+ Add from library…</option>
        {options.map((o) => (
          <option key={o.name} value={o.name}>
            {o.name}
          </option>
        ))}
      </select>

      {customOpen ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onAddCustom(name.trim());
            setName('');
            setCustomOpen(false);
          }}
          className="flex items-center gap-1"
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Exercise name"
            maxLength={80}
            className={`${input} w-44`}
          />
          <button type="submit" className="text-sm font-medium text-brand hover:underline">
            Add
          </button>
          <button
            type="button"
            onClick={() => setCustomOpen(false)}
            className="text-sm text-gray-400 hover:text-gray-600"
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          onClick={() => setCustomOpen(true)}
          className="text-sm font-medium text-brand hover:underline"
        >
          + Add custom
        </button>
      )}
    </div>
  );
}
