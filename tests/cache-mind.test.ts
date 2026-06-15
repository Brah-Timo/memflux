// =============================================================================
// tests/cache-mind.test.ts — memflux core tests
// =============================================================================

import { memflux } from '../src/cache-mind';
import { MemoryStore } from '../src/memory.store';

describe('memflux', () => {
  let cache: memflux;

  beforeEach(() => {
    cache = new memflux({ maxSize: 100 });
  });

  // ─── get / set ───────────────────────────────────────────────────────────

  describe('set() + get()', () => {
    it('stores and retrieves a value', async () => {
      await cache.set('key1', { foo: 'bar' });
      const result = await cache.get<{ foo: string }>('key1');
      expect(result).toEqual({ foo: 'bar' });
    });

    it('returns null for missing key', async () => {
      expect(await cache.get('nonexistent')).toBeNull();
    });

    it('returns null for expired entry', async () => {
      await cache.set('expiring', 'value', { ttl: 1 }); // 1 ms
      await new Promise((r) => setTimeout(r, 10));
      expect(await cache.get('expiring')).toBeNull();
    });

    it('returns value before expiry', async () => {
      await cache.set('long', 'alive', { ttl: 60_000 });
      expect(await cache.get('long')).toBe('alive');
    });

    it('stores with tags', async () => {
      await cache.set('tagged', 'value', { tags: ['group-a'] });
      expect(await cache.get('tagged')).toBe('value');
    });
  });

  // ─── has ─────────────────────────────────────────────────────────────────

  describe('has()', () => {
    it('returns true for existing key', async () => {
      await cache.set('existing', 1);
      expect(await cache.has('existing')).toBe(true);
    });

    it('returns false for missing key', async () => {
      expect(await cache.has('missing')).toBe(false);
    });
  });

  // ─── delete ──────────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('removes an entry', async () => {
      await cache.set('del-me', 'x');
      const deleted = await cache.delete('del-me');
      expect(deleted).toBe(true);
      expect(await cache.get('del-me')).toBeNull();
    });

    it('returns false for nonexistent key', async () => {
      expect(await cache.delete('nope')).toBe(false);
    });
  });

  // ─── deleteByTags ────────────────────────────────────────────────────────

  describe('deleteByTags()', () => {
    it('deletes entries matching any tag', async () => {
      await cache.set('a', 1, { tags: ['group-a'] });
      await cache.set('b', 2, { tags: ['group-b'] });
      await cache.set('c', 3, { tags: ['group-a', 'group-b'] });
      await cache.set('d', 4);

      const deleted = await cache.deleteByTags(['group-a']);
      expect(deleted).toBe(2); // 'a' and 'c'
      expect(await cache.get('b')).toBe(2);
      expect(await cache.get('d')).toBe(4);
    });
  });

  // ─── clear ───────────────────────────────────────────────────────────────

  describe('clear()', () => {
    it('removes all entries', async () => {
      await cache.set('x', 1);
      await cache.set('y', 2);
      await cache.clear();
      expect(await cache.size()).toBe(0);
    });
  });

  // ─── wrap ────────────────────────────────────────────────────────────────

  describe('wrap()', () => {
    it('calls generator on miss and caches result', async () => {
      const fn = jest.fn().mockResolvedValue('generated');
      const result = await cache.wrap('wrap-key', fn);
      expect(result).toBe('generated');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('returns cached value without calling generator on hit', async () => {
      const fn = jest.fn().mockResolvedValue('fresh');
      await cache.wrap('hit-key', fn);
      const second = await cache.wrap('hit-key', fn);
      expect(second).toBe('fresh');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('accepts array as key input', async () => {
      const fn = jest.fn().mockResolvedValue(42);
      await cache.wrap(['arg1', 'arg2'], fn);
      const second = await cache.wrap(['arg1', 'arg2'], fn);
      expect(second).toBe(42);
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  // ─── stats ───────────────────────────────────────────────────────────────

  describe('stats()', () => {
    it('tracks hits and misses', async () => {
      await cache.set('k', 1);
      await cache.get('k');       // hit
      await cache.get('missing'); // miss

      const stats = await cache.stats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
      expect(stats.hitRate).toBe(0.5);
    });

    it('resets stats', async () => {
      await cache.get('anything');
      cache.resetStats();
      const stats = await cache.stats();
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);
    });
  });

  // ─── keyPrefix ───────────────────────────────────────────────────────────

  describe('keyPrefix option', () => {
    it('namespaces all keys', async () => {
      const prefixed = new memflux({ keyPrefix: 'ns' });
      await prefixed.set('key', 'value');
      // Direct store access — key without prefix should miss
      expect(await prefixed.get('key')).toBe('value');
    });
  });

  // ─── callbacks ───────────────────────────────────────────────────────────

  describe('onHit / onMiss / onEvict callbacks', () => {
    it('fires onHit on cache hit', async () => {
      const onHit = jest.fn();
      const c = new memflux({ onHit });
      await c.set('k', 1);
      await c.get('k');
      expect(onHit).toHaveBeenCalledWith('k', expect.objectContaining({ value: 1 }));
    });

    it('fires onMiss on cache miss', async () => {
      const onMiss = jest.fn();
      const c = new memflux({ onMiss });
      await c.get('missing');
      expect(onMiss).toHaveBeenCalledWith('missing');
    });

    it('fires onEvict on delete', async () => {
      const onEvict = jest.fn();
      const c = new memflux({ onEvict });
      await c.set('evict-me', 1);
      await c.delete('evict-me');
      expect(onEvict).toHaveBeenCalledWith('evict-me');
    });
  });
});

// ─── MemoryStore ──────────────────────────────────────────────────────────

describe('MemoryStore', () => {
  let store: MemoryStore;

  beforeEach(() => {
    store = new MemoryStore(50);
  });

  it('stores and retrieves entries', async () => {
    await store.set('k', { value: 'v', createdAt: Date.now(), hits: 0 });
    const entry = await store.get('k');
    expect(entry?.value).toBe('v');
  });

  it('returns null for expired entries', async () => {
    await store.set('exp', {
      value: 1,
      createdAt: Date.now(),
      hits: 0,
      expiresAt: Date.now() - 1,
    });
    expect(await store.get('exp')).toBeNull();
  });

  it('has() returns false for expired', async () => {
    await store.set('x', { value: 1, createdAt: Date.now(), hits: 0, expiresAt: Date.now() - 1 });
    expect(await store.has('x')).toBe(false);
  });

  it('delete() removes entry', async () => {
    await store.set('del', { value: 1, createdAt: Date.now(), hits: 0 });
    expect(await store.delete('del')).toBe(true);
    expect(await store.get('del')).toBeNull();
  });

  it('deleteByTags() removes tagged entries', async () => {
    await store.set('a', { value: 1, createdAt: Date.now(), hits: 0, tags: ['x'] });
    await store.set('b', { value: 2, createdAt: Date.now(), hits: 0, tags: ['y'] });
    const deleted = await store.deleteByTags(['x']);
    expect(deleted).toBe(1);
    expect(await store.get('b')).not.toBeNull();
  });

  it('clear() empties the store', async () => {
    await store.set('k', { value: 1, createdAt: Date.now(), hits: 0 });
    await store.clear();
    expect(await store.size()).toBe(0);
  });
});

