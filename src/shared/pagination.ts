import { z } from 'zod';
import { fails } from './errors.ts';

export const defaultLimit = 20;
export const maxLimit = 100;

export type PaginationMeta = {
  type: 'cursor';
  limit: number;
  nextCursor: string | null;
};

// Query de lista: limit com teto e orderBy só da allowlist (coluna fora dela vira 422).
export function paginationQuery<const T extends readonly [string, ...string[]]>(orderByAllowlist: T) {
  return z.object({
    limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
    cursor: z.string().max(64).optional(),
    orderBy: z.enum(orderByAllowlist).default(orderByAllowlist[0]),
  });
}

// O cursor é opaco para o cliente: hoje carrega "orderBy:offset", amanhã pode carregar a última chave.
// Guardar o orderBy impede reusar o cursor com outra ordenação e receber a página errada.
export function encodeCursor(orderBy: string, offset: number): string {
  return Buffer.from(`${orderBy}:${offset}`).toString('base64url');
}

export function decodeCursor(cursor: string, orderBy: string): number {
  const match = /^(\w+):(\d{1,15})$/.exec(Buffer.from(cursor, 'base64url').toString());
  if (!match || match[1] !== orderBy || encodeCursor(orderBy, Number(match[2])) !== cursor) {
    throw fails('unprocessable', [{ path: 'cursor', code: 'invalid-cursor', message: 'Invalid cursor' }]);
  }
  return Number(match[2]);
}

export function paginate<T>(
  items: readonly T[],
  query: { limit: number; orderBy: string; cursor?: string | undefined },
): { page: T[]; pagination: PaginationMeta } {
  const start = query.cursor === undefined ? 0 : decodeCursor(query.cursor, query.orderBy);
  const page = items.slice(start, start + query.limit);
  const end = start + page.length;
  const nextCursor = end < items.length ? encodeCursor(query.orderBy, end) : null;
  return {
    page,
    pagination: { type: 'cursor', limit: query.limit, nextCursor },
  };
}
