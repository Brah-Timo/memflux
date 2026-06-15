// =============================================================================
// tests/unit/utils.test.ts
// =============================================================================

import { sha256, fnv32, normalisePrompt, buildCacheKey } from '../../src/utils/hash.utils';
import { estimateTokens, estimateChatTokens, fitsContextWindow } from '../../src/utils/token.counter';
import { Logger } from '../../src/utils/logger';

// ─── hash.utils ──────────────────────────────────────────────────────────

describe('sha256()', () => {
  it('returns 32-char hex string', () => {
    expect(sha256('hello')).toHaveLength(32);
  });

  it('is deterministic', () => {
    expect(sha256({ a: 1 })).toBe(sha256({ a: 1 }));
  });

  it('differs for different inputs', () => {
    expect(sha256('a')).not.toBe(sha256('b'));
  });
});

describe('fnv32()', () => {
  it('returns 8-char hex string', () => {
    expect(fnv32('hello')).toHaveLength(8);
  });

  it('is deterministic', () => {
    expect(fnv32('world')).toBe(fnv32('world'));
  });
});

describe('normalisePrompt()', () => {
  it('lowercases input', () => {
    expect(normalisePrompt('Hello World')).toBe('hello world');
  });

  it('collapses multiple spaces', () => {
    expect(normalisePrompt('a   b   c')).toBe('a b c');
  });

  it('trims whitespace', () => {
    expect(normalisePrompt('  hello  ')).toBe('hello');
  });
});

describe('buildCacheKey()', () => {
  it('returns 32-char string', () => {
    expect(buildCacheKey('gpt-4o', 'hello')).toHaveLength(32);
  });

  it('differs for different models', () => {
    expect(buildCacheKey('gpt-4o', 'hi')).not.toBe(buildCacheKey('gpt-3.5-turbo', 'hi'));
  });

  it('normalises prompt', () => {
    expect(buildCacheKey('gpt-4o', 'Hello  World')).toBe(buildCacheKey('gpt-4o', 'hello world'));
  });
});

// ─── token.counter ───────────────────────────────────────────────────────

describe('estimateTokens()', () => {
  it('returns 0 for empty string', () => {
    expect(estimateTokens('')).toBe(0);
  });

  it('returns positive number for non-empty text', () => {
    expect(estimateTokens('Hello world')).toBeGreaterThan(0);
  });

  it('returns more tokens for longer text', () => {
    expect(estimateTokens('a b c d e f g h')).toBeGreaterThan(estimateTokens('a b'));
  });
});

describe('estimateChatTokens()', () => {
  it('handles empty messages', () => {
    expect(estimateChatTokens([])).toBeGreaterThanOrEqual(0);
  });

  it('returns more than just content tokens', () => {
    const messages = [{ role: 'user', content: 'Hello' }];
    expect(estimateChatTokens(messages)).toBeGreaterThan(estimateTokens('Hello'));
  });
});

describe('fitsContextWindow()', () => {
  it('returns true for small token count', () => {
    expect(fitsContextWindow(100, 'gpt-4o')).toBe(true);
  });

  it('returns false when exceeding limit', () => {
    expect(fitsContextWindow(999_999_999, 'gpt-4')).toBe(false);
  });

  it('defaults to 128k for unknown models', () => {
    expect(fitsContextWindow(1000, 'unknown-model')).toBe(true);
    expect(fitsContextWindow(200_000, 'unknown-model')).toBe(false);
  });
});

// ─── Logger ───────────────────────────────────────────────────────────────

describe('Logger', () => {
  it('constructs without error', () => {
    expect(() => new Logger('warn')).not.toThrow();
  });

  it('setLevel changes level', () => {
    const log = new Logger('warn');
    expect(() => log.setLevel('debug')).not.toThrow();
  });

  it('does not throw on log calls', () => {
    const log = new Logger('silent');
    expect(() => log.debug('test')).not.toThrow();
    expect(() => log.info('test')).not.toThrow();
    expect(() => log.warn('test')).not.toThrow();
    expect(() => log.error('test')).not.toThrow();
  });
});

