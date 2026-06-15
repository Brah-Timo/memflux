/**
 * examples/gemini-integration.ts
 *
 * Semantic caching with Google Gemini API.
 *
 * Run:
 *   GOOGLE_AI_API_KEY=AI... npx tsx examples/gemini-integration.ts
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { aiCacheGemini } from '../src/adapters/gemini.adapter.js';

const genAI = new GoogleGenerativeAI(process.env['GOOGLE_AI_API_KEY']!);

const ai = aiCacheGemini(genAI, {
  defaultModel: 'gemini-2.0-flash',
  similarity: { threshold: 0.83, algorithm: 'cosine', topK: 3 },
  ttl: 7_200, // 2 hours
  debug: true,
});

async function main(): Promise<void> {
  console.log('\n──────────────────────────────────────────────');
  console.log(' memflux — Gemini Integration Demo');
  console.log('──────────────────────────────────────────────\n');

  console.time('First call');
  const r1 = await ai.chat('Explain how neural networks learn.');
  console.timeEnd('First call');
  console.log('→', r1.slice(0, 200), '…\n');

  // Semantically similar — should hit cache
  console.time('Second call (cached)');
  const r2 = await ai.chat('How do neural networks learn?');
  console.timeEnd('Second call (cached)');
  console.log('→', r2.slice(0, 200), '…\n');

  // Detailed result
  const detail = await ai.chatDetailed('Tell me about how neural networks train.');
  console.log('\n📋 Detailed result:');
  console.log(`  cached:      ${detail.cached}`);
  console.log(`  similarity:  ${detail.similarityScore?.toFixed(4) ?? 'N/A'}`);
  console.log(`  latencyMs:   ${Math.round(detail.latencyMs)}`);

  const stats = ai.getStats();
  console.log('\n📊 Stats:');
  console.log(`  Hit rate: ${stats.hitRate.toFixed(1)}%`);
  console.log(`  Money saved: $${stats.estimatedMoneySaved.toFixed(5)}`);
}

main().catch(console.error);



