import type { Context } from 'hono';
import type { z } from 'zod';
import { type FieldError, fails } from './errors.ts';

export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    code: fieldCode(issue),
    message: issue.message,
  }));
}

// O código do campo segue o kebab-case do catálogo: too_small vira too-small.
// Falha de formato leva o formato como sufixo (invalid-format-email), para o front traduzir sem ler a mensagem.
function fieldCode(issue: z.core.$ZodIssue): string {
  const raw = issue.code === 'invalid_format' ? `${issue.code}_${issue.format}` : issue.code;
  return raw.toLowerCase().replaceAll('_', '-');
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
