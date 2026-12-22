import type { RecommendationItemDto } from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useRecommendations } from './useRecommendations';

const toneStyle: Record<RecommendationItemDto['tone'], string> = {
  positive: 'border-green-200 bg-green-50',
  improve: 'border-amber-200 bg-amber-50',
  neutral: 'border-gray-200 bg-gray-50',
};

const toneIcon: Record<RecommendationItemDto['tone'], string> = {
  positive: '✅',
  improve: '↗',
  neutral: 'ℹ',
};

const categoryLabel: Record<RecommendationItemDto['category'], string> = {
  LOGGING: 'Tracking',
  NUTRITION: 'Nutrition',
  TRAINING: 'Training',
  RECOVERY: 'Recovery',
  BUDGET: 'Budget',
};

export function RecommendationsCard() {
  const { data, isLoading, error } = useRecommendations();

  return (
    <section className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
      <header className="mb-4">
        <h2 className="text-base font-bold text-gray-900">What to focus on</h2>
        {data && (
          <p className="text-xs text-gray-400">
            Based on your last {data.windowDays} days ({data.daysLogged} logged)
          </p>
        )}
      </header>

      {isLoading && <p className="text-sm text-gray-400">Analysing your data...</p>}
      {error && <p className="text-sm text-red-600">{errorMessage(error)}</p>}

      {data && (
        <>
          <div className="rounded-xl bg-brand/5 border border-brand/10 p-4 mb-4">
            <p className="text-sm leading-relaxed text-gray-700">{data.focusNote}</p>
          </div>

          {data.items.length === 0 ? (
            <p className="text-sm text-gray-500">
              Nothing needs changing right now. Keep logging and stay consistent.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.items.map((item) => (
                <li
                  key={item.code}
                  className={`flex gap-3 rounded-xl border p-3 ${toneStyle[item.tone]}`}
                >
                  <span className="text-sm">{toneIcon[item.tone]}</span>
                  <div>
                    <div className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                      {categoryLabel[item.category]}
                    </div>
                    <div className="text-sm font-semibold text-gray-800">{item.title}</div>
                    <p className="text-sm text-gray-600">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* The items are always computed from the user's own data; only the
              note above can be AI-written. Worth being explicit about. */}
          <p className="mt-3 text-[11px] text-gray-400">
            Recommendations are calculated from your check-ins and plans.
            {data.noteGeneratedBy === 'AI' && ' The summary above was written by your AI coach.'}
          </p>
        </>
      )}
    </section>
  );
}
