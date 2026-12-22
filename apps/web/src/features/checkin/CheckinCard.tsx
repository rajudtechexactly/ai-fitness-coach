import { useEffect, useState } from 'react';
import type { CheckinInput } from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useCheckinHistory, useSaveCheckin, useTodayCheckin } from './useCheckin';

type FormState = {
  workoutCompleted: boolean;
  weightKg: string;
  waterLiters: string;
  proteinG: string;
  calories: string;
  sleepHours: string;
  energyLevel: string;
  note: string;
};

const EMPTY: FormState = {
  workoutCompleted: false,
  weightKg: '', waterLiters: '', proteinG: '', calories: '', sleepHours: '', energyLevel: '3', note: '',
};

const numOrUndef = (s: string): number | undefined => (s.trim() === '' ? undefined : Number(s));

export function CheckinCard({ enabled }: { enabled: boolean }) {
  const today = useTodayCheckin(enabled);
  const history = useCheckinHistory(enabled, 14);
  const save = useSaveCheckin();
  const [form, setForm] = useState<FormState>(EMPTY);

  // Prefill from today's existing check-in once loaded.
  const existing = today.data?.checkin ?? null;
  useEffect(() => {
    if (existing) {
      setForm({
        workoutCompleted: existing.workoutCompleted,
        weightKg: existing.weightKg?.toString() ?? '',
        waterLiters: existing.waterLiters?.toString() ?? '',
        proteinG: existing.proteinG?.toString() ?? '',
        calories: existing.calories?.toString() ?? '',
        sleepHours: existing.sleepHours?.toString() ?? '',
        energyLevel: existing.energyLevel?.toString() ?? '3',
        note: existing.note ?? '',
      });
    }
  }, [existing]);

  const set = (k: keyof FormState, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: CheckinInput = {
      workoutCompleted: form.workoutCompleted,
      weightKg: numOrUndef(form.weightKg),
      waterLiters: numOrUndef(form.waterLiters),
      proteinG: numOrUndef(form.proteinG),
      calories: numOrUndef(form.calories),
      sleepHours: numOrUndef(form.sleepHours),
      energyLevel: numOrUndef(form.energyLevel),
      note: form.note.trim() || undefined,
    };
    save.mutate(input);
  };

  const inputCls =
    'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:ring-brand';

  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Daily Check-in</h2>
          <p className="text-sm text-gray-500">
            {existing ? 'Updating today’s check-in' : 'How did today go?'}
          </p>
        </div>
        {/* Last 14 days streak dots */}
        <div className="flex gap-1">
          {(history.data?.checkins ?? [])
            .slice()
            .reverse()
            .map((c) => (
              <span
                key={c.id}
                title={`${c.date}: ${c.workoutCompleted ? 'workout' : 'rest'}`}
                className={`h-2.5 w-2.5 rounded-full ${c.workoutCompleted ? 'bg-brand' : 'bg-gray-200'}`}
              />
            ))}
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.workoutCompleted}
            onChange={(e) => set('workoutCompleted', e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand"
          />
          <span className="text-sm font-medium text-gray-700">I completed my workout today</span>
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Field label="Weight (kg)"><input type="number" step="0.1" value={form.weightKg} onChange={(e) => set('weightKg', e.target.value)} className={inputCls} /></Field>
          <Field label="Water (L)"><input type="number" step="0.1" value={form.waterLiters} onChange={(e) => set('waterLiters', e.target.value)} className={inputCls} /></Field>
          <Field label="Protein (g)"><input type="number" value={form.proteinG} onChange={(e) => set('proteinG', e.target.value)} className={inputCls} /></Field>
          <Field label="Calories"><input type="number" value={form.calories} onChange={(e) => set('calories', e.target.value)} className={inputCls} /></Field>
          <Field label="Sleep (h)"><input type="number" step="0.5" value={form.sleepHours} onChange={(e) => set('sleepHours', e.target.value)} className={inputCls} /></Field>
          <Field label="Energy (1-5)">
            <select value={form.energyLevel} onChange={(e) => set('energyLevel', e.target.value)} className={inputCls}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Note">
          <input type="text" value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="Anything worth remembering?" className={inputCls} />
        </Field>

        {save.isError && <p className="text-sm text-red-600">{errorMessage(save.error)}</p>}
        {save.isSuccess && <p className="text-sm text-green-600">Check-in saved.</p>}

        <button type="submit" disabled={save.isPending}
          className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {save.isPending ? 'Saving…' : existing ? 'Update check-in' : 'Save check-in'}
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-gray-600">{label}</span>
      {children}
    </label>
  );
}
