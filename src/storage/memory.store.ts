// =============================================================================
// src/storage/memory.store.ts — Re-export of MemoryStore for storage subpath
// =============================================================================
//
// This file makes MemoryStore importable from the storage subpath alongside
// RedisStore and SqliteStore.
//
// Usage:
//   import { MemoryStore } from 'memflux'                    // root
//   import { MemoryStore } from 'memflux/storage/memory'    // subpath (future)

export { MemoryStore } from '../memory.store.js';

