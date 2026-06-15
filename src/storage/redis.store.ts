// =============================================================================
// src/storage/redis.store.ts — Redis-backed cache store
// =============================================================================
//
// Peer dependency: ioredis >= 5.0.0
// Install: npm install ioredis
//
// Usage:
//   import Redis from 'ioredis';
//   import { RedisStore } from 'memflux/storage/redis.store';
//   const store = new RedisStore(new Redis({ host: 'localhost', port: 6379 }));
//   const cache = createCache({ store });

import type { CacheEntry, CacheStore } from '../types.js';
import { isExpired } from '../utils.js';

/**
 * Minimal interface subset of ioredis.Redis that RedisStore requires.
 * Keeps this module free of a hard ioredis import.
 */
export interface RedisClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, expiryMode: 'PX', time: number): Promise<string | null>;
  set(key: string, value: string): Promise<string | null>;
  del(...keys: string[]): Promise<number>;
  keys(pattern: string): Promise<string[]>;
  flushdb(): Promise<string>;
  dbsize(): Promise<number>;
  exists(...keys: string[]): Promise<number>;
}

export interface RedisStoreOptions {
  /** Key prefix. Default: 'memflux:' */
  keyPrefix?: string;
}

export class RedisStore implements CacheStore {
  private readonly _client: RedisClient;
  private readonly _prefix: string;

  constructor(client: RedisClient, options: RedisStoreOptions = {}) {
    this._client = client;
    this._prefix = options.keyPrefix ?? 'memflux:';
  }

  private _key(k: string): string {
    return `${this._prefix}${k}`;
  }

  async get<T = unknown>(key: string): Promise<CacheEntry<T> | null> {
    const raw = await this._client.get(this._key(key));
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (isExpired(entry.expiresAt)) {
      await this._client.del(this._key(key));
      return null;
    }
    return entry;
  }

  async set<T = unknown>(key: string, entry: CacheEntry<T>): Promise<void> {
    const json = JSON.stringify(entry);
    const ttlMs = entry.expiresAt ? entry.expiresAt - Date.now() : undefined;
    if (ttlMs !== undefined && ttlMs > 0) {
      await this._client.set(this._key(key), json, 'PX', ttlMs);
    } else if (ttlMs === undefined) {
      await this._client.set(this._key(key), json);
    }
    // If ttlMs <= 0 the entry is already expired — don't store
  }

  async delete(key: string): Promise<boolean> {
    const count = await this._client.del(this._key(key));
    return count > 0;
  }

  async deleteByTags(tags: string[]): Promise<number> {
    const keys = await this._client.keys(`${this._prefix}*`);
    let deleted = 0;
    for (const k of keys) {
      const raw = await this._client.get(k);
      if (!raw) continue;
      const entry = JSON.parse(raw) as CacheEntry;
      if (entry.tags?.some((t) => tags.includes(t))) {
        await this._client.del(k);
        deleted++;
      }
    }
    return deleted;
  }

  async clear(): Promise<void> {
    await this._client.flushdb();
  }

  async size(): Promise<number> {
    return this._client.dbsize();
  }

  async has(key: string): Promise<boolean> {
    const count = await this._client.exists(this._key(key));
    return count > 0;
  }
}

