// src/types/config.types.ts
import type { CacheStore } from './cache.types.js';

// ─────────────────────────────────────────────────────────────
//  Embedding configuration
// ─────────────────────────────────────────────────────────────

export interface EmbeddingConfig {
  /**
   * The OpenAI embedding model to use.
   * Recommended: "text-embedding-3-small" (fast + cheap)
   * Alternative: "text-embedding-3-large" (higher accuracy)
   * @default "text-embedding-3-small"
   */
  model: string;
  /**
   * Number of embedding dimensions.
   * text-embedding-3-small supports 256–1536.
   * Lower dimensions = faster similarity search, slightly less accurate.
   * @default 1536
   */
  dimensions: number;
  /**
   * Max texts per batch embedding request.
   * Higher values reduce API calls but use more memory.
   * @default 100
   */
  batchSize: number;
  /**
   * Maximum size of the internal embedding cache (LRU).
   * Set to 0 to disable in-memory embedding cache.
   * @default 5000
   */
  internalCacheSize: number;
}

// ─────────────────────────────────────────────────────────────
//  Similarity configuration
// ─────────────────────────────────────────────────────────────

export type SimilarityAlgorithm = 'cosine' | 'euclidean' | 'dot-product';

export interface SimilarityConfig {
  /**
   * Algorithm used to compare embedding vectors.
   * - cosine: angle between vectors (best for text similarity)
   * - euclidean: straight-line distance (sensitive to magnitude)
   * - dot-product: raw inner product (fastest, less normalized)
   * @default "cosine"
   */
  algorithm: SimilarityAlgorithm;
  /**
   * Minimum similarity score (0–1) to consider a cache hit.
   * Higher = stricter matching, lower = more aggressive caching.
   * Recommended range: 0.80–0.92
   * @default 0.85
   */
  threshold: number;
  /**
   * Number of top candidates to evaluate before picking the best.
   * Increasing this slightly improves quality at minor perf cost.
   * @default 5
   */
  topK: number;
}

// ─────────────────────────────────────────────────────────────
//  Analytics / telemetry configuration
// ─────────────────────────────────────────────────────────────

export interface AnalyticsConfig {
  /**
   * Whether to collect hit/miss statistics at all.
   * @default true
   */
  enabled: boolean;
  /**
   * Whether to calculate and report cost savings.
   * @default true
   */
  trackCostSavings: boolean;
  /**
   * USD cost per token (used for savings calculations).
   * Adjust to match your actual model's pricing.
   * @default 0.000005  (~$0.005 per 1K tokens for GPT-4o-mini output)
   */
  costPerToken: number;
  /**
   * Maximum number of records kept in memory for stats.
   * Older records are dropped once this limit is exceeded.
   * @default 10000
   */
  maxRecords: number;
}

// ─────────────────────────────────────────────────────────────
//  Top-level configuration
// ─────────────────────────────────────────────────────────────

export interface AiCacheConfig {
  /**
   * Default AI model identifier.
   * @default "gpt-4o-mini"
   */
  defaultModel: string;
  /**
   * Embedding model configuration.
   */
  embedding: EmbeddingConfig;
  /**
   * Similarity search configuration.
   */
  similarity: SimilarityConfig;
  /**
   * Default TTL for cache entries in **seconds**.
   * @default 86400 (24 hours)
   */
  ttl: number;
  /**
   * Analytics tracking configuration.
   */
  analytics: AnalyticsConfig;
  /**
   * Enable verbose debug logging.
   * @default false
   */
  debug: boolean;
  /**
   * Hard cap on the number of entries the in-memory store will hold.
   * Oldest entries are evicted via LRU when this limit is reached.
   * @default 10000
   */
  maxCacheSize: number;
  /**
   * Custom backing store implementation.
   * When omitted, an in-memory LRU store is used.
   */
  store?: CacheStore;
  /**
   * Optional namespace/prefix to isolate cache entries.
   * Useful when sharing a Redis instance between multiple apps.
   * @default "memflux"
   */
  namespace?: string;
}


