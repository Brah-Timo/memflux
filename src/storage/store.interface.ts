// src/storage/store.interface.ts

/**
 * Re-export the CacheStore interface from types so storage implementations
 * can import from a single local path, avoiding deep relative imports.
 */
export type { CacheStore, CacheEntry } from '../types/index.js';


