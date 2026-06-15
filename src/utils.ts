// =============================================================================
// src/utils.ts — Internal utility helpers
// =============================================================================

import { createHash } from 'crypto';

/**
 * Create a stable SHA-256 hash key from any serialisable value.
 */
export function hashKey(value: unknown): string {
  const json = JSON.stringify(value);
  return createHash('sha256').update(json).digest('hex').slice(0, 32);
}

/**
 * Return true if the entry's expiry has passed.
 */
export function isExpired(expiresAt?: number): boolean {
  if (expiresAt === undefined) return false;
  return Date.now() > expiresAt;
}

/**
 * Calculate the expiry timestamp from a TTL in ms.
 */
export function toExpiresAt(ttl?: number): number | undefined {
  if (ttl === undefined || ttl <= 0) return undefined;
  return Date.now() + ttl;
}

/**
 * Simple logger — uses console.debug by default; can be swapped out.
 */
export const logger = {
  debug: (msg: string, ...args: unknown[]) =>
    process.env['memflux_DEBUG'] ? console.debug(`[memflux] ${msg}`, ...args) : undefined,
  warn: (msg: string, ...args: unknown[]) => console.warn(`[memflux] ${msg}`, ...args),
  error: (msg: string, ...args: unknown[]) => console.error(`[memflux] ${msg}`, ...args),
};

