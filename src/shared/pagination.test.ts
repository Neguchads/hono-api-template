import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from './errors.ts';
import { decodeCursor, encodeCursor, maxLimit, paginate, paginationQuery } from './pagination.ts';

const query = paginationQuery(['createdAt', 'name']);

describe('paginationQuery', () => {
  it('defaults limit to 20 and orderBy to the first allowed field', () => {
    const parsed = query.parse({});

    assert.deepEqual(parsed, { limit: 20, orderBy: 'createdAt' });
  });

  it('rejects a limit above the maximum', () => {
    const result = query.safeParse({ limit: String(maxLimit + 1) });

    assert.equal(result.success, false);
  });

  it('rejects orderBy outside the allowlist', () => {
    const result = query.safeParse({ orderBy: 'passwordHash' });

    assert.equal(result.success, false);
  });
});

describe('paginate', () => {
  const items = Array.from({ length: 5 }, (_, index) => index);
  const isCursorError = (error: unknown) =>
    error instanceof AppError &&
    error.status === 422 &&
    error.fields?.[0]?.path === 'cursor' &&
    error.fields[0].code === 'invalid-cursor';

  it('returns the first page and a cursor to the next one', () => {
    const { page, pagination } = paginate(items, { limit: 2, orderBy: 'name' });

    assert.deepEqual(page, [0, 1]);
    assert.equal(pagination.limit, 2);
    assert.equal(pagination.nextCursor, encodeCursor('name', 2));
  });

  it('returns a null cursor on the last page', () => {
    const { page, pagination } = paginate(items, { limit: 2, orderBy: 'name', cursor: encodeCursor('name', 4) });

    assert.deepEqual(page, [4]);
    assert.equal(pagination.nextCursor, null);
  });

  it('fails with a cursor field error on a forged cursor', () => {
    for (const payload of ['name:-1', 'name:1e3', 'name:0x10', 'name: 1', '', 'name']) {
      assert.throws(() => decodeCursor(Buffer.from(payload).toString('base64url'), 'name'), isCursorError, payload);
    }
  });

  it('rejects a cursor with characters outside base64url', () => {
    assert.throws(() => decodeCursor(`${encodeCursor('name', 2)}!!`, 'name'), isCursorError);
  });

  it('rejects a cursor issued for a different orderBy', () => {
    assert.throws(() => decodeCursor(encodeCursor('name', 2), 'createdAt'), isCursorError);
  });
});
