import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { type AppEnv, ok } from '../../shared/envelope.ts';
import { fails } from '../../shared/errors.ts';
import { paginate, paginationQuery } from '../../shared/pagination.ts';
import { parseOrFail, readJson } from '../../shared/validation.ts';

// Módulo de exemplo com armazenamento em memória: só para demonstração.
// O teto de itens evita que POSTs repetidos esgotem a memória do processo.
// Troque por um repositório em infra/ (com autenticação no POST) antes de publicar.
type Item = { id: string; name: string; createdAt: string };

const defaultMaxItems = 1000;

// DTO de escrita sem campo de privilégio: chaves extras (role, isAdmin) são descartadas pelo Zod.
const createItemBody = z.object({ name: z.string().trim().min(1).max(100) });
const listItemsQuery = paginationQuery(['createdAt', 'name']);

export function createItemsRoutes(options: { maxItems?: number } = {}) {
  const maxItems = options.maxItems ?? defaultMaxItems;
  const items: Item[] = [];

  return new Hono<AppEnv>()
    .get('/', (c) => {
      const query = parseOrFail(listItemsQuery, c.req.query());
      const sorted = items.toSorted((a, b) => a[query.orderBy].localeCompare(b[query.orderBy]));
      const { page, pagination } = paginate(sorted, query);
      return ok(c, page, { pagination });
    })
    .get('/:id', (c) => {
      const item = items.find((candidate) => candidate.id === c.req.param('id'));
      if (!item) throw fails('not-found');
      return ok(c, item);
    })
    .post('/', async (c) => {
      const body = parseOrFail(createItemBody, await readJson(c));
      if (items.length >= maxItems) throw fails('conflict');
      const item: Item = {
        id: randomUUID(),
        name: body.name,
        createdAt: new Date().toISOString(),
      };
      items.push(item);
      return ok(c, item, { status: 201 });
    });
}
