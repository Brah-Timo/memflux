// =============================================================================
// src/factory.ts — createCache() convenience factory
// =============================================================================

import { memflux } from './cache-mind.js';
import type { memfluxOptions } from './types.js';

/**
 * Create a memflux instance.
 */
export function createCache(options: memfluxOptions = {}): memflux {
  return new memflux(options);
}

