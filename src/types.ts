// =============================================================================
// src/types.ts — Core types for memflux
// =============================================================================

/**
 * A single cache entry stored in the backend.
 */
export interface CacheEntry<T = unknown> {
  /** The cached response value. */
  value: T;
  /** Unix timestamp (ms) when this entry was created. */
  createdAt: number;
  /** Unix timestamp (ms) when this entry expires (undefined = never). */
  expiresAt?: number;
  /** Number of times this entry has been served from cache. */
  hits: number;
  /** Arbitrary metadata tags for cache invalidation. */
  tags?: string[];
}

/**
 * Options for setting a cache entry.
 */
export interface SetOptions {
  /** Time-to-live in milliseconds. */
  ttl?: number;
  /** Tags for group invalidation. */
  tags?: string[];
}

/**
 * memflux storage backend interface.
 * Implement this to plug in any storage layer.
 */
export interface CacheStore {
  /** Retrieve a cache entry by key. Returns null if missing or expired. */
  get<T = unknown>(key: string): Promise<CacheEntry<T> | null>;
  /** Store a cache entry. */
  set<T = unknown>(key: string, entry: CacheEntry<T>): Promise<void>;
  /** Delete a cache entry. */
  delete(key: string): Promise<boolean>;
  /** Delete all entries whose tags include at least one of the given tags. */
  deleteByTags(tags: string[]): Promise<number>;
  /** Delete all entries. */
  clear(): Promise<void>;
  /** Return the number of entries in the store. */
  size(): Promise<number>;
  /** Check if a key exists and is not expired. */
  has(key: string): Promise<boolean>;
}

/**
 * Options for initialising memflux.
 */
export interface memfluxOptions {
  /** Storage backend to use. Defaults to in-memory LRU cache. */
  store?: CacheStore;
  /** Default TTL in milliseconds. Undefined = no expiry. */
  defaultTtl?: number;
  /** Maximum number of entries (for in-memory store). Default: 1000. */
  maxSize?: number;
  /** Key prefix to namespace all cache keys. */
  keyPrefix?: string;
  /** Called whenever a cache hit occurs. */
  onHit?: (key: string, entry: CacheEntry) => void;
  /** Called whenever a cache miss occurs. */
  onMiss?: (key: string) => void;
  /** Called when an entry is evicted or deleted. */
  onEvict?: (key: string) => void;
}

/**
 * Cache statistics snapshot.
 */
export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  size: number;
  evictions: number;
}

/**
 * A function that generates a response to cache.
 */
export type GeneratorFn<T> = () => Promise<T>;

/**
 * Options passed to `.wrap()`.
 */
export interface WrapOptions extends SetOptions {
  /** Custom key; if omitted, a hash of the arguments is used. */
  key?: string;
}

