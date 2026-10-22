import type { Context } from 'hono';
import type { RequestIdVariables } from 'hono/request-id';
import type { AppError } from './errors.ts';
import type { PaginationMeta } from './pagination.ts';

// unhandledError: o onError guarda a exceção para o log da resposta incluir a stack.
export type AppEnv = {
  Variables: RequestIdVariables & { unhandledError?: unknown };
};

export type Meta = {
  requestId: string;
  timestamp: string;
  pagination?: PaginationMeta;
};

function buildMeta(c: Context<AppEnv>, pagination?: PaginationMeta): Meta {
  const meta: Meta = {
    requestId: c.get('requestId'),
    timestamp: new Date().toISOString(),
  };
  if (pagination) meta.pagination = pagination;
  return meta;
}

// Sucesso: { data, meta }. Única forma de responder com sucesso, sem opção de resposta crua.
export function ok<T>(c: Context<AppEnv>, data: T, options: { status?: 200 | 201; pagination?: PaginationMeta } = {}) {
  return c.json({ data, meta: buildMeta(c, options.pagination) }, options.status ?? 200);
}

// Falha: { error: { code, message, fields? }, meta }.
export function failure(c: Context<AppEnv>, error: AppError) {
  const body = {
    error: {
      code: error.code,
      message: error.message,
      ...(error.fields ? { fields: error.fields } : {}),
    },
    meta: buildMeta(c),
  };
  return c.json(body, error.status);
}
