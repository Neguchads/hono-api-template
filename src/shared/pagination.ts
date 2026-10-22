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

// O cursor é opaco para o cliente: hoje carrega um offset, amanhã pode carregar a última chave.
export function encodeCursor(offset: number): string {
  return Buffer.from(String(offset)).toString('base64url');
}

export function decodeCursor(cursor: string): number {
  const offset = Number(Buffer.from(cursor, 'base64url').toString());
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw fails('unprocessable', [{ path: 'cursor', code: 'invalid_cursor', message: 'Invalid cursor' }]);
  }
  return offset;
}

export function paginate<T>(
  items: readonly T[],
  query: { limit: number; cursor?: string | undefined },
): { page: T[]; pagination: PaginationMeta } {
  const start = query.cursor ? decodeCursor(query.cursor) : 0;
  const page = items.slice(start, start + query.limit);
  const end = start + page.length;
  const nextCursor = end < items.length ? encodeCursor(end) : null;
  return {
    page,
    pagination: { type: 'cursor', limit: query.limit, nextCursor },
  };
}
