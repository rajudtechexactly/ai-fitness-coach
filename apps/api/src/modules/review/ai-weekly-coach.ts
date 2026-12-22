import type { Goal } from '@fitness/shared';
import { logger } from '../../lib/logger.js';
import { getLlmProvider, isProviderConfigured } from '../../ai/provider/index.js';
import { weeklyReviewPrompt } from '../../ai/prompts/index.js';
import type { WeekStats } from './weekly-analyzer.js';
import { coachWeek, type CoachContext, type CoachedReview } from './weekly-coach.js';
import { describeViolations, verifyNumbers } from './number-guard.js';

/**
 * The AI weekly coach - the Phase-3 replacement for the rule-based narrative,
 * slotted into the seam deliberately built in M12.
 *
 * It consumes the SAME WeekStats the deterministic analyzer produced and emits
 * only text. The numbers are never recomputed here.
 *
 * Pipeline: generate -> validate -> retry once -> fall back to the rule-based
 * coach. Modelled as explicit code rather than a LangGraph graph: this is a
 * linear flow with a single branch, and a graph would add a dependency and
 * indirection without adding capability. Revisit if the flow ever needs genuine
 * concurrency or cycles.
 */

export type ReviewSource = 'AI' | 'RULES';

export interface CoachedReviewResult extends CoachedReview {
  /** Which path produced the narrative - persisted so results stay traceable. */
  generatedBy: ReviewSource;
  promptVersion: number | null;
}

/** Every figure the narrative is permitted to state. */
function allowedNumbers(stats: WeekStats, ctx: CoachContext): Array<number | null> {
  return [
    stats.daysCheckedIn,
    stats.workoutsCompleted,
    stats.workoutConsistencyPct,
    stats.startWeightKg,
    stats.endWeightKg,
    stats.weightChangeKg,
    stats.avgProteinG,
    stats.avgSleepHours,
    ctx.proteinTargetG,
    // The protein shortfall is the one derived figure the prompt invites, so it
    // is allowed explicitly rather than left to be flagged as an invention.
    ctx.proteinTargetG !== null && stats.avgProteinG !== null
      ? Math.round(ctx.proteinTargetG - stats.avgProteinG)
      : null,
  ];
}

/** Everything the guard must check: the narrative plus every recommendation. */
function narrativeText(review: CoachedReview): string {
  return [
    review.reportText,
    ...review.recommendations.flatMap((r) => [r.title, r.detail]),
  ].join(' ');
}

export async function coachWeekWithAi(
  stats: WeekStats,
  ctx: CoachContext,
): Promise<CoachedReviewResult> {
  const fallback = (): CoachedReviewResult => ({
    ...coachWeek(stats, ctx),
    generatedBy: 'RULES',
    promptVersion: null,
  });

  if (!isProviderConfigured()) {
    logger.info('LLM not configured; using rule-based weekly coach');
    return fallback();
  }

  // With no check-ins there is nothing to narrate and nothing to spend tokens on.
  if (stats.daysCheckedIn === 0) return fallback();

  const allowed = allowedNumbers(stats, ctx);
  const input = {
    goal: ctx.goal as Goal,
    proteinTargetG: ctx.proteinTargetG,
    weekStartDate: stats.weekStartDate,
    weekEndDate: stats.weekEndDate,
    daysCheckedIn: stats.daysCheckedIn,
    workoutsCompleted: stats.workoutsCompleted,
    workoutConsistencyPct: stats.workoutConsistencyPct,
    weightChangeKg: stats.weightChangeKg,
    avgProteinG: stats.avgProteinG,
    avgSleepHours: stats.avgSleepHours,
  };

  try {
    const provider = await getLlmProvider();
    const rendered = weeklyReviewPrompt.render(input);
    // Request-scoped: module-level state here would leak one user's validation
    // failures into another user's concurrent retry.
    let lastViolations: number[] = [];

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const draft = await provider.generateStructured({
        system: rendered.system,
        // On the retry, append the specific numbers that failed validation.
        prompt:
          attempt === 0 || lastViolations.length === 0
            ? rendered.prompt
            : `${rendered.prompt}\n\n${describeViolations(lastViolations)}`,
        schema: weeklyReviewPrompt.outputSchema,
      });

      const check = verifyNumbers(narrativeText(draft), allowed);
      if (check.ok) {
        return {
          reportText: draft.reportText,
          recommendations: draft.recommendations,
          generatedBy: 'AI',
          promptVersion: rendered.templateVersion,
        };
      }

      lastViolations = check.violations;
      logger.warn(
        { attempt: attempt + 1, violations: check.violations },
        'AI weekly review stated numbers not present in the computed stats',
      );
    }

    // Two drafts both invented numbers. A wrong number in a coaching report is
    // worse than plainer prose, so hand back to the deterministic coach.
    logger.error(
      { violations: lastViolations },
      'AI weekly review failed number validation twice; falling back to rules',
    );
    return fallback();
  } catch (err) {
    // Quota, timeout, or provider outage - the user still gets their review.
    logger.error({ err }, 'AI weekly review generation failed; falling back to rules');
    return fallback();
  }
}
