import type { RequestHandler } from 'express';
import { z } from 'zod';
import { env, isProduction } from '../../config/env.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { getLlmProvider, isProviderConfigured } from '../../ai/provider/index.js';
import { PROMPT_REGISTRY } from '../../ai/prompts/index.js';
import { PROMPT_PREVIEWS } from '../../ai/prompts/preview-samples.js';
import { COACH_TOOLS } from '../../ai/tools/coach-tools.js';
import { coachService } from './coach.service.js';
import { askCoachSchema } from '@fitness/shared';

/** Non-calling status — safe to poll, no tokens spent. */
export const aiStatus: RequestHandler = (_req, res) => {
  res.status(200).json({
    provider: env.LLM_PROVIDER,
    model: env.LLM_MODEL,
    configured: isProviderConfigured(),
  });
};

/** Catalogue of the coach's tools - useful for debugging what the model can see. */
export const listTools: RequestHandler = (_req, res) => {
  res.status(200).json({
    tools: COACH_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      parameters: Object.keys(t.schema.shape),
    })),
  });
};

/**
 * Executes a single tool as the authenticated user. Development only: it is a
 * debugging aid for inspecting exactly what the model would receive. Note it
 * still binds ToolContext from the session, so it cannot read another user.
 */
export const runTool: RequestHandler = async (req, res) => {
  if (isProduction) throw new NotFoundError('Not found');
  const name = req.params.name ?? '';
  const tool = COACH_TOOLS.find((t) => t.name === name);
  if (!tool) throw new NotFoundError(`No tool named "${name}"`);

  const parsed = tool.schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    throw new ValidationError(
      'Invalid tool arguments',
      parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  const result = await tool.execute(parsed.data as never, { userId: req.user!.id });
  res.status(200).json({ tool: name, result });
};

/** Catalogue of registered prompt templates and their versions. */
export const listPrompts: RequestHandler = (_req, res) => {
  res.status(200).json({
    prompts: Object.values(PROMPT_REGISTRY).map((t) => ({
      id: t.id,
      version: t.version,
      description: t.description,
    })),
  });
};

/**
 * Renders a template with sample input so a developer can read the exact text
 * the model receives. Disabled outside development: prompts are proprietary and
 * this endpoint is a debugging aid, not a product feature.
 */
export const previewPrompt: RequestHandler = (req, res) => {
  if (isProduction) throw new NotFoundError('Not found');
  const id = req.params.id ?? '';
  const preview = PROMPT_PREVIEWS[id];
  if (!preview) throw new NotFoundError(`No prompt template with id "${id}"`);
  res.status(200).json(preview());
};

/** Tiny structured round-trip to prove the provider works end-to-end. */
const pingSchema = z.object({
  ok: z.boolean().describe('Always true'),
  greeting: z.string().describe('A short friendly one-line greeting from the AI coach'),
});

/**
 * Conversational coach with read-only tools and persisted memory.
 * The client sends one message; history is loaded server-side so assistant
 * turns cannot be forged by the caller.
 */
export const askCoach: RequestHandler = async (req, res) => {
  const input = askCoachSchema.parse(req.body);
  // userId comes from the session, never from the request body.
  const result = await coachService.ask(req.user!.id, input);
  res.status(200).json(result);
};

export const listConversations: RequestHandler = async (req, res) => {
  res.status(200).json({ conversations: await coachService.list(req.user!.id) });
};

export const getConversation: RequestHandler = async (req, res) => {
  res.status(200).json(await coachService.detail(req.user!.id, req.params.id ?? ''));
};

export const deleteConversation: RequestHandler = async (req, res) => {
  await coachService.remove(req.user!.id, req.params.id ?? '');
  res.status(204).send();
};

export const aiPing: RequestHandler = async (_req, res) => {
  if (!isProviderConfigured()) {
    throw new ConflictError(
      `LLM provider "${env.LLM_PROVIDER}" is not configured. Set its API key in .env.`,
    );
  }
  const provider = await getLlmProvider();
  const started = Date.now();
  const result = await provider.generateStructured({
    system: 'You are the AI Fitness Coach. Respond only via the structured schema.',
    prompt: 'Confirm you are online and greet the user in one short sentence.',
    schema: pingSchema,
  });
  res.status(200).json({
    provider: provider.name,
    model: provider.model,
    latencyMs: Date.now() - started,
    result,
  });
};
