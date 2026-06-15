// =============================================================================
// tests/unit/cache.manager.test.ts
// =============================================================================

import { memflux } from '../../src/cache-mind';
import { CacheManager } from '../../src/cache/cache.manager';
import type { EmbeddingService } from '../../src/embeddings/embedding.service';
import type { SimilarityEngine } from '../../src/similarity/similarity.engine';
import type { ChatCompletion, OpenAIChatClient } from '../../src/cache/cache.manager';

// ─── Helpers ──────────────────────────────────────────────────────────────

function makememflux(): memflux {
  return new memflux({ defaultTtl: 60_000 });
}

function makeCompletion(content: string, model = 'gpt-4o'): ChatCompletion {
  return {
    id: `chatcmpl-${Math.random().toString(36).slice(2)}`,
    object: 'chat.completion',
    created: Date.now(),
    model,
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
  };
}

function makeOpenAIClient(response: ChatCompletion): OpenAIChatClient {
  return {
    chat: {
      completions: {
        create: jest.fn().mockResolvedValue(response),
      },
    },
  };
}

// ─── CacheManager (exact cache only) ────────────────────────────────────

describe('CacheManager — exact cache', () => {
  let cache: memflux;
  let manager: CacheManager;

  beforeEach(() => {
    cache   = makememflux();
    manager = new CacheManager(cache);
  });

  it('returns null on cache miss', async () => {
    const result = await manager.get('gpt-4o', 'hello');
    expect(result).toBeNull();
  });

  it('stores and retrieves a completion', async () => {
    const completion = makeCompletion('World');
    await manager.set('gpt-4o', 'hello', completion);
    const result = await manager.get('gpt-4o', 'hello');
    expect(result).not.toBeNull();
    expect(result!.choices[0]!.message.content).toBe('World');
  });

  it('uses different keys for different models', async () => {
    const c1 = makeCompletion('from gpt4', 'gpt-4o');
    const c2 = makeCompletion('from gpt3', 'gpt-3.5-turbo');
    await manager.set('gpt-4o', 'prompt', c1);
    await manager.set('gpt-3.5-turbo', 'prompt', c2);

    const r1 = await manager.get('gpt-4o', 'prompt');
    const r2 = await manager.get('gpt-3.5-turbo', 'prompt');
    expect(r1!.choices[0]!.message.content).toBe('from gpt4');
    expect(r2!.choices[0]!.message.content).toBe('from gpt3');
  });

  it('normalises prompt before keying (whitespace)', async () => {
    const completion = makeCompletion('normalised');
    await manager.set('gpt-4o', 'hello  world', completion);
    const result = await manager.get('gpt-4o', 'hello world');
    expect(result).not.toBeNull();
  });

  it('does not cache completion with non-stop finish_reason by default', async () => {
    const partial = makeCompletion('partial');
    partial.choices[0]!.finish_reason = 'content_filter';
    await manager.set('gpt-4o', 'filtered', partial);
    const result = await manager.get('gpt-4o', 'filtered');
    expect(result).toBeNull();
  });

  it('caches partial completion when cachePartial: true', async () => {
    const partial = makeCompletion('partial');
    partial.choices[0]!.finish_reason = 'content_filter';
    await manager.set('gpt-4o', 'filtered2', partial, { cachePartial: true });
    const result = await manager.get('gpt-4o', 'filtered2');
    expect(result).not.toBeNull();
  });

  it('clear() empties the cache and semantic index', async () => {
    await manager.set('gpt-4o', 'some prompt', makeCompletion('x'));
    await manager.clear();
    const result = await manager.get('gpt-4o', 'some prompt');
    expect(result).toBeNull();
    expect(manager.semanticIndexSize).toBe(0);
  });

  it('semanticIndexSize is 0 without embedder', async () => {
    await manager.set('gpt-4o', 'hello', makeCompletion('x'));
    expect(manager.semanticIndexSize).toBe(0);
  });

  it('exposes cache property', () => {
    expect(manager.cache).toBe(cache);
  });
});

// ─── CacheManager.wrap() ─────────────────────────────────────────────────

describe('CacheManager.wrap()', () => {
  let cache: memflux;
  let manager: CacheManager;

  beforeEach(() => {
    cache   = makememflux();
    manager = new CacheManager(cache);
  });

  it('calls client.chat.completions.create on cache miss', async () => {
    const completion = makeCompletion('answer');
    const client     = makeOpenAIClient(completion);
    const params     = { model: 'gpt-4o', messages: [{ role: 'user', content: 'hi' }] };

    const result = await manager.wrap(client, params);
    expect(result.choices[0]!.message.content).toBe('answer');
    expect(client.chat.completions.create).toHaveBeenCalledTimes(1);
  });

  it('returns cached result without calling client on second identical call', async () => {
    const completion = makeCompletion('cached answer');
    const client     = makeOpenAIClient(completion);
    const params     = { model: 'gpt-4o', messages: [{ role: 'user', content: 'cache me' }] };

    const r1 = await manager.wrap(client, params);
    const r2 = await manager.wrap(client, params);

    expect(r1.choices[0]!.message.content).toBe('cached answer');
    expect(r2.choices[0]!.message.content).toBe('cached answer');
    // Client called only once (second call uses cache)
    expect(client.chat.completions.create).toHaveBeenCalledTimes(1);
  });

  it('calls client again for different messages', async () => {
    const client = makeOpenAIClient(makeCompletion('x'));
    await manager.wrap(client, { model: 'gpt-4o', messages: [{ role: 'user', content: 'a' }] });
    await manager.wrap(client, { model: 'gpt-4o', messages: [{ role: 'user', content: 'b' }] });
    expect(client.chat.completions.create).toHaveBeenCalledTimes(2);
  });
});

// ─── CacheManager with EmbeddingService mock ─────────────────────────────

describe('CacheManager — semantic search', () => {
  let cache: memflux;
  let manager: CacheManager;
  let mockEmbedder: jest.Mocked<Pick<EmbeddingService, 'embed' | 'embedBatch' | 'model'>>;
  let mockSimilarity: jest.Mocked<Pick<SimilarityEngine, 'findBestMatch' | 'compare'>>;

  beforeEach(() => {
    cache = makememflux();

    mockEmbedder = {
      embed: jest.fn().mockResolvedValue([1, 0, 0]),
      embedBatch: jest.fn().mockResolvedValue([[1, 0, 0]]),
      model: 'text-embedding-3-small',
    };

    mockSimilarity = {
      findBestMatch: jest.fn().mockReturnValue(null),
      compare: jest.fn().mockReturnValue(0),
    };

    manager = new CacheManager(
      cache,
      mockEmbedder as unknown as EmbeddingService,
      mockSimilarity as unknown as SimilarityEngine
    );
  });

  it('embeds the prompt on set when embedder is configured', async () => {
    const completion = makeCompletion('semantic answer');
    completion.choices[0]!.finish_reason = 'stop';
    await manager.set('gpt-4o', 'semantic prompt', completion);
    expect(mockEmbedder.embed).toHaveBeenCalledWith('semantic prompt');
    expect(manager.semanticIndexSize).toBe(1);
  });

  it('embeds query on get and calls similarity.findBestMatch', async () => {
    // First set to populate semantic index
    const completion = makeCompletion('hit');
    await manager.set('gpt-4o', 'first prompt', completion);
    // Now try semantic get for different prompt
    await manager.get('gpt-4o', 'similar prompt');
    // Should have called embed for the query
    expect(mockEmbedder.embed).toHaveBeenCalledWith('similar prompt');
    expect(mockSimilarity.findBestMatch).toHaveBeenCalled();
  });

  it('returns semantically matched result when findBestMatch returns a key', async () => {
    const completion = makeCompletion('semantic hit');
    await manager.set('gpt-4o', 'exact prompt', completion);

    // The exact key stored
    const storedKey = (manager as any)._semanticIndex[0]?.cacheKey;
    mockSimilarity.findBestMatch.mockReturnValue({ key: storedKey, score: 0.95 });

    const result = await manager.get('gpt-4o', 'semantically similar');
    expect(result).not.toBeNull();
    expect(result!.choices[0]!.message.content).toBe('semantic hit');
  });

  it('clear() resets semantic index', async () => {
    await manager.set('gpt-4o', 'p1', makeCompletion('x'));
    await manager.set('gpt-4o', 'p2', makeCompletion('y'));
    expect(manager.semanticIndexSize).toBe(2);
    await manager.clear();
    expect(manager.semanticIndexSize).toBe(0);
  });
});

