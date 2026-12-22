import type { AskCoachResponse } from '@fitness/shared';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { getLlmProvider, isProviderConfigured } from '../../ai/provider/index.js';
import {
  coachChatPrompt,
  conversationSummaryPrompt,
  renderKnowledgeContext,
  runStructuredPrompt,
} from '../../ai/prompts/index.js';
import { knowledgeService } from '../knowledge/knowledge.service.js';
import { COACH_TOOLS } from '../../ai/tools/coach-tools.js';
import { profileService } from '../profile/profile.service.js';
import { dietService } from '../diet/diet.service.js';
import { conversationRepository } from './conversation.repository.js';
import {
  deriveTitle,
  renderSummarySection,
  selectWindow,
  shouldSummarize,
  splitForSummary,
  type MemoryMessage,
} from './memory.js';
import type { ChatMessage, LlmProvider } from '../../ai/provider/llm-provider.interface.js';

/**
 * The conversational coach with memory (M16).
 *
 * Context per turn = system prompt (persona + user snapshot + rolling summary)
 * + a token-bounded window of recent turns + the new message. Anything else the
 * coach needs, it fetches live through tools - so context stays bounded no
 * matter how long the conversation runs.
 */
export const coachService = {
  async ask(userId: string, input: { conversationId?: string; message: string }): Promise<AskCoachResponse> {
    if (!isProviderConfigured()) {
      throw new ConflictError(
        `LLM provider "${env.LLM_PROVIDER}" is not configured. Set its API key in .env.`,
      );
    }

    const profile = await profileService.get(userId);
    if (!profile) {
      throw new NotFoundError('Complete your profile before chatting with the coach.');
    }

    // Resolve an existing thread. A conversationId that is not this user's is
    // treated as not found - we never reveal that someone else's exists.
    // A NEW thread is not created yet: see the persistence step below.
    const conversation = input.conversationId
      ? await conversationRepository.findOwned(userId, input.conversationId)
      : null;
    if (input.conversationId && !conversation) throw new NotFoundError('Conversation not found');

    const provider = await getLlmProvider();

    let history = conversation
      ? await conversationRepository.listUnsummarized(conversation.id, conversation.summarizedUpTo)
      : [];
    let summary = conversation?.summary ?? null;

    // Compress old turns once the backlog grows past the threshold. Done inline
    // so memory can never fall behind; it costs one extra call roughly every
    // ten turns. A production deployment should move this to a job queue so the
    // user's reply is never delayed by it (noted for the deployment milestone).
    if (conversation && shouldSummarize(history)) {
      const compressed = await summarizeOlderTurns(provider, conversation.id, summary, history);
      if (compressed) {
        summary = compressed.summary;
        history = compressed.remaining;
      }
    }

    const window = selectWindow(history);

    // Retrieve knowledge and load the diet snapshot together - independent reads.
    // RAG is applied to the user's message only: retrieving on the model's own
    // prior replies would let the conversation drift into self-reinforcement.
    const [{ plan }, knowledge] = await Promise.all([
      dietService.getActive(userId),
      retrieveKnowledge(input.message),
    ]);

    const system =
      coachChatPrompt.renderSystem({
        goal: profile.goal,
        experienceLevel: profile.gymExperience,
        currentWeightKg: profile.weightKg,
        heightCm: profile.heightCm,
        targetCalories: plan?.targetCalories ?? null,
        targetProteinG: plan?.targetProteinG ?? null,
        trainingDaysPerWeek: profile.workoutDaysPerWeek,
      }) +
      renderSummarySection(summary) +
      renderKnowledgeContext(knowledge);

    const messages: ChatMessage[] = [
      ...window.messages.map(
        (m): ChatMessage => ({
          role: m.role === 'USER' ? 'user' : 'assistant',
          content: m.content,
        }),
      ),
      { role: 'user', content: input.message },
    ];

    const started = Date.now();
    const result = await provider.chatWithTools({
      system,
      messages,
      tools: COACH_TOOLS,
      // Identity is bound server-side from the authenticated session.
      toolContext: { userId },
    });

    // Persist only after a successful answer: a failed call must leave neither a
    // dangling user message nor an empty ghost conversation.
    let conversationId: string;
    if (conversation) {
      await conversationRepository.appendTurn(conversation.id, input.message, result.content);
      conversationId = conversation.id;
    } else {
      conversationId = await conversationRepository.createWithTurn(
        userId,
        deriveTitle(input.message),
        input.message,
        result.content,
      );
    }

    logger.info(
      {
        coach: {
          conversationId,
          replayedMessages: window.messages.length,
          droppedMessages: window.droppedCount,
          historyTokens: window.tokensUsed,
          hasSummary: Boolean(summary),
          toolsUsed: result.toolsUsed,
          knowledgeChunks: knowledge.length,
        },
      },
      'Coach turn complete',
    );

    return {
      conversationId,
      answer: result.content,
      toolsUsed: result.toolsUsed,
      // Surfaced so the UI can show what the advice was grounded in.
      sources: knowledge.map((k) => ({ title: k.title, source: k.source })),
      latencyMs: Date.now() - started,
    };
  },

  async list(userId: string) {
    return conversationRepository.listForUser(userId);
  },

  async detail(userId: string, conversationId: string) {
    const conversation = await conversationRepository.getWithMessages(userId, conversationId);
    if (!conversation) throw new NotFoundError('Conversation not found');
    return conversation;
  },

  async remove(userId: string, conversationId: string) {
    const deleted = await conversationRepository.deleteOwned(userId, conversationId);
    if (deleted === 0) throw new NotFoundError('Conversation not found');
  },
};

/**
 * Retrieve supporting knowledge for a question.
 *
 * Failure is deliberately non-fatal: RAG is an enhancement, and a coach that
 * answers without reference material is far better than one that returns an
 * error because a vector search failed.
 */
async function retrieveKnowledge(message: string) {
  try {
    return await knowledgeService.search(message);
  } catch (err) {
    logger.error({ err }, 'Knowledge retrieval failed; answering without reference material');
    return [];
  }
}

/**
 * Fold the oldest turns into the rolling summary. Failure here is deliberately
 * non-fatal: the user's question still deserves an answer, so we log and carry
 * on with the un-summarized history and retry on the next turn.
 */
async function summarizeOlderTurns(
  provider: LlmProvider,
  conversationId: string,
  previousSummary: string | null,
  history: MemoryMessage[],
): Promise<{ summary: string; remaining: MemoryMessage[] } | null> {
  const { toSummarize, toKeep } = splitForSummary(history);
  if (toSummarize.length === 0) return null;

  try {
    const { summary } = await runStructuredPrompt(provider, conversationSummaryPrompt, {
      previousSummary,
      transcript: toSummarize.map((m) => ({ role: m.role, content: m.content })),
    });
    const watermark = toSummarize[toSummarize.length - 1]!.createdAt;
    await conversationRepository.saveSummary(conversationId, summary, watermark);
    return { summary, remaining: toKeep };
  } catch (err) {
    logger.error({ err, conversationId }, 'Conversation summarization failed; continuing uncompressed');
    return null;
  }
}
