import type { CoachTool, ToolContext } from './tool.js';

/**
 * The tool-calling loop, deliberately extracted from LangchainProvider behind a
 * minimal interface. LangGraph arrives in M19 for the full coach agent; for tool
 * calling a plain bounded loop is simpler, fully transparent, and - because it
 * depends only on `ToolCallingModel` below - unit-testable with a stub instead
 * of a live LLM.
 */

export interface ModelToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ModelTurn {
  /** Final text. Empty while the model is still requesting tools. */
  content: string;
  toolCalls: ModelToolCall[];
}

export interface ToolMessage {
  toolCallId: string;
  name: string;
  content: string;
}

/** The only thing the loop needs from a chat model. */
export interface ToolCallingModel {
  /**
   * `nudge` is an optional corrective instruction appended for one retry - used
   * when the model returns something structurally unusable.
   */
  invokeWithTools(
    history: ToolMessage[][],
    turnIndex: number,
    nudge?: string,
  ): Promise<ModelTurn>;
}

/**
 * Detect a model emitting a tool call as plain TEXT instead of through the
 * tool-calling API - e.g. `{"name": "get_reference_info", "parameters": {...}}`
 * as its answer.
 *
 * Seen live from llama3.2:3b, and small models do this regularly under a long
 * system prompt. Without this check the raw JSON is returned to the user as the
 * coach's reply, which is worse than any wrong answer.
 */
export function looksLikeStrayToolCall(content: string): boolean {
  const trimmed = content.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    const candidates = Array.isArray(parsed) ? parsed : [parsed];
    return candidates.some((item) => {
      if (!item || typeof item !== 'object') return false;
      const keys = Object.keys(item as Record<string, unknown>);
      const hasName = keys.includes('name') || keys.includes('function');
      const hasArgs =
        keys.includes('parameters') || keys.includes('arguments') || keys.includes('args');
      return hasName && hasArgs;
    });
  } catch {
    // Not valid JSON, so it is ordinary prose that merely starts with a brace.
    return false;
  }
}

/** Appended for the single corrective retry. */
export const PROSE_NUDGE =
  'Your previous reply was raw JSON, not an answer. Do not output JSON or tool-call syntax. Reply to the user directly in plain sentences.';

export interface ToolLoopResult {
  content: string;
  /** Tools actually executed, in order - surfaced for transparency and tests. */
  toolsUsed: string[];
  iterations: number;
  hitLimit: boolean;
}

/**
 * Hard ceiling on model<->tool round trips. Without it a confused model can
 * loop on tool calls indefinitely, burning tokens and wall-clock on every turn.
 */
export const MAX_TOOL_ITERATIONS = 4;

/** Truncate oversized tool output - a huge result can blow the context window. */
const MAX_TOOL_RESULT_CHARS = 4000;

export function serializeToolResult(value: unknown): string {
  const json = JSON.stringify(value ?? null);
  if (json.length <= MAX_TOOL_RESULT_CHARS) return json;
  return `${json.slice(0, MAX_TOOL_RESULT_CHARS)}... [truncated]`;
}

/**
 * Execute one batch of tool calls. A failing tool returns an error message to
 * the model rather than throwing: the model can then apologise or try another
 * route, which is far better than the whole conversation 500-ing because one
 * lookup failed.
 */
export async function executeToolCalls(
  calls: ModelToolCall[],
  tools: ReadonlyArray<CoachTool<never>>,
  ctx: ToolContext,
  onError?: (name: string, err: unknown) => void,
): Promise<ToolMessage[]> {
  return Promise.all(
    calls.map(async (call): Promise<ToolMessage> => {
      const tool = tools.find((t) => t.name === call.name);
      if (!tool) {
        return {
          toolCallId: call.id,
          name: call.name,
          content: `Error: no tool named "${call.name}" exists.`,
        };
      }
      try {
        // Validate the model's arguments before they reach a service. The model
        // is an untrusted input source like any other client.
        const parsed = tool.schema.safeParse(call.args ?? {});
        if (!parsed.success) {
          return {
            toolCallId: call.id,
            name: call.name,
            content: `Error: invalid arguments - ${parsed.error.issues
              .map((i) => `${i.path.join('.') || 'input'}: ${i.message}`)
              .join('; ')}`,
          };
        }
        // ctx is server-supplied; the model cannot influence whose data is read.
        const result = await tool.execute(parsed.data as never, ctx);
        return { toolCallId: call.id, name: call.name, content: serializeToolResult(result) };
      } catch (err) {
        onError?.(call.name, err);
        return {
          toolCallId: call.id,
          name: call.name,
          content: 'Error: that lookup failed. Do not retry it; answer without this data.',
        };
      }
    }),
  );
}

/**
 * Run the model/tool loop until the model answers or the iteration cap is hit.
 * On hitting the cap we return whatever text we have rather than looping on.
 */
export async function runToolLoop(
  model: ToolCallingModel,
  tools: ReadonlyArray<CoachTool<never>>,
  ctx: ToolContext,
  options: {
    maxIterations?: number;
    onToolError?: (name: string, err: unknown) => void;
    onStrayToolCall?: (content: string) => void;
  } = {},
): Promise<ToolLoopResult> {
  const maxIterations = options.maxIterations ?? MAX_TOOL_ITERATIONS;
  const history: ToolMessage[][] = [];
  const toolsUsed: string[] = [];

  for (let i = 0; i < maxIterations; i += 1) {
    const turn = await model.invokeWithTools(history, i);

    if (turn.toolCalls.length === 0) {
      // A stray JSON tool call is unusable as an answer. Give the model exactly
      // one corrective retry, then fall back rather than looping.
      if (looksLikeStrayToolCall(turn.content)) {
        options.onStrayToolCall?.(turn.content);
        const retry = await model.invokeWithTools(history, i, PROSE_NUDGE);
        const content = looksLikeStrayToolCall(retry.content)
          ? 'Sorry - I had trouble putting that into words. Could you ask me again?'
          : retry.content;
        return { content, toolsUsed, iterations: i + 2, hitLimit: false };
      }
      return { content: turn.content, toolsUsed, iterations: i + 1, hitLimit: false };
    }

    toolsUsed.push(...turn.toolCalls.map((c) => c.name));
    history.push(await executeToolCalls(turn.toolCalls, tools, ctx, options.onToolError));
  }

  // Cap reached: ask the model once more, without tools, for a final answer.
  const final = await model.invokeWithTools(history, maxIterations);
  return { content: final.content, toolsUsed, iterations: maxIterations, hitLimit: true };
}
