import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';
import { AppError } from './errors.ts';
import { parseOrFail } from './validation.ts';

const schema = z.object({
  name: z.string().min(2),
  address: z.object({ zip: z.string().length(8) }),
});

describe('parseOrFail', () => {
  it('returns the parsed value when input is valid', () => {
    const value = parseOrFail(schema, {
      name: 'Ana',
      address: { zip: '01001000' },
    });

    assert.equal(value.name, 'Ana');
  });

  it('throws unprocessable with one dotted path per invalid field', () => {
    let caught: unknown;

    try {
      parseOrFail(schema, { name: 'A', address: { zip: '1' } });
    } catch (error) {
      caught = error;
    }

    assert.ok(caught instanceof AppError);
    assert.equal(caught.code, 'unprocessable');
    assert.deepEqual(
      caught.fields?.map((field) => [field.path, field.code]),
      [
        ['name', 'too_small'],
        ['address.zip', 'too_small'],
      ],
    );
  });
});
