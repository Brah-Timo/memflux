// =============================================================================
// src/cache-mind.ts — Core memflux engine
// =============================================================================

import type {
  memfluxOptions,
  CacheEntry,
  CacheStats,
  CacheStore,
  GeneratorFn,
  SetOptions,
  WrapOptions,
} from './types.js';
import { MemoryStore } from './memory.store.js';
import { hashKey, toExpiresAt } from './utils.js';

export class memflux {
  private readonly _store: CacheStore;
  private readonly _defaultTtl?: number;
  private readonly _keyPrefix: string;
  private readonly _opts: memfluxOptions;

  private _hits = 0;
  private _misses = 0;

  constructor(options: memfluxOptions = {}) {
    this._opts = options;
    this._store = options.store ?? new MemoryStore(options.maxSize ?? 1000);
    this._defaultTtl = options.defaultTtl;
    this._keyPrefix = options.keyPrefix ?? '';
  }

  // ─── Key helpers ─────────────────────────────────────────────────────────

  private _prefixed(key: string): string {
    return this._keyPrefix ? `${this._keyPrefix}:${key}` : key;
  }

  // ─── Core API ─────────────────────────────────────────────────────────────

  async get<T = unknown>(key: string): Promise<T | null> {
    const entry = await this._store.get<T>(this._prefixed(key));
    if (!entry) {
      this._misses++;
      this._opts.onMiss?.(key);
      return null;
    }
    this._hits++;
    entry.hits++;
    await this._store.set(this._prefixed(key), entry);
    this._opts.onHit?.(key, entry as CacheEntry);
    return entry.value;
  }

  async set<T = unknown>(key: string, value: T, options: SetOptions = {}): Promise<void> {
    const ttl = options.ttl ?? this._defaultTtl;
    const entry: CacheEntry<T> = {
      value,
      createdAt: Date.now(),
      expiresAt: toExpiresAt(ttl),
      hits: 0,
      tags: options.tags,
    };
    await this._store.set(this._prefixed(key), entry);
  }

  async delete(key: string): Promise<boolean> {
    const deleted = await this._store.delete(this._prefixed(key));
    if (deleted) this._opts.onEvict?.(key);
    return deleted;
  }

  async deleteByTags(tags: string[]): Promise<number> {
    return this._store.deleteByTags(tags);
  }

  async clear(): Promise<void> {
    await this._store.clear();
  }

  async has(key: string): Promise<boolean> {
    return this._store.has(this._prefixed(key));
  }

  async size(): Promise<number> {
    return this._store.size();
  }

  // ─── Wrap helper ──────────────────────────────────────────────────────────

  /**
   * Cache-aside helper: if the result for `key` is cached, return it; otherwise
   * call `fn`, cache the result, and return it.
   *
   * @example
   * const result = await cache.wrap('my-key', () => callOpenAI(prompt), { ttl: 60_000 });
   */
  async wrap<T = unknown>(
    keyOrArgs: string | unknown[],
    fn: GeneratorFn<T>,
    options: WrapOptions = {}
  ): Promise<T> {
    const key = options.key ?? (Array.isArray(keyOrArgs) ? hashKey(keyOrArgs) : keyOrArgs);
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await fn();
    await this.set(key, value, options);
    return value;
  }

  // ─── Stats ────────────────────────────────────────────────────────────────

  async stats(): Promise<CacheStats> {
    const total = this._hits + this._misses;
    return {
      hits: this._hits,
      misses: this._misses,
      hitRate: total === 0 ? 0 : this._hits / total,
      size: await this._store.size(),
      evictions: this._store instanceof MemoryStore ? this._store.evictions : 0,
    };
  }

  resetStats(): void {
    this._hits = 0;
    this._misses = 0;
  }
}

