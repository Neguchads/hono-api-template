import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError, codeForStatus, errorCatalogue, fails } from './errors.ts';

describe('error catalogue', () => {
  it('uses kebab-case codes only', () => {
    const codes = Object.keys(errorCatalogue);

    assert.ok(codes.length >= 5);
    for (const code of codes) assert.match(code, /^[a-z]+(-[a-z]+)*$/);
  });

  it('builds an AppError with the catalogue status and message', () => {
    const error = fails('not-found');

    assert.ok(error instanceof AppError);
    assert.equal(error.status, 404);
    assert.equal(error.message, errorCatalogue['not-found'].message);
    assert.equal(error.fields, undefined);
  });

  it('keeps per-field details on unprocessable errors', () => {
    const fields = [{ path: 'name', code: 'too-small', message: 'Too short' }];

    const error = fails('unprocessable', fields);

    assert.equal(error.status, 422);
    assert.deepEqual(error.fields, fields);
  });

  it('maps known statuses to their code and unknown ones to a safe default', () => {
    assert.equal(codeForStatus(413), 'payload-too-large');
    assert.equal(codeForStatus(418), 'bad-request');
    assert.equal(codeForStatus(503), 'internal');
  });
});
