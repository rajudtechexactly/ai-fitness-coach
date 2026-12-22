import { useState } from 'react';
import type { DietPlanDto, MealDto } from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useDiet, useGenerateDiet } from './useDiet';

function MacroBar({ label, actual, target, unit }: { label: string; actual: number; target: number; unit: string }) {
  const pct = target > 0 ? Math.min(120, Math.round((actual / target) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>{label}</span>
        <span>
          {actual}/{target}{unit}
        </span>
      </div>
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full bg-brand" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  );
}

function Meal({ m }: { m: MealDto }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-100 rounded-xl overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50">
        <div className="text-left">
          <div className="text-xs font-semibold uppercase tracking-wide text-brand">{m.type}</div>
          <div className="text-sm font-medium text-gray-800">{m.name}</div>
        </div>
        <div className="text-right text-xs text-gray-500">
          <div>{m.totalCalories} kcal · P{m.totalProteinG}g</div>
          <div>₹{m.estimatedCostInr} {open ? '▲' : '▼'}</div>
        </div>
      </button>
      {open && (
        <table className="w-full text-sm px-4 pb-3">
          <tbody className="divide-y divide-gray-50">
            {m.items.map((it) => (
              <tr key={it.id} className="text-gray-600">
                <td className="py-1.5 pl-4">{it.quantityGrams}g {it.name}</td>
                <td className="py-1.5 text-right">{it.calories} kcal</td>
                <td className="py-1.5 text-right">P{it.proteinG}g</td>
                <td className="py-1.5 pr-4 text-right">₹{it.costInr}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function PlanView({ plan, budget, withinBudget }: { plan: DietPlanDto; budget: number | null; withinBudget: boolean }) {
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <MacroBar label="Calories" actual={plan.totalCalories} target={plan.targetCalories} unit="" />
        <MacroBar label="Protein" actual={plan.totalProteinG} target={plan.targetProteinG} unit="g" />
        <MacroBar label="Carbs" actual={plan.totalCarbsG} target={plan.targetCarbsG} unit="g" />
        <MacroBar label="Fat" actual={plan.totalFatG} target={plan.targetFatG} unit="g" />
      </div>

      <div className={`mb-4 rounded-lg px-4 py-2 text-sm ${withinBudget ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
        Estimated cost <strong>₹{plan.estimatedDailyCostInr}/day</strong>
        {budget !== null && ` · budget ₹${budget}/day`}
        {budget !== null && (withinBudget ? ' · within budget ✓' : ' · over budget')}
      </div>

      <div className="space-y-2">
        {plan.meals.map((m) => (
          <Meal key={m.id} m={m} />
        ))}
      </div>
    </>
  );
}

export function DietPlanCard({ enabled }: { enabled: boolean }) {
  const query = useDiet(enabled);
  const generate = useGenerateDiet();
  const data = query.data;
  const plan = data?.plan ?? null;

  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Diet Plan</h2>
          {plan && <p className="text-sm text-gray-500">{plan.name}</p>}
        </div>
        <button
          onClick={() => generate.mutate()}
          disabled={generate.isPending}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {generate.isPending ? 'Composing…' : plan ? 'Regenerate' : 'Generate plan'}
        </button>
      </div>

      {generate.isError && <p className="text-sm text-red-600 mb-3">{errorMessage(generate.error)}</p>}

      {query.isLoading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : !plan ? (
        <p className="text-sm text-gray-500">
          Generate affordable Bengali meals that hit your macro targets. Requires a completed
          assessment.
        </p>
      ) : (
        <PlanView plan={plan} budget={data!.budgetPerDayInr} withinBudget={data!.withinBudget} />
      )}
    </div>
  );
}
