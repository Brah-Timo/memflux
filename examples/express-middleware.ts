/**
 * examples/express-middleware.ts
 *
 * Full Express.js server with semantic caching middleware.
 *
 * Run:
 *   OPENAI_API_KEY=sk-... npx tsx examples/express-middleware.ts
 *
 * Then:
 *   curl -X POST http://localhost:3000/chat \
 *     -H "Content-Type: application/json" \
 *     -d '{"message": "What is TypeScript?"}'
 */

import express from 'express';
import OpenAI from 'openai';
import {
  aiCache,
  aiCacheMiddleware,
  aiCacheStatsHandler,
  aiCacheFlushHandler,
} from '../src/index.js';

const openai = new OpenAI({ apiKey: process.env['OPENAI_API_KEY'] });

const ai = aiCache(openai, {
  similarity: { threshold: 0.85, algorithm: 'cosine', topK: 5 },
  ttl: 3_600,
  debug: false,
});

const app = express();
app.use(express.json());

// ── Main chat endpoint with caching ─────────────────────────────
app.post('/chat', aiCacheMiddleware({
  cache: ai,
  includeStats: true,
  onHit: (req, result) => {
    const body = req.body as { message?: string };
    console.log(`[HIT]  "${body.message?.slice(0, 40)}"  score=${result.similarityScore?.toFixed(3)} latency=${Math.round(result.latencyMs)}ms`);
  },
  onMiss: (req, result) => {
    const body = req.body as { message?: string };
    console.log(`[MISS] "${body.message?.slice(0, 40)}"  latency=${Math.round(result.latencyMs)}ms`);
  },
}));

// ── Admin endpoints ──────────────────────────────────────────────
app.get('/cache/stats', aiCacheStatsHandler(ai));
app.post('/cache/flush', aiCacheFlushHandler(ai));

// ── Start server ─────────────────────────────────────────────────
const PORT = parseInt(process.env['PORT'] ?? '3000', 10);
app.listen(PORT, () => {
  console.log(`\n🚀 memflux demo server running on http://localhost:${PORT}`);
  console.log('  POST /chat          — cached AI chat');
  console.log('  GET  /cache/stats   — performance stats');
  console.log('  POST /cache/flush   — clear the cache\n');
});



