import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ProgressSummary } from '@fitness/shared';

/**
 * The only module that imports Recharts.
 *
 * Recharts is ~5 MB installed and dominated the bundle. Isolating it here lets
 * Vite emit it as a separate chunk that ProgressCard loads lazily, so the charts
 * cost nothing until a user actually has a dashboard to look at.
 *
 * Everything else in ProgressCard - stats, measurements, the entry form - stays
 * eagerly loaded, because those render immediately and are the parts a user sees
 * first.
 */

const BRAND = '#16a34a';
const AXIS = '#9ca3af';

function WeightChart({ summary }: { summary: ProgressSummary }) {
  if (summary.weightSeries.length < 2) {
    return <p className="text-sm text-gray-400">Log weight on 2+ days to see your trend.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={summary.weightSeries} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: AXIS }}
          tickFormatter={(d) => (d as string).slice(5)}
        />
        <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 11, fill: AXIS }} />
        <Tooltip />
        <Line
          type="monotone"
          dataKey="value"
          name="Weight (kg)"
          stroke={BRAND}
          strokeWidth={2}
          dot={{ r: 3 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function ProteinChart({ summary }: { summary: ProgressSummary }) {
  if (summary.proteinSeries.length < 2) return null;
  const target = summary.stats.proteinTargetG;
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700 mb-2">Protein intake</h3>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={summary.proteinSeries} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: AXIS }}
            tickFormatter={(d) => (d as string).slice(5)}
          />
          <YAxis tick={{ fontSize: 11, fill: AXIS }} />
          <Tooltip />
          {target && (
            <ReferenceLine
              y={target}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{
                value: `target ${target}g`,
                fontSize: 10,
                fill: '#f59e0b',
                position: 'insideTopRight',
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="value"
            name="Protein (g)"
            stroke={BRAND}
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Default export so it can be consumed directly by React.lazy. */
export default function ProgressCharts({ summary }: { summary: ProgressSummary }) {
  return (
    <>
      <WeightChart summary={summary} />
      <ProteinChart summary={summary} />
    </>
  );
}
