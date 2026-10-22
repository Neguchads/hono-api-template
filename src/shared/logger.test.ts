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
