/**
 * examples/redis-setup.ts
 *
 * memflux with Redis persistence — ideal for multi-process / production deployments.
 *
 * Prerequisites:
 *   npm install ioredis
 *   docker run -d -p 6379:6379 redis:7-alpine
 *
 * Run:
 *   OPENAI_API_KEY=sk-... REDIS_URL=redis://localhost:6379 \
 *   npx tsx examples/redis-setup.ts
 */

import OpenAI from 'openai';
import { aiCache, createRedisStore } from '../src/index.js';
import { CostCalculator } from '../src/analytics/cost.calculator.js';

const openai = new OpenAI({ apiKey: process.env['OPENAI_API_KEY'] });

// ── 1. Create a Redis-backed store ───────────────────────────────
const redisStore = createRedisStore({
  url: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  ttl: 86_400,           // 24 hours
  keyPrefix: 'myapp:',   // Namespace to avoid key collisions
  maxScanLimit: 1_000,
});

// ── 2. Create the cache instance ─────────────────────────────────
const ai = aiCache(openai, {
  store: redisStore,     // Use Redis instead of in-memory
  similarity: {
    threshold: 0.87,
    algorithm: 'cosine',
    topK: 3,
  },
  ttl: 86_400,
  debug: true,
});

// ── 3. Cost projection helper ─────────────────────────────────────
const calc = new CostCalculator();

async function main(): Promise<void> {
  console.log('\n──────────────────────────────────────────────');
  console.log(' memflux — Redis + Cost Projection Demo');
  console.log('──────────────────────────────────────────────\n');

  // Warm up cache with common queries
  console.log('⚡ Warming up cache…');
  await ai.warmUp([
    'What is machine learning?',
    'How does natural language processing work?',
    'What is the difference between AI and ML?',
  ]);

  // Make some calls
  const questions = [
    'What is machine learning?',
    'Explain machine learning to me',     // Should hit cache
    'What is ML in simple terms?',        // Should hit cache
    'How does NLP work?',                 // Should hit cache
    'What is deep learning?',             // Cache miss (different topic)
  ];

  for (const q of questions) {
    const result = await ai.chatDetailed(q);
    const icon = result.cached ? '✅' : '❌';
    const score = result.cached ? `(score: ${result.similarityScore?.toFixed(3)})` : '';
    console.log(`${icon} ${q.slice(0, 45).padEnd(45)} ${score} ${Math.round(result.latencyMs)}ms`);
  }

  // Cost projection
  console.log('\n💰 COST PROJECTION:');
  const projection = calc.projectMonthlySavings(
    10_000,   // 10,000 requests per day
    0.60,     // 60% expected hit rate
    0.002,    // $0.002 per request (average)
  );
  console.log(calc.formatSavings(projection));

  // Current stats
  const stats = ai.getStats();
  console.log('\n📊 ACTUAL SESSION STATS:');
  console.log(`  Hit rate:    ${stats.hitRate.toFixed(1)}%`);
  console.log(`  Cache size:  ${await redisStore.size()} entries`);
  console.log(`  Money saved: $${stats.estimatedMoneySaved.toFixed(5)}`);
}

main().catch(console.error);



