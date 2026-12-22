import type { ZodObject, ZodRawShape } from 'zod';

/**
 * The coach tool primitive.
 *
 * SECURITY: identity lives in ToolContext, which the SERVER supplies from the
 * authenticated session. It is never part of a tool's input schema, so the model
 * has no `userId` parameter to fill in or spoof. Cross-user access is not
 * "blocked" here - it is unrepresentable. `noIdentityFields` in the tests
 * enforces that this stays true as tools are added.
 */

export interface ToolContext {
  /** The authenticated user. Comes from requireAuth, never from the model. */
  readonly userId: string;
}

export interface CoachTool<TInput> {
  readonly name: string;
  readonly description: string;
  /** Arguments the model may supply. Must never contain identity fields. */
  readonly schema: ZodObject<ZodRawShape>;
  execute(input: TInput, ctx: ToolContext): Promise<unknown>;
}

/** Field names that must never appear in a tool's input schema. */
export const FORBIDDEN_INPUT_FIELDS = ['userId', 'user_id', 'id', 'email', 'accountId'];

export function defineTool<TInput>(tool: CoachTool<TInput>): CoachTool<TInput> {
  const declared = Object.keys(tool.schema.shape);
  const violation = declared.find((k) => FORBIDDEN_INPUT_FIELDS.includes(k));
  if (violation) {
    // Fail at startup, not at request time - a tool that accepts identity from
    // the model is a cross-tenant data leak waiting to happen.
    throw new Error(
      `Tool "${tool.name}" declares forbidden input field "${violation}". ` +
        'Identity must come from ToolContext, never from the model.',
    );
  }
  return tool;
}
