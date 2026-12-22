import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { FORBIDDEN_INPUT_FIELDS, defineTool, type CoachTool, type ToolContext } from './tool.js';
import {
  MAX_TOOL_ITERATIONS,
  PROSE_NUDGE,
  executeToolCalls,
  looksLikeStrayToolCall,
  runToolLoop,
  serializeToolResult,
  type ModelToolCall,
  type ModelTurn,
  type ToolMessage,
} from './tool-loop.js';
import { COACH_TOOLS } from './coach-tools.js';

const CTX: ToolContext = { userId: 'user-alice' };

/** Records the ctx it was called with, so we can assert on user scoping. */
function spyTool(name: string, impl?: (input: unknown, ctx: ToolContext) => unknown) {
  const calls: Array<{ input: unknown; ctx: ToolContext }> = [];
  const tool = defineTool<{ days?: number }>({
    name,
    description: `test tool ${name}`,
    schema: z.object({ days: z.number().int().min(1).max(30).optional() }),
    async execute(input, ctx) {
      calls.push({ input, ctx });
      return impl ? impl(input, ctx) : { ok: true };
    },
  });
  return { tool: tool as unknown as CoachTool<never>, calls };
}

/** Stub model: replays a scripted sequence of turns. */
function stubModel(turns: ModelTurn[]) {
  let i = 0;
  return {
    invokeWithTools: async (): Promise<ModelTurn> => {
      const turn = turns[Math.min(i, turns.length - 1)]!;
      i += 1;
      return turn;
    },
    get callCount() {
      return i;
    },
  };
}

const call = (name: string, args: Record<string, unknown> = {}): ModelToolCall => ({
  id: `c-${name}`,
  name,
  args,
});

describe('defineTool guardrail', () => {
  it.each(FORBIDDEN_INPUT_FIELDS)('refuses a tool that accepts %s from the model', (field) => {
    expect(() =>
      defineTool({
        name: 'bad_tool',
        description: 'x',
        schema: z.object({ [field]: z.string() }),
        execute: async () => null,
      }),
    ).toThrow(/forbidden input field/);
  });
});

describe('the shipped coach toolset', () => {
  it('exposes no identity field the model could use to reach another user', () => {
    for (const tool of COACH_TOOLS) {
      for (const param of Object.keys(tool.schema.shape)) {
        expect(FORBIDDEN_INPUT_FIELDS).not.toContain(param);
      }
    }
  });

  it('has unique, snake_case names and non-trivial descriptions', () => {
    const names = COACH_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const t of COACH_TOOLS) {
      expect(t.name).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(t.description.length).toBeGreaterThan(40);
    }
  });
});

describe('executeToolCalls', () => {
  it('passes the server-supplied context, not anything from the model', async () => {
    const { tool, calls } = spyTool('get_thing');
    // The model tries to smuggle in a different user.
    await executeToolCalls([call('get_thing', { userId: 'user-mallory' })], [tool], CTX);
    expect(calls[0]!.ctx).toEqual({ userId: 'user-alice' });
    // The stray field is stripped by schema parsing and never reaches execute.
    expect(calls[0]!.input).not.toHaveProperty('userId');
  });

  it('rejects invalid arguments before they reach the service', async () => {
    const { tool, calls } = spyTool('get_thing');
    const [msg] = await executeToolCalls([call('get_thing', { days: 999 })], [tool], CTX);
    expect(msg!.content).toMatch(/invalid arguments/i);
    expect(calls).toHaveLength(0);
  });

  it('reports an unknown tool back to the model instead of throwing', async () => {
    const { tool } = spyTool('get_thing');
    const [msg] = await executeToolCalls([call('nonexistent')], [tool], CTX);
    expect(msg!.content).toMatch(/no tool named/i);
  });

  it('turns a thrown tool error into a message rather than failing the conversation', async () => {
    const failing = spyTool('get_thing', () => {
      throw new Error('db down');
    });
    const onError = vi.fn();
    const [msg] = await executeToolCalls([call('get_thing')], [failing.tool], CTX, onError);
    expect(msg!.content).toMatch(/that lookup failed/i);
    // The real error is logged for us, not leaked to the model or the user.
    expect(onError).toHaveBeenCalledOnce();
    expect(msg!.content).not.toMatch(/db down/);
  });

  it('runs a batch of calls and tags each result with its call id', async () => {
    const a = spyTool('tool_a');
    const b = spyTool('tool_b');
    const msgs = await executeToolCalls([call('tool_a'), call('tool_b')], [a.tool, b.tool], CTX);
    expect(msgs.map((m) => m.toolCallId)).toEqual(['c-tool_a', 'c-tool_b']);
  });
});

describe('serializeToolResult', () => {
  it('truncates oversized payloads so one tool cannot blow the context window', () => {
    const huge = { items: Array.from({ length: 5000 }, (_, i) => `item-${i}`) };
    const out = serializeToolResult(huge);
    expect(out.length).toBeLessThan(4100);
    expect(out).toMatch(/\[truncated\]$/);
  });
});

describe('looksLikeStrayToolCall', () => {
  it('detects a tool call emitted as text - the llama3.2 failure seen live', () => {
    expect(
      looksLikeStrayToolCall(
        '{"name": "get_reference_info", "parameters": {"query": "creatine"}}',
      ),
    ).toBe(true);
  });

  it('detects the arguments and args spellings too', () => {
    expect(looksLikeStrayToolCall('{"name":"x","arguments":{}}')).toBe(true);
    expect(looksLikeStrayToolCall('{"function":"x","args":{}}')).toBe(true);
  });

  it('detects an array of stray calls', () => {
    expect(looksLikeStrayToolCall('[{"name":"a","parameters":{}}]')).toBe(true);
  });

  it('does not flag ordinary prose', () => {
    expect(looksLikeStrayToolCall('Take 3 to 5 g of creatine daily.')).toBe(false);
    expect(looksLikeStrayToolCall('')).toBe(false);
  });

  it('does not flag prose that merely starts with a brace', () => {
    expect(looksLikeStrayToolCall('{this is not json at all')).toBe(false);
  });

  it('does not flag legitimate JSON that is not a tool call', () => {
    expect(looksLikeStrayToolCall('{"calories": 2870, "protein": 168}')).toBe(false);
  });
});

describe('runToolLoop', () => {
  it('returns immediately when the model answers without tools', async () => {
    const model = stubModel([{ content: 'Eat more dal.', toolCalls: [] }]);
    const result = await runToolLoop(model, [], CTX);
    expect(result).toMatchObject({
      content: 'Eat more dal.',
      toolsUsed: [],
      iterations: 1,
      hitLimit: false,
    });
  });

  it('executes requested tools, then returns the model final answer', async () => {
    const { tool, calls } = spyTool('get_thing', () => ({ weightKg: 82.5 }));
    const model = stubModel([
      { content: '', toolCalls: [call('get_thing', { days: 7 })] },
      { content: 'You are at 82.5 kg.', toolCalls: [] },
    ]);
    const result = await runToolLoop(model, [tool], CTX);
    expect(calls).toHaveLength(1);
    expect(result.toolsUsed).toEqual(['get_thing']);
    expect(result.content).toBe('You are at 82.5 kg.');
    expect(result.hitLimit).toBe(false);
  });

  it('stops a model that loops on tool calls forever', async () => {
    const { tool, calls } = spyTool('get_thing');
    // Always asks for another tool call - never answers.
    const model = stubModel([{ content: 'thinking', toolCalls: [call('get_thing')] }]);
    const result = await runToolLoop(model, [tool], CTX);
    expect(result.hitLimit).toBe(true);
    expect(result.iterations).toBe(MAX_TOOL_ITERATIONS);
    // Bounded work: one execution per iteration, and no more.
    expect(calls).toHaveLength(MAX_TOOL_ITERATIONS);
  });

  it('retries once with a nudge when the model answers with a stray tool call', async () => {
    const nudges: Array<string | undefined> = [];
    const turns: ModelTurn[] = [
      { content: '{"name":"get_reference_info","parameters":{}}', toolCalls: [] },
      { content: 'Creatine is worth taking at 3 to 5 g daily.', toolCalls: [] },
    ];
    let i = 0;
    const model = {
      invokeWithTools: async (_h: ToolMessage[][], _t: number, nudge?: string) => {
        nudges.push(nudge);
        const turn = turns[Math.min(i, turns.length - 1)]!;
        i += 1;
        return turn;
      },
    };
    const result = await runToolLoop(model, [], CTX);
    expect(result.content).toBe('Creatine is worth taking at 3 to 5 g daily.');
    // First call plain, retry carries the correction.
    expect(nudges[0]).toBeUndefined();
    expect(nudges[1]).toBe(PROSE_NUDGE);
  });

  it('falls back to a readable message when the retry is also JSON', async () => {
    const model = stubModel([{ content: '{"name":"x","parameters":{}}', toolCalls: [] }]);
    const result = await runToolLoop(model, [], CTX);
    // The user must never see raw JSON as the coach's answer.
    expect(result.content).not.toContain('{');
    expect(result.content).toMatch(/ask me again/i);
  });

  it('honours a lower maxIterations', async () => {
    const { tool, calls } = spyTool('get_thing');
    const model = stubModel([{ content: '', toolCalls: [call('get_thing')] }]);
    const result = await runToolLoop(model, [tool], CTX, { maxIterations: 2 });
    expect(result.iterations).toBe(2);
    expect(calls).toHaveLength(2);
  });
});
