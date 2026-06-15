/**
 * examples/basic-openai.ts
 *
 * The simplest possible memflux usage with OpenAI.
 *
 * Run:
 *   OPENAI_API_KEY=sk-... npx tsx examples/basic-openai.ts
 */

import OpenAI from 'openai';
import { aiCache } from '../src/index.js';

const openai = new OpenAI({ apiKey: process.env['OPENAI_API_KEY'] });

// Wrap the client with semantic caching
const ai = aiCache(openai, {
  similarity: {
    threshold: 0.85,      // 85% semantic match = cache hit
    algorithm: 'cosine',
    topK: 5,
  },
  ttl: 3_600,             // 1 hour
  debug: true,            // Enable verbose logs
});

async function main(): Promise<void> {
  console.log('\n──────────────────────────────────────────────');
  console.log(' memflux — Basic OpenAI Demo');
  console.log('──────────────────────────────────────────────\n');

  // ── Call 1: Cold cache — hits OpenAI ────────────────────────
  console.time('Call 1 (cold)');
  const a1 = await ai.chat('What is the best laptop for programming?');
  console.timeEnd('Call 1 (cold)');
  console.log('→', a1.slice(0, 120), '…\n');

  // ── Call 2: Same meaning (Arabic dialect) — should HIT cache ─
  console.time('Call 2 (Arabic, should cache hit)');
  const a2 = await ai.chat('إيش أفضل لابتوب للبرمجة؟');
  console.timeEnd('Call 2 (Arabic, should cache hit)');
  console.log('→', a2.slice(0, 120), '…\n');

  // ── Call 3: Rephrased English — should HIT cache ─────────────
  console.time('Call 3 (rephrased, should cache hit)');
  const a3 = await ai.chat('Best laptop for developers?');
  console.timeEnd('Call 3 (rephrased, should cache hit)');
  console.log('→', a3.slice(0, 120), '…\n');

  // ── Call 4: Completely different topic — cache MISS ───────────
  console.time('Call 4 (different topic, cache miss)');
  const a4 = await ai.chat('What are the best coffee beans for espresso?');
  console.timeEnd('Call 4 (different topic, cache miss)');
  console.log('→', a4.slice(0, 120), '…\n');

  // ── Statistics ────────────────────────────────────────────────
  const stats = ai.getStats();
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 CACHE STATISTICS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`Total requests:     ${stats.totalRequests}`);
  console.log(`Cache hits:         ${stats.cacheHits}`);
  console.log(`Cache misses:       ${stats.cacheMisses}`);
  console.log(`Hit rate:           ${stats.hitRate.toFixed(1)}%`);
  console.log(`Tokens saved:       ${stats.totalTokensSaved.toLocaleString()}`);
  console.log(`Money saved:        $${stats.estimatedMoneySaved.toFixed(5)}`);
  console.log(`Avg hit latency:    ${stats.averageLatencyMs.hits}ms`);
  console.log(`Avg miss latency:   ${stats.averageLatencyMs.misses}ms`);

  if (stats.topQueries.length > 0) {
    console.log('\nTop cached queries:');
    stats.topQueries.slice(0, 3).forEach((q, i) => {
      console.log(`  ${i + 1}. "${q.query.slice(0, 50)}" — ${q.hitCount} hits`);
    });
  }
}

main().catch(console.error);



