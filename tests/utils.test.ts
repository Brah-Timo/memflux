// =============================================================================
// tests/utils.test.ts — Utility function tests
// =============================================================================

import { hashKey, isExpired, toExpiresAt } from '../src/utils';

describe('hashKey()', () => {
  it('returns a string of length 32', () => {
    expect(hashKey('hello')).toHaveLength(32);
  });

  it('returns the same hash for the same input', () => {
    expect(hashKey({ a: 1, b: 2 })).toBe(hashKey({ a: 1, b: 2 }));
  });

  it('returns different hashes for different inputs', () => {
    expect(hashKey('a')).not.toBe(hashKey('b'));
  });

  it('handles array inputs', () => {
    expect(hashKey([1, 2, 3])).toHaveLength(32);
  });

  it('handles null', () => {
    expect(hashKey(null)).toHaveLength(32);
  });
});

describe('isExpired()', () => {
  it('returns false when expiresAt is undefined', () => {
    expect(isExpired(undefined)).toBe(false);
  });

  it('returns true when expiresAt is in the past', () => {
    expect(isExpired(Date.now() - 1000)).toBe(true);
  });

  it('returns false when expiresAt is in the future', () => {
    expect(isExpired(Date.now() + 60_000)).toBe(false);
  });
});

describe('toExpiresAt()', () => {
  it('returns undefined when ttl is undefined', () => {
    expect(toExpiresAt(undefined)).toBeUndefined();
  });

  it('returns undefined when ttl is 0', () => {
    expect(toExpiresAt(0)).toBeUndefined();
  });

  it('returns undefined when ttl is negative', () => {
    expect(toExpiresAt(-100)).toBeUndefined();
  });

  it('returns a future timestamp for positive ttl', () => {
    const before = Date.now();
    const result = toExpiresAt(1000);
    const after = Date.now();
    expect(result).toBeGreaterThanOrEqual(before + 1000);
    expect(result).toBeLessThanOrEqual(after + 1000);
  });
});

