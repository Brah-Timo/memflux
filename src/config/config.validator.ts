// =============================================================================
// src/config/config.validator.ts — Runtime config validation
// =============================================================================

import type { memfluxOptions } from '../types.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate memfluxOptions at runtime.
 * Returns { valid: true, errors: [] } on success, or lists all problems.
 */
export function validateConfig(opts: memfluxOptions): ValidationResult {
  const errors: string[] = [];

  if (opts.maxSize !== undefined) {
    if (!Number.isInteger(opts.maxSize) || opts.maxSize <= 0) {
      errors.push('maxSize must be a positive integer');
    }
  }

  if (opts.defaultTtl !== undefined) {
    if (typeof opts.defaultTtl !== 'number' || opts.defaultTtl <= 0) {
      errors.push('defaultTtl must be a positive number (milliseconds)');
    }
  }

  if (opts.keyPrefix !== undefined) {
    if (typeof opts.keyPrefix !== 'string' || opts.keyPrefix.length === 0) {
      errors.push('keyPrefix must be a non-empty string');
    }
    if (/\s/.test(opts.keyPrefix)) {
      errors.push('keyPrefix must not contain whitespace');
    }
  }

  if (opts.onHit !== undefined && typeof opts.onHit !== 'function') {
    errors.push('onHit must be a function');
  }
  if (opts.onMiss !== undefined && typeof opts.onMiss !== 'function') {
    errors.push('onMiss must be a function');
  }
  if (opts.onEvict !== undefined && typeof opts.onEvict !== 'function') {
    errors.push('onEvict must be a function');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate and throw if invalid.
 */
export function assertValidConfig(opts: memfluxOptions): void {
  const result = validateConfig(opts);
  if (!result.valid) {
    throw new Error(`Invalid memflux config: ${result.errors.join('; ')}`);
  }
}

