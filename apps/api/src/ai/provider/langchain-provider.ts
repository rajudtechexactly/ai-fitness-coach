import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { toAscii } from '../prompts/template.js';
import { LlmError } from '../../lib/errors.js';
import { ToolMessage as LcToolMessage } from '@langchain/core/messages';
import { DynamicStructuredTool } from '@langchain/core/tools';
import { runToolLoop, type ModelTurn, type ToolMessage } from '../tools/tool-loop.js';
import type { StructuredOutputMethod } from './model-factory.js';
import type {
  ChatArgs,
  ChatResult,
  ChatWithToolsArgs,
  ChatWithToolsResult,
  GenerateStructuredArgs,
  LlmProvider,
} from './llm-provider.interface.js';

/** Hard ceiling so a slow/rate-limited provider can never hang a request. */
const CALL_TIMEOUT_MS = env.LLM_TIMEOUT_MS;

/**
 * Force model output to ASCII. The persona asks for it, but a model instruction
 * is a request, not a guarantee - llama3.2 returned a rupee sign on the first
 * live run. Non-ASCII punctuation already caused JSON mojibake once (M7), so we
 * enforce it here at the boundary rather than trusting every model to comply.
 */
function sanitize<T>(value: T): T {
  if (typeof value === 'string') return toAscii(value) as T;
  if (Array.isArray(value)) return value.map(sanitize) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, sanitize(v)]),
    ) as T;
  }
  return value;
}

/** Turn a raw SDK error into a clean, typed 503 with a helpful message. */
function toLlmError(err: unknown): LlmError {
  const raw = err instanceof Error ? err.message : String(err);
  if (/quota|RESOURCE_EXHAUSTED|rate limit|429/i.test(raw)) {
    return new LlmError('AI provider quota exceeded. Please try again shortly.');
  }
  if (/abort|timeout/i.test(raw)) {
    return new LlmError('AI provider timed out. Please try again.');
  }
  return new LlmError('AI provider is temporarily unavailable.');
}

/**
 * LlmProvider backed by any LangChain chat model. Every call is timed and
 * logged (provider, model, latency, token usage) — the foundation for the
 * Monitoring milestone.
 */
export class LangchainProvider implements LlmProvider {
  constructor(
    private readonly chatModel: BaseChatModel,
    public readonly name: string,
    public readonly model: string,
    /** Provider-appropriate strategy; see structuredOutputMethodFor. */
    private readonly structuredMethod: StructuredOutputMethod = 'functionCalling',
  ) {}

  async generateStructured<T>(args: GenerateStructuredArgs<T>): Promise<T> {
    // Let LangChain infer the output shape from the Zod schema; cast back to T.
    const structured = this.chatModel.withStructuredOutput(args.schema, {
      method: this.structuredMethod,
    });
    const messages: BaseMessage[] = [
      new SystemMessage(args.system),
      new HumanMessage(args.prompt),
    ];
    const start = Date.now();
    try {
      const result = (await structured.invoke(messages, {
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      })) as T;
      this.log('generateStructured', start);
      return sanitize(result);
    } catch (err) {
      this.logError('generateStructured', start, err);
      throw toLlmError(err);
    }
  }

  async chat(args: ChatArgs): Promise<ChatResult> {
    const messages: BaseMessage[] = [
      new SystemMessage(args.system),
      ...args.messages.map((m) =>
        m.role === 'assistant' ? new AIMessage(m.content) : new HumanMessage(m.content),
      ),
    ];
    const start = Date.now();
    try {
      const response = await this.chatModel.invoke(messages, {
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });
      this.log('chat', start, response);
      const content =
        typeof response.content === 'string'
          ? response.content
          : JSON.stringify(response.content);
      return { content: toAscii(content) };
    } catch (err) {
      this.logError('chat', start, err);
      throw toLlmError(err);
    }
  }

  async chatWithTools(args: ChatWithToolsArgs): Promise<ChatWithToolsResult> {
    if (!this.chatModel.bindTools) {
      throw new LlmError('The configured AI model does not support tool calling.');
    }

    /**
     * DynamicStructuredTool is used purely as a schema carrier so LangChain can
     * advertise our tools to the model. Its `func` is intentionally never
     * called: WE execute tools in runToolLoop, where the server-supplied
     * ToolContext is applied. Letting LangChain execute them would mean tools
     * running without that identity binding.
     */
    const boundTools = args.tools.map(
      (t) =>
        new DynamicStructuredTool({
          name: t.name,
          description: t.description,
          schema: t.schema,
          func: async () => {
            throw new Error('Tools are executed by runToolLoop, not by LangChain.');
          },
        }),
    );

    const modelWithTools = this.chatModel.bindTools(boundTools);
    const baseMessages: BaseMessage[] = [
      new SystemMessage(args.system),
      ...args.messages.map((m) =>
        m.role === 'assistant' ? new AIMessage(m.content) : new HumanMessage(m.content),
      ),
    ];

    // Grows as the loop runs: assistant tool-call turns and their tool results.
    const transcript: BaseMessage[] = [];
    const start = Date.now();

    try {
      const result = await runToolLoop(
        {
          invokeWithTools: async (
            history: ToolMessage[][],
            turnIndex,
            nudge?: string,
          ): Promise<ModelTurn> => {
            // Append the previous round's tool results before re-invoking.
            const round = history[turnIndex - 1];
            if (round) {
              for (const m of round) {
                transcript.push(
                  new LcToolMessage({ tool_call_id: m.toolCallId, name: m.name, content: m.content }),
                );
              }
            }
            // A nudge is a one-off correction; it is not persisted to the
            // transcript, so it cannot pollute the rest of the conversation.
            const correction = nudge ? [new HumanMessage(nudge)] : [];
            const response = await modelWithTools.invoke(
              [...baseMessages, ...transcript, ...correction],
              { signal: AbortSignal.timeout(CALL_TIMEOUT_MS) },
            );
            transcript.push(response);
            return {
              content:
                typeof response.content === 'string'
                  ? response.content
                  : JSON.stringify(response.content),
              toolCalls: (response.tool_calls ?? []).map((c, idx) => ({
                id: c.id ?? `call_${turnIndex}_${idx}`,
                name: c.name,
                args: (c.args ?? {}) as Record<string, unknown>,
              })),
            };
          },
        },
        args.tools,
        args.toolContext,
        {
          maxIterations: args.maxIterations,
          onToolError: (name, err) =>
            logger.error({ tool: name, err }, 'Coach tool execution failed'),
          onStrayToolCall: (content) =>
            logger.warn(
              { model: this.model, content: content.slice(0, 200) },
              'Model emitted a tool call as text; retrying for prose',
            ),
        },
      );

      result.content = toAscii(result.content);
      this.log('chatWithTools', start);
      logger.info(
        { ai: { op: 'chatWithTools', toolsUsed: result.toolsUsed, hitLimit: result.hitLimit } },
        'Tool loop finished',
      );
      return result;
    } catch (err) {
      this.logError('chatWithTools', start, err);
      throw toLlmError(err);
    }
  }

  private log(op: string, start: number, response?: { usage_metadata?: unknown }): void {
    logger.info(
      {
        ai: {
          provider: this.name,
          model: this.model,
          op,
          latencyMs: Date.now() - start,
          usage: response?.usage_metadata ?? undefined,
        },
      },
      'LLM call',
    );
  }

  private logError(op: string, start: number, err: unknown): void {
    logger.error(
      { ai: { provider: this.name, model: this.model, op, latencyMs: Date.now() - start }, err },
      'LLM call failed',
    );
  }
}
