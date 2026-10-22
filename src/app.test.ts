import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApp, maxBodyBytes } from './app.ts';
import { createLogger } from './shared/logger.ts';

type Item = { id: string; name: string; createdAt: string };
type Envelope<T> = {
  data: T;
  error: { code: string; message: string; fields: { path: string; code: string }[] };
  meta: { requestId: string; timestamp: string; pagination: { nextCursor: string | null } };
};

// JSON.parse devolve any; o tipo de teste descreve o envelope esperado.
async function readBody<T = Record<string, unknown>>(response: Response): Promise<Envelope<T>> {
  return JSON.parse(await response.text());
}

// Monta a app com a mesma função do main.ts e captura o log em memória.
function setup() {
  const lines: string[] = [];
  const app = createApp({
    logger: createLogger({ level: 'debug', sink: (line) => lines.push(line) }),
  });
  return { app, logs: () => lines.map((line) => JSON.parse(line)) };
}

function postJson(
  app: ReturnType<typeof createApp>,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('envelope', () => {
  it('wraps success as { data, meta } with requestId and timestamp', async () => {
    const { app } = setup();

    const response = await postJson(app, '/api/v1/items', { name: 'Book' });
    const body = await readBody(response);

    assert.equal(response.status, 201);
    assert.deepEqual(Object.keys(body).sort(), ['data', 'meta']);
    assert.equal(body.data.name, 'Book');
    assert.equal(typeof body.meta.requestId, 'string');
    assert.ok(Date.parse(body.meta.timestamp));
  });

  it('answers unknown routes with the not-found error envelope', async () => {
    const { app } = setup();

    const response = await app.request('/api/v1/nothing-here');
    const body = await readBody(response);

    assert.equal(response.status, 404);
    assert.deepEqual(Object.keys(body).sort(), ['error', 'meta']);
    assert.equal(body.error.code, 'not-found');
  });

  it('answers a missing item with not-found', async () => {
    const { app } = setup();

    const response = await app.request('/api/v1/items/does-not-exist');

    assert.equal(response.status, 404);
    assert.equal((await readBody(response)).error.code, 'not-found');
  });
});

describe('errors', () => {
  it('hides the message of an unhandled error and logs it with the stack', async () => {
    const { app, logs } = setup();
    app.get('/boom', () => {
      throw new Error('connection string postgres://user:pw@db leaked');
    });

    const response = await app.request('/boom');
    const text = await response.text();
    const body: Envelope<unknown> = JSON.parse(text);

    assert.equal(response.status, 500);
    assert.equal(body.error.code, 'internal');
    assert.ok(!text.includes('postgres://'));
    assert.equal(typeof body.meta.requestId, 'string');
    const errorLine = logs().find((line) => line.level === 'error');
    assert.equal(errorLine.requestId, body.meta.requestId);
    assert.match(errorLine.error.message, /postgres:\/\//);
    assert.match(errorLine.error.stack, /app\.test\.ts/);
  });

  it('returns 422 with one entry per invalid field', async () => {
    const { app } = setup();

    const response = await postJson(app, '/api/v1/items', { name: '' });
    const body = await readBody(response);

    assert.equal(response.status, 422);
    assert.equal(body.error.code, 'unprocessable');
    assert.deepEqual(
      body.error.fields.map((field) => [field.path, field.code]),
      [['name', 'too_small']],
    );
  });

  it('returns 400 bad-request for malformed JSON', async () => {
    const { app } = setup();

    const response = await postJson(app, '/api/v1/items', '{"name":');

    assert.equal(response.status, 400);
    assert.equal((await readBody(response)).error.code, 'bad-request');
  });

  it('returns 413 payload-too-large above the body limit', async () => {
    const { app } = setup();

    const response = await postJson(app, '/api/v1/items', {
      name: 'x'.repeat(maxBodyBytes),
    });

    assert.equal(response.status, 413);
    assert.equal((await readBody(response)).error.code, 'payload-too-large');
  });

  it('ignores privilege fields sent on create (mass assignment)', async () => {
    const { app } = setup();

    const response = await postJson(app, '/api/v1/items', {
      name: 'Book',
      role: 'admin',
      isAdmin: true,
    });
    const { data } = await readBody(response);

    assert.equal(response.status, 201);
    assert.deepEqual(Object.keys(data).sort(), ['createdAt', 'id', 'name']);
  });
});

describe('request id', () => {
  it('reuses x-request-id from the edge in header, meta and log', async () => {
    const { app, logs } = setup();

    const response = await app.request('/api/v1/items', {
      headers: { 'x-request-id': 'edge-abc-123' },
    });
    const body = await readBody(response);

    assert.equal(response.headers.get('x-request-id'), 'edge-abc-123');
    assert.equal(body.meta.requestId, 'edge-abc-123');
    assert.equal(logs().at(-1).requestId, 'edge-abc-123');
  });

  it('generates a UUID when the header is missing or invalid', async () => {
    const { app } = setup();
    const uuid = /^[0-9a-f-]{36}$/;

    const missing = await app.request('/api/v1/items');
    const invalid = await app.request('/api/v1/items', {
      headers: { 'x-request-id': 'bad id<script>' },
    });

    assert.match(missing.headers.get('x-request-id') ?? '', uuid);
    assert.match(invalid.headers.get('x-request-id') ?? '', uuid);
  });
});

describe('request log', () => {
  it('logs 4xx as warn with the matched route, not the raw URL', async () => {
    const { app, logs } = setup();

    await app.request('/api/v1/items/unknown-id');

    const line = logs().at(-1);
    assert.equal(line.level, 'warn');
    assert.equal(line.status, 404);
    assert.equal(line.route, '/api/v1/items/:id');
  });

  it('logs 2xx as info', async () => {
    const { app, logs } = setup();

    await app.request('/api/v1/items');

    assert.equal(logs().at(-1).level, 'info');
  });

  it('does not log health checks', async () => {
    const { app, logs } = setup();

    await app.request('/health/live');

    assert.equal(logs().length, 0);
  });
});

describe('health', () => {
  it('answers live and ready outside the API prefix', async () => {
    const { app } = setup();

    const live = await app.request('/health/live');
    const ready = await app.request('/health/ready');
    const prefixed = await app.request('/api/v1/health/live');

    assert.equal(live.status, 200);
    assert.equal((await readBody(live)).data.status, 'ok');
    assert.equal(ready.status, 200);
    assert.equal(prefixed.status, 404);
  });
});

describe('pagination', () => {
  it('pages through items with limit and cursor', async () => {
    const { app } = setup();
    for (const name of ['c', 'a', 'b']) await postJson(app, '/api/v1/items', { name });

    const first = await readBody<Item[]>(await app.request('/api/v1/items?limit=2&orderBy=name'));
    const second = await readBody<Item[]>(
      await app.request(`/api/v1/items?limit=2&orderBy=name&cursor=${first.meta.pagination.nextCursor}`),
    );

    assert.deepEqual(
      first.data.map((item) => item.name),
      ['a', 'b'],
    );
    assert.deepEqual(
      second.data.map((item) => item.name),
      ['c'],
    );
    assert.equal(second.meta.pagination.nextCursor, null);
  });

  it('rejects limit above 100 and orderBy outside the allowlist with 422', async () => {
    const { app } = setup();

    const response = await app.request('/api/v1/items?limit=101&orderBy=id');
    const body = await readBody(response);

    assert.equal(response.status, 422);
    assert.deepEqual(body.error.fields.map((field) => field.path).sort(), ['limit', 'orderBy']);
  });
});

describe('security headers', () => {
  it('sends nosniff on every response', async () => {
    const { app } = setup();

    const response = await app.request('/health/live');

    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  });
});
