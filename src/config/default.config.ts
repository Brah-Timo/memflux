// =============================================================================
// src/config/default.config.ts — Default memflux configuration
// =============================================================================

import type { memfluxOptions } from '../types.js';

export const DEFAULT_CONFIG: Required<Pick<memfluxOptions, 'maxSize' | 'defaultTtl'>> = {
  maxSize: 1_000,
  defaultTtl: 5 * 60 * 1_000, // 5 minutes
};

export const DEFAULT_KEY_PREFIX = 'memflux';
export const DEFAULT_SIMILARITY_THRESHOLD = 0.92;
export const DEFAULT_EMBEDDING_MODEL = 'text-embedding-3-small';

