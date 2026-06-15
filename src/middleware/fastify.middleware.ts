// =============================================================================
// src/middleware/fastify.middleware.ts — Fastify cache middleware / plugin
// =============================================================================
//
// Peer dependency: fastify >= 4.0.0
// Install: npm install fastify
//
// Usage:
//   import Fastify from 'fastify';
//   import { createCache } from 'memflux';
//   import { fastifyCache } from 'memflux/middleware/index';
//
//   const app = Fastify();
//   const cache = createCache({ defaultTtl: 60_000 });
//   await app.register(fastifyCache, { cache });

import type { memflux } from '../cache-mind.js';
import { hashKey } from '../utils.js';

// ─── Minimal Fastify type shims ───────────────────────────────────────────
// Defined locally so this file compiles without fastify installed as a dep.

export interface FastifyRequest {
  method: string;
  url: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body?: any;
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string>;
}

export interface FastifyReply {
  statusCode: number;
  header(key: string, value: string): FastifyReply;
  send(payload: unknown): FastifyReply;
  status(code: number): FastifyReply;
}

export interface FastifyInstance {
  get(path: string, handler: (req: FastifyRequest, reply: FastifyReply) => unknown): void;
  post(path: string, handler: (req: FastifyRequest, reply: FastifyReply) => unknown): void;
  addHook(
    name: 'onRequest' | 'preHandler' | 'onResponse',
    handler: (request: FastifyRequest, reply: FastifyReply, done?: () => void) => void | Promise<void>
  ): void;
  addHook(
    name: 'onSend',
    handler: (request: FastifyRequest, reply: FastifyReply, payload: unknown) => Promise<unknown>
  ): void;
  // Plugin registration
  register(
    plugin: (instance: FastifyInstance, opts: Record<string, unknown>) => Promise<void>,
    opts?: Record<string, unknown>
  ): void;
}

export interface FastifyPluginOptions {
  [key: string]: unknown;
}

// ─── Plugin options ───────────────────────────────────────────────────────

export interface FastifyCacheOptions extends FastifyPluginOptions {
  /** memflux instance to use. */
  cache: memflux;
  /**
   * Derive the cache key from a request.
   * Default: hash of method + url + body.
   */
  keyFn?: (req: FastifyRequest) => string;
  /** TTL override in ms. Falls back to the memflux defaultTtl. */
  ttl?: number;
  /**
   * Return true to skip caching for this request.
   * Default: cache only GET requests.
   */
  shouldCache?: (req: FastifyRequest) => boolean;
  /**
   * URL prefix under which to expose cache management routes.
   * Set to '' or false to disable. Default: '/memflux'.
   */
  adminPrefix?: string | false;
}

const defaultKeyFn = (req: FastifyRequest): string =>
  hashKey({ method: req.method, url: req.url, body: req.body });

const defaultShouldCache = (req: FastifyRequest): boolean => req.method === 'GET';

// ─── Plugin ───────────────────────────────────────────────────────────────

/**
 * Fastify plugin that adds a cache-aside `preHandler` hook to all routes.
 * Cached JSON responses are served with `X-Cache: HIT`; misses get `MISS`.
 *
 * Also optionally registers admin routes:
 *   GET  {adminPrefix}/stats  — cache statistics
 *   POST {adminPrefix}/flush  — clear all entries
 */
export async function fastifyCache(
  fastify: FastifyInstance,
  options: FastifyCacheOptions
): Promise<void> {
  const {
    cache,
    keyFn = defaultKeyFn,
    ttl,
    shouldCache = defaultShouldCache,
    adminPrefix = '/memflux',
  } = options;

  // ── Cache-aside preHandler ─────────────────────────────────────────────

  fastify.addHook('preHandler', async (request, reply) => {
    if (!shouldCache(request)) return;

    const key = keyFn(request);
    const cached = await cache.get<unknown>(key);

    if (cached !== null) {
      reply.header('X-Cache', 'HIT');
      void reply.send(cached);
      return;
    }

    reply.header('X-Cache', 'MISS');

    // Store the key on request so onSend can cache the response
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (request as any).__memfluxKey = key;
  });

  fastify.addHook('onSend', async (request, _reply, payload) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const key: string | undefined = (request as any).__memfluxKey;
    if (key && payload) {
      try {
        const value = typeof payload === 'string' ? JSON.parse(payload) : payload;
        await cache.set(key, value, { ttl });
      } catch {
        // Non-JSON response — skip caching
      }
    }
    return payload;
  });

  // ── Admin routes ───────────────────────────────────────────────────────

  if (adminPrefix) {
    fastify.get(`${adminPrefix}/stats`, async (_request: FastifyRequest, _reply: FastifyReply) => {
      return cache.stats();
    });

    fastify.post(`${adminPrefix}/flush`, async (_request: FastifyRequest, _reply: FastifyReply) => {
      await cache.clear();
      return { success: true, message: 'Cache cleared' };
    });
  }
}

export default fastifyCache;

