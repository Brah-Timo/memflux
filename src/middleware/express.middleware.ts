// =============================================================================
// src/middleware/express.middleware.ts — Express.js cache middleware
// =============================================================================
//
// Peer dependency: express >= 4.0.0 + @types/express
//
// Usage:
//   import express from 'express';
//   import { createCache } from 'memflux';
//   import { expressCache } from 'memflux/middleware/index';
//
//   const app = express();
//   const cache = createCache({ defaultTtl: 60_000 });
//   app.use('/api/completions', expressCache(cache));

import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { memflux } from '../cache-mind.js';
import { hashKey } from '../utils.js';

export interface ExpressCacheOptions {
  /**
   * Derive the cache key from the request.
   * Default: hash of method + url + JSON body.
   */
  keyFn?: (req: Request) => string;
  /**
   * Time-to-live override in ms.
   * Falls back to memflux's defaultTtl.
   */
  ttl?: number;
  /**
   * Return true to skip caching for this request.
   * Default: skip non-GET + non-POST requests.
   */
  shouldCache?: (req: Request) => boolean;
  /**
   * HTTP status codes that are eligible for caching.
   * Default: [200].
   */
  cacheableStatuses?: number[];
}

const defaultShouldCache = (req: Request): boolean =>
  req.method === 'GET' || req.method === 'POST';

const defaultKeyFn = (req: Request): string =>
  hashKey({ method: req.method, url: req.originalUrl, body: req.body });

/**
 * Express middleware that caches JSON responses.
 */
export function expressCache(
  cache: memflux,
  options: ExpressCacheOptions = {}
): RequestHandler {
  const {
    keyFn = defaultKeyFn,
    ttl,
    shouldCache = defaultShouldCache,
    cacheableStatuses = [200],
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!shouldCache(req)) {
      next();
      return;
    }

    const key = keyFn(req);

    // Try cache hit
    const cached = await cache.get<unknown>(key);
    if (cached !== null) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }

    res.setHeader('X-Cache', 'MISS');

    // Intercept res.json to cache the response
    const originalJson = res.json.bind(res);
    res.json = (body: unknown): Response => {
      if (cacheableStatuses.includes(res.statusCode)) {
        cache.set(key, body, { ttl }).catch(() => undefined);
      }
      return originalJson(body);
    };

    next();
  };
}

