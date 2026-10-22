import type { Context } from 'hono';
import type { z } from 'zod';
import { type FieldError, fails } from './errors.ts';

export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    code: issue.code,
    message: issue.message,
  }));
}

// Valida a entrada; falha vira 422 com um item por campo.
export function parseOrFail<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw fails('unprocessable', toFieldErrors(result.error));
  return result.data;
}

// JSON malformado é erro de formato (400), não de campo (422).
export async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw fails('bad-request');
  }
}
