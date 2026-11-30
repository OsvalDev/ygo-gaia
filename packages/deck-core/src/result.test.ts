import { describe, expect, it } from 'vitest';

import { err, isErr, isOk, mapResult, ok, unwrapOr } from './result.js';

describe('Result', () => {
  it('constructs and narrows Ok values', () => {
    const result = ok(42);
    expect(isOk(result)).toBe(true);
    expect(isErr(result)).toBe(false);
    expect(result.value).toBe(42);
  });

  it('constructs and narrows Err values', () => {
    const result = err('invalid-deck');
    expect(isErr(result)).toBe(true);
    expect(isOk(result)).toBe(false);
    expect(result.error).toBe('invalid-deck');
  });

  it('maps Ok values and leaves Err untouched', () => {
    expect(mapResult(ok(3), (n) => n * 2)).toEqual(ok(6));
    expect(mapResult(err('boom'), (n: number) => n * 2)).toEqual(err('boom'));
  });

  it('unwraps Ok or returns fallback for Err', () => {
    expect(unwrapOr(ok('blue-eyes'), 'fallback')).toBe('blue-eyes');
    expect(unwrapOr(err('missing'), 'fallback')).toBe('fallback');
  });
});
