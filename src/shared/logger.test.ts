import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLogger, redact, redacted } from './logger.ts';
import { runWithRequestContext } from './request-context.ts';

function captureLogger(level: 'debug' | 'info' | 'warn' | 'error' | 'silent' = 'debug') {
  const lines: string[] = [];
  const logger = createLogger({ level, sink: (line) => lines.push(line) });
  return { logger, entries: () => lines.map((line) => JSON.parse(line)) };
}

describe('redact', () => {
  it('hides sensitive keys at any depth and in any spelling', () => {
    const input = {
      user: {
        name: 'Ana',
        Password: 'p1',
        profile: { api_key: 'k1', 'Set-Cookie': 'c1' },
      },
      headers: { authorization: 'Bearer t1' },
      list: [{ refresh_token: 'r1' }],
    };

    const output = redact(input);

    assert.deepEqual(output, {
      user: {
        name: 'Ana',
        Password: redacted,
        profile: { api_key: redacted, 'Set-Cookie': redacted },
      },
      headers: { authorization: redacted },
      list: [{ refresh_token: redacted }],
    });
  });

  it('stops at the depth limit instead of walking forever', () => {
    const deep = { a: { b: { c: { d: { e: { f: { g: 'too deep' } } } } } } };

    const output = JSON.stringify(redact(deep));

    assert.ok(output.includes('[MAX_DEPTH]'));
    assert.ok(!output.includes('too deep'));
  });

  it('cuts long arrays and says how many items were dropped', () => {
    const output = redact(Array.from({ length: 25 }, (_, index) => index));

    assert.ok(Array.isArray(output));
    assert.equal(output.length, 21);
    assert.equal(output.at(-1), '[+5 items]');
  });
});

describe('redact edge cases', () => {
  it('hides keys that only contain a sensitive word', () => {
    const output = redact({ newPassword: 'p', 'x-api-key': 'k', sessionId: 's', jwt: 'j', userName: 'ana' });

    assert.deepEqual(output, {
      newPassword: redacted,
      'x-api-key': redacted,
      sessionId: redacted,
      jwt: redacted,
      userName: 'ana',
    });
  });

  it('keeps Date, Map, Set and bigint readable instead of empty objects', () => {
    const output = redact({
      at: new Date('2026-01-02T03:04:05.000Z'),
      map: new Map([
        ['token', 't'],
        ['name', 'n'],
      ]),
      set: new Set([1, 2]),
      big: 10n,
    });

    assert.deepEqual(output, {
      at: '2026-01-02T03:04:05.000Z',
      map: { token: redacted, name: 'n' },
      set: [1, 2],
      big: '10',
    });
  });

  it('keeps the error cause and only allowlisted properties', () => {
    const error = Object.assign(new Error('outer', { cause: new Error('inner') }), {
      code: 'E1',
      status: 502,
      config: { data: '{"email":"ana@example.com"}' },
      password: 'p',
    });

    const output = JSON.stringify(redact(error));

    assert.ok(output.includes('"cause":{"name":"Error","message":"inner"'));
    assert.match(output, /"code":"E1"/);
    assert.match(output, /"status":502/);
    assert.ok(!output.includes('ana@example.com'));
    assert.ok(!output.includes('"password"'));
  });
});

describe('error serialization', () => {
  it('ends a cyclic cause chain at the depth limit', () => {
    const first = new Error('first');
    const second = new Error('second', { cause: first });
    Object.defineProperty(first, 'cause', { value: second });

    const output = JSON.stringify(redact(first));

    assert.ok(output.includes('[MAX_DEPTH]'));
  });

  it('filters the cause with the same allowlist', () => {
    const cause = Object.assign(new Error('inner'), { password: 'p', config: { data: 'ana@example.com' } });

    const output = JSON.stringify(redact(new Error('outer', { cause })));

    assert.ok(output.includes('"message":"inner"'));
    assert.ok(!output.includes('ana@example.com'));
    assert.ok(!output.includes('"password"'));
  });

  it('logs a string cause as text and hides an object cause', () => {
    const fromString = redact(new Error('a', { cause: 'timeout' }));
    const fromObject = JSON.stringify(redact(new Error('b', { cause: { config: { data: 'ana@example.com' } } })));

    assert.equal(Reflect.get(Object(fromString), 'cause'), 'timeout');
    assert.ok(fromObject.includes('[non-error cause]'));
    assert.ok(!fromObject.includes('ana@example.com'));
  });

  it('keeps the stack and ignores throwing getters', () => {
    const error = new Error('with getter');
    Object.defineProperty(error, 'code', {
      get() {
        throw new Error('getter ran');
      },
    });

    const output = redact(error);

    assert.match(String(Reflect.get(Object(output), 'stack')), /logger\.test\.ts/);
    assert.equal(Reflect.get(Object(output), 'code'), undefined);
  });
});

describe('createLogger', () => {
  it('writes one JSON line with level, message and redacted fields', () => {
    const { logger, entries } = captureLogger();

    logger.info('user created', { email: 'a@b.c', password: 'secret' });

    const [entry] = entries();
    assert.equal(entry.level, 'info');
    assert.equal(entry.message, 'user created');
    assert.equal(entry.password, redacted);
    assert.equal(entry.email, 'a@b.c');
    assert.ok(Date.parse(entry.time));
  });

  it('injects the current requestId into every line', () => {
    const { logger, entries } = captureLogger();

    runWithRequestContext({ requestId: 'req-123' }, () => logger.warn('inside request'));
    logger.warn('outside request');

    const [inside, outside] = entries();
    assert.equal(inside.requestId, 'req-123');
    assert.equal(outside.requestId, undefined);
  });

  it('does not let caller fields overwrite level, message or requestId', () => {
    const { logger, entries } = captureLogger();

    runWithRequestContext({ requestId: 'real' }, () =>
      logger.info('real message', { level: 'error', message: 'fake', requestId: 'fake' }),
    );

    const [entry] = entries();
    assert.equal(entry.level, 'info');
    assert.equal(entry.message, 'real message');
    assert.equal(entry.requestId, 'real');
  });

  it('serializes bigint fields without throwing', () => {
    const { logger, entries } = captureLogger();

    logger.info('count', { total: 2n ** 64n });

    assert.equal(entries()[0].total, '18446744073709551616');
  });

  it('drops lines below the configured level', () => {
    const { logger, entries } = captureLogger('warn');

    logger.info('ignored');
    logger.error('kept');

    assert.deepEqual(
      entries().map((entry) => entry.message),
      ['kept'],
    );
  });
});
