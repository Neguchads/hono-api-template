import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Hono } from 'hono';
import { requestId } from 'hono/request-id';
import type { AppEnv } from '../../shared/envelope.ts';
import { errorHandler } from '../../shared/http.ts';
import { createItemsRoutes } from './items.routes.ts';

// Monta só o módulo, com um teto pequeno, e o mesmo errorHandler da app real.
function itemsApp(maxItems: number) {
  return new Hono<AppEnv>().use(requestId()).route('/items', createItemsRoutes({ maxItems })).onError(errorHandler);
}

function create(app: Hono<AppEnv>, name: string) {
  return app.request('/items', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
  });
}

// JSON.parse devolve any, como no app.test.ts: o teste afirma a forma do envelope.
async function readBody(response: Response) {
  return JSON.parse(await response.text());
}

describe('items in-memory store', () => {
  it('refuses a new item with 409 conflict once the store is full', async () => {
    const app = itemsApp(2);
    await create(app, 'first');
    await create(app, 'second');

    const response = await create(app, 'third');
    const body = await readBody(response);

    assert.equal(response.status, 409);
    assert.equal(body.error.code, 'conflict');
  });

  it('keeps the stored items when a creation is refused', async () => {
    const app = itemsApp(1);
    await create(app, 'only');
    await create(app, 'refused');

    const response = await app.request('/items');
    const body = await readBody(response);

    assert.deepEqual(
      body.data.map((item: { name: string }) => item.name),
      ['only'],
    );
  });
});
