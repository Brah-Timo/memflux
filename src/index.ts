// =============================================================================
// src/index.ts — Public API barrel export
// =============================================================================

export { memflux } from './cache-mind.js';
export { MemoryStore } from './memory.store.js';

export type {
  CacheEntry,
  CacheStore,
  memfluxOptions,
  CacheStats,
  GeneratorFn,
  SetOptions,
  WrapOptions,
} from './types.js';

/**
 * Factory helper — create a memflux instance with options.
 *
 * @example
 * import { createCache } from 'memflux';
 * const cache = createCache({ defaultTtl: 60_000, maxSize: 500 });
 */
export { createCache } from './factory.js';

