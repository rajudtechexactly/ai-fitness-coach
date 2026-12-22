import type { Goal, RecommendationsResponse } from '@fitness/shared';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import { getLlmProvider, isProviderConfigured } from '../../ai/provider/index.js';
import { focusNotePrompt, runStructuredPrompt } from '../../ai/prompts/index.js';
import { verifyNumbers } from '../review/number-guard.js';
import { profileRepository } from '../profile/profile.repository.js';
import { progressService } from '../progress/progress.service.js';
import { dietService } from '../diet/diet.service.js';
import {
  detectSignals,
  summarizeSignals,
  type RecommendationInput,
  type Signal,
} from './signal-detectors.js';

/** Long enough to see a real trend, short enough to reflect current behaviour. */
const WINDOW_DAYS = 14;

/**
 * How long the dashboard will wait for the AI focus note.
 *
 * This endpoint loads on every dashboard view, and the note is decoration: the
 * recommendations themselves are computed deterministically and are the actual
 * substance. Blocking the whole card on a generation measured at 15s locally is
 * the wrong trade, so a slow model simply loses the race and the user gets the
 * rule-based note instantly.
 */
const FOCUS_NOTE_TIMEOUT_MS = 2_500;

export const recommendationService = {
  /**
   * Proactive recommendations across nutrition, training, recovery and budget.
   *
   * Computed on demand rather than stored: they are derived entirely from data
   * we already hold, so persisting them would add a staleness problem (a stored
   * "eat more protein" outliving the behaviour that caused it) for no gain.
   * Revisit if we ever need to track dismissals.
   */
  async getFor(userId: string): Promise<RecommendationsResponse> {
    const [profile, summary, dietResponse, assessment] = await Promise.all([
      profileRepository.getByUserId(userId),
      progressService.summary(userId, WINDOW_DAYS),
      dietService.getActive(userId),
      prisma.assessment.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    ]);

    const stats = summary.stats;
    const input: RecommendationInput = {
      goal: (profile?.goal ?? 'RECOMPOSITION') as Goal,
      windowDays: WINDOW_DAYS,
      daysLogged: stats.daysTracked,
      // The real count, not a reconstruction from the rounded percentage.
      workoutsCompleted: stats.workoutsCompleted,
      plannedWorkoutsPerWeek: profile?.workoutDaysPerWeek ?? 0,
      avgProteinG: stats.avgProteinG,
      proteinTargetG: stats.proteinTargetG ?? assessment?.proteinTargetG ?? null,
      avgSleepHours: stats.avgSleepHours,
      currentWeightKg: stats.currentWeightKg,
      weightChangeKg: stats.weightChangeKg,
      dietCostPerDayInr: dietResponse.plan?.estimatedDailyCostInr ?? null,
      budgetPerDayInr: dietResponse.budgetPerDayInr,
    };

    const signals = detectSignals(input);
    const { note, generatedBy } = await buildFocusNote(input, signals);

    logger.info(
      { recommendations: { userId, count: signals.length, codes: signals.map((s) => s.code) } },
      'Recommendations generated',
    );

    return {
      generatedAt: new Date().toISOString(),
      windowDays: WINDOW_DAYS,
      daysLogged: stats.daysTracked,
      focusNote: note,
      noteGeneratedBy: generatedBy,
      items: signals.map((s) => ({
        code: s.code,
        category: s.category,
        tone: s.tone,
        title: s.title,
        detail: s.detail,
      })),
    };
  },
};

/**
 * Ask the AI to frame the deterministic signals. Falls back to the rule-based
 * summary if the model is unavailable, errors, or states a number it was not
 * given - the same number guard used by the weekly review (M19).
 */
async function buildFocusNote(
  input: RecommendationInput,
  signals: Signal[],
): Promise<{ note: string; generatedBy: 'AI' | 'RULES' }> {
  const deterministic = summarizeSignals(signals);
  if (signals.length === 0 || !isProviderConfigured()) {
    return { note: deterministic, generatedBy: 'RULES' };
  }

  // Every figure the note may legitimately mention.
  const allowed = [
    input.windowDays,
    input.daysLogged,
    input.workoutsCompleted,
    input.plannedWorkoutsPerWeek,
    input.avgProteinG,
    input.proteinTargetG,
    input.avgSleepHours,
    input.currentWeightKg,
    input.weightChangeKg,
    input.dietCostPerDayInr,
    input.budgetPerDayInr,
    input.proteinTargetG !== null && input.avgProteinG !== null
      ? Math.round(input.proteinTargetG - input.avgProteinG)
      : null,
  ];

  try {
    const provider = await getLlmProvider();

    // Race the generation against a deadline. The note is worth having, but not
    // worth making every dashboard load wait for a slow model.
    const generation = runStructuredPrompt(provider, focusNotePrompt, {
      goal: input.goal,
      windowDays: input.windowDays,
      daysLogged: input.daysLogged,
      signals: signals.map((s) => ({ title: s.title, detail: s.detail })),
    });

    const timedOut = Symbol('timeout');
    const outcome = await Promise.race([
      generation,
      new Promise<typeof timedOut>((resolve) =>
        setTimeout(() => resolve(timedOut), FOCUS_NOTE_TIMEOUT_MS).unref?.(),
      ),
    ]);

    if (outcome === timedOut) {
      // Swallow the abandoned promise so a later rejection is not unhandled.
      void generation.catch(() => undefined);
      logger.info(
        { timeoutMs: FOCUS_NOTE_TIMEOUT_MS },
        'Focus note generation exceeded its deadline; using rule-based note',
      );
      return { note: deterministic, generatedBy: 'RULES' };
    }

    const { note } = outcome;

    const check = verifyNumbers(note, allowed);
    if (!check.ok) {
      logger.warn(
        { violations: check.violations },
        'Focus note stated numbers not present in the data; using rule-based note',
      );
      return { note: deterministic, generatedBy: 'RULES' };
    }
    return { note, generatedBy: 'AI' };
  } catch (err) {
    logger.error({ err }, 'Focus note generation failed; using rule-based note');
    return { note: deterministic, generatedBy: 'RULES' };
  }
}
