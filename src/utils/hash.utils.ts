// =============================================================================
// src/utils/hash.utils.ts — Hashing utilities
// =============================================================================

import { createHash } from 'crypto';

/**
 * Create a stable SHA-256 hex hash from any serialisable value.
 * Returns first 32 chars (128-bit prefix — collision-safe for cache keys).
 */
export function sha256(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(value))
    .digest('hex')
    .slice(0, 32);
}

/**
 * Create a fast (non-crypto) 32-bit hash string from a plain string.
 * Use for non-security purposes (e.g. short display IDs).
 */
export function fnv32(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * Normalise a prompt string for cache key generation:
 * - Lowercase
 * - Collapse whitespace
 * - Trim
 */
export function normalisePrompt(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Build a cache key from a model name and prompt.
 */
export function buildCacheKey(model: string, prompt: string): string {
  return sha256({ model, prompt: normalisePrompt(prompt) });
}

