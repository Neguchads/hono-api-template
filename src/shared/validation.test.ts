import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';
import { AppError } from './errors.ts';
import { parseOrFail } from './validation.ts';

const schema = z.object({
  name: z.string().min(2),
  address: z.object({ zip: z.string().length(8) }),
});

// Devolve [path, code] de cada campo inválido, ou falha o teste se a entrada passar.
function fieldsOf(target: z.ZodType, input: unknown): [string, string][] {
  try {
    parseOrFail(target, input);
  } catch (error) {
    assert.ok(error instanceof AppError);
    return (error.fields ?? []).map((field) => [field.path, field.code]);
  }
  assert.fail('expected the input to be rejected');
}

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
        ['name', 'too-small'],
        ['address.zip', 'too-small'],
      ],
    );
  });

  it('names a format failure with the format as suffix', () => {
    const fields = fieldsOf(z.object({ email: z.email() }), { email: 'not-an-email' });

    assert.deepEqual(fields, [['email', 'invalid-format-email']]);
  });

  it('turns underscores inside the format suffix into hyphens', () => {
    const fields = fieldsOf(z.object({ slug: z.string().startsWith('a') }), { slug: 'b' });

    assert.deepEqual(fields, [['slug', 'invalid-format-starts-with']]);
  });

  it('answers every field code in kebab-case, like the error catalogue', () => {
    const mixed = z.object({
      age: z.int(),
      kind: z.enum(['a', 'b']),
      tags: z.array(z.string()).max(1),
      even: z.number().refine((value) => value % 2 === 0),
    });

    const fields = fieldsOf(mixed, { age: 1.5, kind: 'c', tags: ['x', 'y'], even: 3 });
    const codes = fields.map(([, code]) => code);

    assert.deepEqual(codes, ['invalid-type', 'invalid-value', 'too-big', 'custom']);
    for (const code of codes) assert.match(code, /^[a-z]+(-[a-z0-9]+)*$/);
  });
});
