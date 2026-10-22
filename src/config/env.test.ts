import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseEnv } from './env.ts';

describe('parseEnv', () => {
  it('applies defaults when optional variables are missing', () => {
    const env = parseEnv({});

    assert.deepEqual(env, {
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
    });
  });

  it('coerces PORT from string to number', () => {
    const env = parseEnv({ PORT: '8080' });

    assert.equal(env.PORT, 8080);
  });

  it('fails naming the invalid variable', () => {
    assert.throws(() => parseEnv({ PORT: 'abc' }), /^Error: Invalid environment: PORT: /);
  });

  it('fails on a value outside the allowed list', () => {
    assert.throws(() => parseEnv({ LOG_LEVEL: 'verbose' }), /Invalid environment: LOG_LEVEL/);
  });
});
