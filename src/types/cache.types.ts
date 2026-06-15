// src/types/cache.types.ts

// ─────────────────────────────────────────────────────────────
//  Core data structures
// ─────────────────────────────────────────────────────────────

/**
 * A numeric vector produced by an embedding model.
 * Typically 1536 dimensions for text-embedding-3-small.
 */
export type EmbeddingVector = number[];

/**
 * A single entry stored inside the cache.
 */
export interface CacheEntry {
  /** Unique SHA-256 hash derived from the query text */
  id: string;
  /** The original question / prompt text */
  query: string;
  /** The AI-generated response text */
  response: string;
  /** Embedding vector for semantic comparison */
  embedding: EmbeddingVector;
  /** Attached metadata */
  metadata: CacheEntryMetadata;
  /**
   * Per-entry TTL in **seconds**.
   * When set, overrides the global TTL from AiCacheConfig.
   */
  ttl?: number;
}

export interface CacheEntryMetadata {
  /** Total tokens consumed by the original API call */
  tokenCount: number;
  /** Estimated USD cost of the original API call */
  estimatedCost: number;
  /** Model used for the original response (e.g. "gpt-4o-mini") */
  model: string;
  /** Unix timestamp (ms) when the entry was created */
  createdAt: number;
  /** How many times this entry has been returned from cache */
  hitCount: number;
}

// ─────────────────────────────────────────────────────────────
//  Store interface
// ─────────────────────────────────────────────────────────────

export interface CacheStore {
  /**
   * Persist a new cache entry (upsert semantics: same id → overwrite).
   */
  set(entry: CacheEntry): Promise<void>;

  /**
   * Retrieve a single entry by its id.
   * Returns null if not found or expired.
   */
  get(id: string): Promise<CacheEntry | null>;

  /**
   * Return ALL valid (non-expired) entries.
   * Used for linear similarity search.
   */
  getAll(): Promise<CacheEntry[]>;

  /**
   * Delete a single entry by id.
   */
  delete(id: string): Promise<void>;

  /**
   * Wipe the entire cache.
   */
  clear(): Promise<void>;

  /**
   * Current number of entries (including potentially expired ones
   * that haven't been evicted yet — depends on implementation).
   */
  size(): Promise<number>;
}

// ─────────────────────────────────────────────────────────────
//  Cache result
// ─────────────────────────────────────────────────────────────

export interface CacheResult {
  /** The response text (from cache or fresh API call) */
  response: string;
  /** true = returned from cache; false = fresh API call */
  cached: boolean;
  /** Similarity score 0-1 (only meaningful when cached=true) */
  similarityScore?: number;
  /** How long the operation took in milliseconds */
  latencyMs: number;
  /** Tokens saved (only meaningful when cached=true) */
  tokensSaved?: number;
}

// ─────────────────────────────────────────────────────────────
//  Statistics
// ─────────────────────────────────────────────────────────────

export interface CacheStats {
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  /** Percentage 0-100 */
  hitRate: number;
  totalTokensSaved: number;
  /** USD */
  estimatedMoneySaved: number;
  averageLatencyMs: {
    hits: number;
    misses: number;
  };
  topQueries: TopQuery[];
  /** ISO date string when stats collection started */
  since: string;
}

export interface TopQuery {
  query: string;
  hitCount: number;
  savedCost: number;
}

export interface HitRecord {
  originalQuery: string;
  cachedQuery: string;
  similarityScore: number;
  savedTokens: number;
  latencyMs: number;
  timestamp: number;
}

export interface MissRecord {
  query: string;
  tokenCount: number;
  latencyMs: number;
  timestamp: number;
}

// ─────────────────────────────────────────────────────────────
//  Cost savings projection
// ─────────────────────────────────────────────────────────────

export interface CostSavings {
  /** Total USD spent without cache */
  monthlySpend: number;
  /** Total USD spent with cache */
  monthlyWithCache: number;
  /** USD saved per month */
  monthlySavings: number;
  /** USD saved per year */
  annualSavings: number;
  /** Percentage of cost eliminated */
  savingsPercent: number;
}


