// =============================================================================
// tests/integration/memory-cache.integration.test.ts
// =============================================================================
// Full round-trip integration tests using MemoryStore + memflux.
// Uses a self-contained mock OpenAI client — no 'openai' package required.

import { memflux } from '../../src/cache-mind';
import { CacheManager } from '../../src/cache/cache.manager';
import type { ChatCompletion, OpenAIChatClient } from '../../src/cache/cache.manager';

// ─── Mock OpenAI client (no import from 'openai') ─────────────────────────

function makeMockClient(responses: ChatCompletion[]): OpenAIChatClient & { callCount: number } {
  let idx = 0;
  const client = {
    callCount: 0,
    chat: {
      completions: {
        create: jest.fn().mockImplementation(() => {
          client.callCount++;
          const response = responses[idx] ?? responses[responses.length - 1]!;
          idx++;
          return Promise.resolve(response);
        }),
      },
    },
  };
  return client;
}

function makeCompletion(content: string, model = 'gpt-4o'): ChatCompletion {
  return {
    id:      `chatcmpl-${Math.random().toString(36).slice(2, 10)}`,
    object:  'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{
      index:         0,
      message:       { role: 'assistant', content },
      finish_reason: 'stop',
    }],
    usage: { prompt_tokens: 15, completion_tokens: 25, total_tokens: 40 },
  };
}

// ─── Integration tests ────────────────────────────────────────────────────

describe('Memory cache — full roundtrip integration', () => {
  let cache:   memflux;
  let manager: CacheManager;

  beforeEach(() => {
    cache   = new memflux({ defaultTtl: 30_000 });
    manager = new CacheManager(cache);
  });

  afterEach(async () => {
    await manager.clear();
  });

  // ── wrap() ──────────────────────────────────────────────────────────────

  describe('wrap() — cache miss then hit', () => {
    it('calls the real client only once for repeated identical prompts', async () => {
      const completion = makeCompletion('Paris is the capital of France.');
      const client     = makeMockClient([completion]);
      const params     = {
        model:    'gpt-4o',
        messages: [{ role: 'user' as const, content: 'What is the capital of France?' }],
      };

      const first  = await manager.wrap(client, params);
      const second = await manager.wrap(client, params);
      const third  = await manager.wrap(client, params);

      expect(first.choices[0]!.message.content).toBe('Paris is the capital of France.');
      expect(second.choices[0]!.message.content).toBe('Paris is the capital of France.');
      expect(third.choices[0]!.message.content).toBe('Paris is the capital of France.');
      expect(client.callCount).toBe(1);
    });

    it('calls client once per unique prompt', async () => {
      const client = makeMockClient([
        makeCompletion('Paris'),
        makeCompletion('Berlin'),
        makeCompletion('Tokyo'),
      ]);

      await manager.wrap(client, { model: 'gpt-4o', messages: [{ role: 'user', content: 'capital of France?' }] });
      await manager.wrap(client, { model: 'gpt-4o', messages: [{ role: 'user', content: 'capital of Germany?' }] });
      await manager.wrap(client, { model: 'gpt-4o', messages: [{ role: 'user', content: 'capital of Japan?' }] });
      // Repeat first
      await manager.wrap(client, { model: 'gpt-4o', messages: [{ role: 'user', content: 'capital of France?' }] });

      expect(client.callCount).toBe(3);
    });

    it('returns correct cached response per prompt', async () => {
      const client = makeMockClient([
        makeCompletion('answer to A'),
        makeCompletion('answer to B'),
      ]);

      const paramA = { model: 'gpt-4o', messages: [{ role: 'user' as const, content: 'question A' }] };
      const paramB = { model: 'gpt-4o', messages: [{ role: 'user' as const, content: 'question B' }] };

      const a1 = await manager.wrap(client, paramA);
      const b1 = await manager.wrap(client, paramB);
      const a2 = await manager.wrap(client, paramA);
      const b2 = await manager.wrap(client, paramB);

      expect(a1.choices[0]!.message.content).toBe('answer to A');
      expect(b1.choices[0]!.message.content).toBe('answer to B');
      expect(a2.choices[0]!.message.content).toBe('answer to A');
      expect(b2.choices[0]!.message.content).toBe('answer to B');
    });
  });

  // ── set() / get() ────────────────────────────────────────────────────────

  describe('set() + get() — direct API', () => {
    it('returns null for missing key', async () => {
      expect(await manager.get('gpt-4o', 'unknown prompt')).toBeNull();
    });

    it('stores and retrieves response', async () => {
      const completion = makeCompletion('42 is the answer');
      await manager.set('gpt-4o', 'meaning of life', completion);
      const hit = await manager.get('gpt-4o', 'meaning of life');
      expect(hit).not.toBeNull();
      expect(hit!.choices[0]!.message.content).toBe('42 is the answer');
    });

    it('is model-scoped (same prompt, different model = different entry)', async () => {
      await manager.set('gpt-4o',       'q', makeCompletion('gpt4 answer'));
      await manager.set('gpt-3.5-turbo', 'q', makeCompletion('gpt3 answer'));

      const r4  = await manager.get('gpt-4o', 'q');
      const r35 = await manager.get('gpt-3.5-turbo', 'q');

      expect(r4!.choices[0]!.message.content).toBe('gpt4 answer');
      expect(r35!.choices[0]!.message.content).toBe('gpt3 answer');
    });
  });

  // ── TTL expiry ───────────────────────────────────────────────────────────

  describe('TTL expiry', () => {
    it('returns null after TTL expires', async () => {
      const cacheShort = new memflux({ defaultTtl: 50 }); // 50ms
      const mgr = new CacheManager(cacheShort);
      await mgr.set('gpt-4o', 'short lived', makeCompletion('ephemeral'));

      // Immediate hit
      expect(await mgr.get('gpt-4o', 'short lived')).not.toBeNull();

      // Wait for expiry
      await new Promise<void>((resolve) => setTimeout(resolve, 100));

      expect(await mgr.get('gpt-4o', 'short lived')).toBeNull();
    });
  });

  // ── clear() ──────────────────────────────────────────────────────────────

  describe('clear()', () => {
    it('removes all entries so subsequent wrap() calls re-invoke client', async () => {
      const completion = makeCompletion('result');
      const client     = makeMockClient([completion, completion]);
      const params     = { model: 'gpt-4o', messages: [{ role: 'user' as const, content: 'hello' }] };

      await manager.wrap(client, params);     // miss → calls client (count=1)
      await manager.clear();
      await manager.wrap(client, params);     // cleared → miss again (count=2)

      expect(client.callCount).toBe(2);
    });
  });

  // ── memflux stats ───────────────────────────────────────────────────────

  describe('memflux stats integration', () => {
    it('tracks hits and misses through CacheManager', async () => {
      const client = makeMockClient([makeCompletion('x')]);
      const params = { model: 'gpt-4o', messages: [{ role: 'user' as const, content: 'stat test' }] };

      await manager.wrap(client, params); // miss
      await manager.wrap(client, params); // hit
      await manager.wrap(client, params); // hit

      const stats = await cache.stats();
      expect(stats.hits).toBeGreaterThanOrEqual(2);
      expect(stats.misses).toBeGreaterThanOrEqual(1);
    });
  });
});

