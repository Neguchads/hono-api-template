import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import type { AppEnv } from './envelope.ts';
import { errorHandler } from './http.ts';

// App mínima com o mesmo errorHandler da app real, para lançar HTTPException como um middleware faria.
function appThrowing(error: Error) {
  return new Hono<AppEnv>()
    .use(requestId())
    .get('/boom', () => {
      throw error;
    })
    .onError(errorHandler);
}

// JSON.parse devolve any, como no app.test.ts: o teste afirma a forma do envelope.
async function readBody(response: Response) {
  return JSON.parse(await response.text());
}

describe('errorHandler with HTTPException', () => {
  it('keeps the headers a middleware attached to a 4xx exception', async () => {
    const challenge = new Response(null, {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="api"', 'Content-Type': 'text/plain' },
    });
    const app = appThrowing(new HTTPException(401, { res: challenge }));

    const response = await app.request('/boom');
    const body = await readBody(response);

    assert.equal(response.status, 401);
    assert.equal(response.headers.get('www-authenticate'), 'Basic realm="api"');
    assert.match(response.headers.get('content-type') ?? '', /application\/json/);
    assert.equal(body.error.code, 'unauthorized');
  });

  it('answers a 4xx exception without a response using only the envelope', async () => {
    const app = appThrowing(new HTTPException(403));

    const response = await app.request('/boom');
    const body = await readBody(response);

    assert.equal(response.status, 403);
    assert.equal(body.error.code, 'forbidden');
  });

  it('does not forward headers from a 5xx exception', async () => {
    const leaky = new Response(null, { status: 503, headers: { 'X-Upstream-Host': 'db.internal' } });
    const app = appThrowing(new HTTPException(503, { res: leaky }));

    const response = await app.request('/boom');
    const body = await readBody(response);

    assert.equal(response.status, 500);
    assert.equal(response.headers.get('x-upstream-host'), null);
    assert.equal(body.error.code, 'internal');
  });

  it('does not forward headers that describe a different body or set cookies', async () => {
    const original = new Response(null, {
      status: 400,
      headers: { 'Content-Encoding': 'gzip', 'Set-Cookie': 'session=x', ETag: '"abc"', 'Retry-After': '30' },
    });
    const app = appThrowing(new HTTPException(400, { res: original }));

    const response = await app.request('/boom');

    assert.equal(response.headers.get('content-encoding'), null);
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(response.headers.get('etag'), null);
    assert.equal(response.headers.get('retry-after'), '30');
  });

  it('treats a non-error HTTPException as an internal error', async () => {
    const redirect = new Response(null, { status: 302, headers: { Location: 'https://example.com' } });
    const app = appThrowing(new HTTPException(302, { res: redirect }));

    const response = await app.request('/boom');

    assert.equal(response.status, 500);
    assert.equal(response.headers.get('location'), null);
  });
});
