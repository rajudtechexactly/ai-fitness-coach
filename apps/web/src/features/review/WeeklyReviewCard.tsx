import type { Recommendation, WeeklyReviewDto } from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useGenerateReview, useReview } from './useReview';

const toneStyle: Record<Recommendation['tone'], string> = {
  positive: 'border-green-200 bg-green-50',
  improve: 'border-amber-200 bg-amber-50',
  neutral: 'border-gray-200 bg-gray-50',
};

const toneIcon: Record<Recommendation['tone'], string> = {
  positive: '✅',
  improve: '↗',
  neutral: 'ℹ',
};

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2">
      <div className="text-[10px] font-medium uppercase tracking-wide text-gray-400">{label}</div>
      <div className="text-sm font-bold text-gray-900">{value}</div>
    </div>
  );
}

function ReviewBody({ review }: { review: WeeklyReviewDto }) {
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        <StatChip label="Weight Δ" value={review.weightChangeKg !== null ? `${review.weightChangeKg > 0 ? '+' : ''}${review.weightChangeKg} kg` : '—'} />
        <StatChip label="Consistency" value={review.workoutConsistencyPct !== null ? `${review.workoutConsistencyPct}%` : '—'} />
        <StatChip label="Avg Protein" value={review.avgProteinG !== null ? `${review.avgProteinG} g` : '—'} />
        <StatChip label="Avg Sleep" value={review.avgSleepHours !== null ? `${review.avgSleepHours} h` : '—'} />
      </div>

      <div className="rounded-xl bg-brand/5 border border-brand/10 p-4 mb-4">
        <p className="text-sm leading-relaxed text-gray-700">{review.reportText}</p>
        {/* Be transparent about what wrote this. The stats above are always
            computed by us; only this narrative can be AI-written. */}
        <p className="mt-2 text-[11px] text-gray-400">
          {review.generatedBy === 'AI'
            ? 'Written by your AI coach. The numbers above are calculated from your check-ins.'
            : 'Auto-generated summary.'}
        </p>
      </div>

      {review.recommendations.length > 0 && (
        <ul className="space-y-2">
          {review.recommendations.map((r, i) => (
            <li key={i} className={`flex gap-3 rounded-xl border p-3 ${toneStyle[r.tone]}`}>
              <span className="text-sm">{toneIcon[r.tone]}</span>
              <div>
                <div className="text-sm font-semibold text-gray-800">{r.title}</div>
                <div className="text-sm text-gray-600">{r.detail}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function WeeklyReviewCard({ enabled }: { enabled: boolean }) {
  const query = useReview(enabled);
  const generate = useGenerateReview();
  const review = query.data?.review ?? null;

  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Weekly Review</h2>
          {review && (
            <p className="text-sm text-gray-500">
              {review.weekStartDate} → {review.weekEndDate} · {review.daysCheckedIn}/7 days logged
            </p>
          )}
        </div>
        <button
          onClick={() => generate.mutate()}
          disabled={generate.isPending}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {generate.isPending ? 'Analyzing…' : review ? 'Refresh review' : 'Generate review'}
        </button>
      </div>

      {generate.isError && <p className="text-sm text-red-600 mb-3">{errorMessage(generate.error)}</p>}

      {query.isLoading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : !review ? (
        <p className="text-sm text-gray-500">
          Generate a coaching report from this week's check-ins.
        </p>
      ) : (
        <ReviewBody review={review} />
      )}
    </div>
  );
}
