// =============================================================================
// src/middleware/index.ts — Middleware barrel export
// =============================================================================

export { expressCache } from './express.middleware.js';
export type { ExpressCacheOptions } from './express.middleware.js';

export { fastifyCache } from './fastify.middleware.js';
export type {
  FastifyCacheOptions,
  FastifyPluginOptions,
} from './fastify.middleware.js';

