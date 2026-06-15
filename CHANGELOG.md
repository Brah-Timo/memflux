# Changelog

All notable changes to `memflux` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] — 2026-06-13

### Added

#### Core
- `aiCache(client, config)` — wraps any OpenAI client with semantic caching
- `aiCacheGemini(genAI, config)` — wraps Google Generative AI client
- `chat(message, options)` — single-turn cached chat
- `chatWithMessages(messages, options)` — multi-turn cached chat
- `chatDetailed(message, options)` — full `CacheResult` with metadata
- `getStats()` — real-time performance statistics
- `flush()` — clear cache + reset stats
- `warmUp(queries)` — pre-compute embeddings for anticipated queries

#### Storage Backends
- `createMemoryStore(options)` — in-memory LRU store (default, zero deps)
- `createRedisStore(options)` — Redis persistent store (requires `ioredis`)
- `createSQLiteStore(options)` — SQLite persistent store (requires `better-sqlite3`)

#### Similarity Algorithms
- Cosine similarity (standard + fast Float32 variant)
- Euclidean distance-based similarity
- Dot-product similarity with sigmoid normalisation

#### Middleware
- `aiCacheMiddleware(options)` — Express.js middleware
- `aiCacheStatsHandler(cache)` — Express stats endpoint
- `aiCacheFlushHandler(cache)` — Express flush endpoint
- `aiCacheFastifyPlugin(fastify, opts)` — Fastify plugin

#### Analytics
- `CostCalculator` — project monthly savings, estimate per-request cost
- `MODEL_PRICING` — pricing table for all major OpenAI + Gemini models
- Real-time statistics: hit rate, tokens saved, money saved, latency comparison

#### TypeScript
- Full strict TypeScript types exported from `memflux`
- Zero `any` in public API surface

---

## [Unreleased]

### Planned
- Streaming response support
- Dashboard UI package (`memflux/dashboard`)
- CLI tool (`npx memflux stats`, `npx memflux flush`)
- Pinecone / Weaviate store adapters
- Namespace isolation for multi-tenant apps
- Response versioning (update cached answers when model changes)



