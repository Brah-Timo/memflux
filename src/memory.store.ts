// =============================================================================
// src/memory.store.ts — In-memory LRU cache store (default backend)
// =============================================================================

import { LRUCache } from 'lru-cache';
import type { CacheEntry, CacheStore } from './types.js';
import { isExpired } from './utils.js';

export class MemoryStore implements CacheStore {
  private readonly _lru: LRUCache<string, CacheEntry>;
  private _evictions = 0;

  constructor(maxSize = 1000) {
    this._lru = new LRUCache<string, CacheEntry>({
      max: maxSize,
      disposeAfter: () => {
        this._evictions++;
      },
    });
  }

  get evictions(): number {
    return this._evictions;
  }

  async get<T = unknown>(key: string): Promise<CacheEntry<T> | null> {
    const entry = this._lru.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    if (isExpired(entry.expiresAt)) {
      this._lru.delete(key);
      return null;
    }
    return entry;
  }

  async set<T = unknown>(key: string, entry: CacheEntry<T>): Promise<void> {
    this._lru.set(key, entry as CacheEntry);
  }

  async delete(key: string): Promise<boolean> {
    return this._lru.delete(key);
  }

  async deleteByTags(tags: string[]): Promise<number> {
    let deleted = 0;
    for (const [key, entry] of this._lru.entries()) {
      if (entry.tags?.some((t) => tags.includes(t))) {
        this._lru.delete(key);
        deleted++;
      }
    }
    return deleted;
  }

  async clear(): Promise<void> {
    this._lru.clear();
  }

  async size(): Promise<number> {
    return this._lru.size;
  }

  async has(key: string): Promise<boolean> {
    const entry = this._lru.peek(key);
    if (!entry) return false;
    if (isExpired(entry.expiresAt)) {
      this._lru.delete(key);
      return false;
    }
    return true;
  }
}

