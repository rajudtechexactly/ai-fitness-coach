import { Suspense, lazy, useState } from 'react';
import type { ProgressStats, ProgressSummary } from '@fitness/shared';

/**
 * Charts are loaded on demand. Recharts is by far the heaviest dependency in the
 * app, and it is only needed once a user has enough logged data to plot - so it
 * should not be part of the initial download.
 */
const ProgressCharts = lazy(() => import('./ProgressCharts'));
import { errorMessage } from '../auth/useAuth';
import { useProgressSummary, useSaveProgressEntry } from './useProgress';

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  const color = tone === 'good' ? 'text-green-600' : tone === 'bad' ? 'text-red-600' : 'text-gray-900';
  return (
    <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</div>
      <div className={`mt-1 text-xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

function StatRow({ stats }: { stats: ProgressStats }) {
  const change = stats.weightChangeKg;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      <Stat label="Current Weight" value={stats.currentWeightKg !== null ? `${stats.currentWeightKg} kg` : '—'} />
      <Stat
        label="Weight Change"
        value={change !== null ? `${change > 0 ? '+' : ''}${change} kg` : '—'}
        tone={change === null ? undefined : change <= 0 ? 'good' : 'bad'}
      />
      <Stat label="Consistency" value={`${stats.workoutConsistencyPct}%`} />
      <Stat
        label="Avg Protein"
        value={stats.avgProteinG !== null ? `${stats.avgProteinG}${stats.proteinTargetG ? `/${stats.proteinTargetG}` : ''} g` : '—'}
      />
    </div>
  );
}

function Measurements({ summary }: { summary: ProgressSummary }) {
  const m = summary.latestMeasurements;
  const c = summary.measurementChanges;
  if (!m) return null;
  const rows: Array<[string, number | null, number | null, boolean]> = [
    ['Waist', m.waistCm, c?.waistCm ?? null, true],
    ['Chest', m.chestCm, c?.chestCm ?? null, false],
    ['Arms', m.armsCm, c?.armsCm ?? null, false],
  ];
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700 mb-2">Body measurements (cm)</h3>
      <div className="grid grid-cols-3 gap-3">
        {rows.map(([label, val, chg, lowerIsGood]) => (
          <div key={label} className="rounded-xl bg-gray-50 border border-gray-100 p-3">
            <div className="text-xs text-gray-400">{label}</div>
            <div className="text-lg font-bold text-gray-900">{val ?? '—'}</div>
            {chg !== null && chg !== 0 && (
              <div className={`text-xs ${(chg < 0) === lowerIsGood ? 'text-green-600' : 'text-gray-500'}`}>
                {chg > 0 ? '+' : ''}{chg} cm
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function MeasurementForm() {
  const save = useSaveProgressEntry();
  const [f, setF] = useState({ weightKg: '', waistCm: '', chestCm: '', armsCm: '' });
  const numOrUndef = (s: string) => (s.trim() === '' ? undefined : Number(s));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate(
      {
        weightKg: numOrUndef(f.weightKg),
        waistCm: numOrUndef(f.waistCm),
        chestCm: numOrUndef(f.chestCm),
        armsCm: numOrUndef(f.armsCm),
      },
      { onSuccess: () => setF({ weightKg: '', waistCm: '', chestCm: '', armsCm: '' }) },
    );
  };

  const cls = 'mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-brand focus:ring-brand';
  return (
    <form onSubmit={onSubmit} className="border-t border-gray-100 pt-4">
      <h3 className="text-sm font-semibold text-gray-700 mb-2">Log measurements (today)</h3>
      <div className="grid grid-cols-4 gap-2">
        {(['weightKg', 'waistCm', 'chestCm', 'armsCm'] as const).map((k) => (
          <label key={k} className="block">
            <span className="text-xs text-gray-500">{k.replace(/([A-Z])/g, ' $1').replace('Cm', ' (cm)').replace('Kg', ' (kg)')}</span>
            <input type="number" step="0.1" value={f[k]} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))} className={cls} />
          </label>
        ))}
      </div>
      {save.isError && <p className="text-sm text-red-600 mt-2">{errorMessage(save.error)}</p>}
      <button type="submit" disabled={save.isPending} className="mt-3 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
        {save.isPending ? 'Saving…' : 'Save measurements'}
      </button>
    </form>
  );
}

export function ProgressCard({ enabled }: { enabled: boolean }) {
  const query = useProgressSummary(enabled, 60);
  const summary = query.data?.summary;

  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8 space-y-6">
      <h2 className="text-lg font-semibold text-gray-900">Progress</h2>

      {query.isLoading || !summary ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : summary.stats.daysTracked === 0 && summary.weightSeries.length === 0 ? (
        <p className="text-sm text-gray-500">Check in daily and log measurements to see your trends.</p>
      ) : (
        <>
          <StatRow stats={summary.stats} />
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Weight trend</h3>
            {/* Reserve the chart's height so the page does not jump when the
                lazy chunk arrives. */}
            <Suspense
              fallback={<div className="h-[200px] animate-pulse rounded-lg bg-gray-50" />}
            >
              <ProgressCharts summary={summary} />
            </Suspense>
          </div>
          <Measurements summary={summary} />
        </>
      )}

      <MeasurementForm />
    </div>
  );
}
