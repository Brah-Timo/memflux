/**
 * examples/sqlite-persistent.ts
 *
 * memflux with SQLite persistence — perfect for single-server production or local apps.
 * No external dependencies beyond better-sqlite3.
 *
 * Prerequisites:
 *   npm install better-sqlite3
 *
 * Run:
 *   OPENAI_API_KEY=sk-... npx tsx examples/sqlite-persistent.ts
 */

import OpenAI from 'openai';
import { aiCache, createSQLiteStore } from '../src/index.js';

const openai = new OpenAI({ apiKey: process.env['OPENAI_API_KEY'] });

// SQLite store — persists to a local file
const sqliteStore = createSQLiteStore({
  path: './demo-cache.db',
  ttl: 7 * 86_400,  // 7 days
  vacuumOnInit: false,
});

const ai = aiCache(openai, {
  store: sqliteStore,
  similarity: { threshold: 0.85, algorithm: 'cosine', topK: 5 },
  ttl: 7 * 86_400,
  debug: true,
});

async function main(): Promise<void> {
  console.log('\n──────────────────────────────────────────────');
  console.log(' memflux — SQLite Persistent Cache Demo');
  console.log('──────────────────────────────────────────────');
  console.log(' Cache persists across process restarts!\n');

  // First run: populates the DB
  // Second run: everything comes from SQLite cache
  const questions = [
    'What are the SOLID principles in software engineering?',
    'Explain SOLID principles',          // Should hit cache
    'Tell me about the SOLID principles', // Should hit cache
  ];

  for (const q of questions) {
    const result = await ai.chatDetailed(q);
    const icon = result.cached ? '✅' : '❌';
    console.log(`${icon} "${q.slice(0, 50)}" → ${Math.round(result.latencyMs)}ms`);
  }

  const cacheSize = await sqliteStore.size();
  const stats = ai.getStats();

  console.log(`\nSQLite DB contains ${cacheSize} entries`);
  console.log(`Hit rate this session: ${stats.hitRate.toFixed(1)}%`);
  console.log('Run again to see all responses come from cache!');
}

main().catch(console.error);



