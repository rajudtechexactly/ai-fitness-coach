import { useState } from 'react';
import type { AssessmentDto } from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useAssessment, useRunAssessment } from './useAssessment';

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</div>
      <div className="mt-1 text-xl font-bold text-gray-900">{value}</div>
      {sub && <div className="text-xs text-gray-500">{sub}</div>}
    </div>
  );
}

function Results({ a }: { a: AssessmentDto }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <Stat label="BMI" value={`${a.bmi}`} sub={a.bmiCategory} />
      <Stat label="BMR" value={`${a.bmr}`} sub="kcal at rest" />
      <Stat label="TDEE" value={`${a.tdee}`} sub="kcal to maintain" />
      <Stat label="Target" value={`${a.dailyCalories}`} sub="kcal/day" />
      <Stat label="Protein" value={`${a.proteinTargetG}g`} />
      <Stat label="Fat" value={`${a.fatTargetG}g`} />
      <Stat label="Carbs" value={`${a.carbTargetG}g`} />
      <Stat label="Activity" value={a.activityLevel.replace('_', ' ').toLowerCase()} />
    </div>
  );
}

export function AssessmentCard({ enabled }: { enabled: boolean }) {
  const query = useAssessment(enabled);
  const run = useRunAssessment();
  const [showWhy, setShowWhy] = useState(false);

  const assessment = query.data?.assessment ?? null;
  const explanation = query.data?.explanation ?? [];

  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Fitness Assessment</h2>
        <button
          onClick={() => run.mutate()}
          disabled={run.isPending}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {run.isPending ? 'Calculating…' : assessment ? 'Recalculate' : 'Run assessment'}
        </button>
      </div>

      {run.isError && <p className="text-sm text-red-600 mb-3">{errorMessage(run.error)}</p>}

      {query.isLoading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : !assessment ? (
        <p className="text-sm text-gray-500">
          Run your assessment to see your BMI, calorie and macro targets.
        </p>
      ) : (
        <>
          <Results a={assessment} />

          <button
            onClick={() => setShowWhy((s) => !s)}
            className="mt-4 text-sm font-medium text-brand hover:underline"
          >
            {showWhy ? 'Hide explanations' : 'What do these numbers mean?'}
          </button>

          {showWhy && (
            <ul className="mt-3 space-y-3">
              {explanation.map((e) => (
                <li key={e.metric} className="text-sm">
                  <span className="font-semibold text-gray-800">
                    {e.metric}: {e.value}
                  </span>
                  <p className="text-gray-500">{e.explanation}</p>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-xs text-gray-400">
            Calculated {new Date(assessment.createdAt).toLocaleString()}
          </p>
        </>
      )}
    </div>
  );
}
