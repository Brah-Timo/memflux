// =============================================================================
// tests/gemini.adapter.test.ts — GeminiCacheAdapter tests
// =============================================================================

import { GeminiCacheAdapter } from '../src/adapters/gemini.adapter';
import { memflux } from '../src/cache-mind';
import type {
  GenerativeAIClient,
  GeminiModel,
  GeminiGenerateContentResult,
} from '../src/adapters/gemini.adapter';

function makeResult(text: string): GeminiGenerateContentResult {
  return {
    response: {
      text: () => text,
      candidates: [],
      usageMetadata: { totalTokenCount: 10 },
    },
  };
}

function makeClient(generateFn: jest.Mock): GenerativeAIClient {
  const model: GeminiModel = { generateContent: generateFn };
  return { getGenerativeModel: jest.fn().mockReturnValue(model) };
}

describe('GeminiCacheAdapter', () => {
  let cache: memflux;

  beforeEach(() => {
    cache = new memflux({ defaultTtl: 60_000 });
  });

  it('calls the model on the first request', async () => {
    const generate = jest.fn().mockResolvedValue(makeResult('Hello!'));
    const client = makeClient(generate);
    const adapter = new GeminiCacheAdapter(client, cache);

    const result = await adapter.generateContent('gemini-1.5-flash', 'Hi');
    expect(result.response.text()).toBe('Hello!');
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('returns cached response without calling model again', async () => {
    const generate = jest.fn().mockResolvedValue(makeResult('Cached!'));
    const client = makeClient(generate);
    const adapter = new GeminiCacheAdapter(client, cache);

    await adapter.generateContent('gemini-1.5-flash', 'Same prompt');
    const second = await adapter.generateContent('gemini-1.5-flash', 'Same prompt');

    expect(second.response.text()).toBe('Cached!');
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('uses different cache keys for different prompts', async () => {
    const generate = jest.fn()
      .mockResolvedValueOnce(makeResult('R1'))
      .mockResolvedValueOnce(makeResult('R2'));
    const client = makeClient(generate);
    const adapter = new GeminiCacheAdapter(client, cache);

    const r1 = await adapter.generateContent('gemini-1.5-flash', 'prompt A');
    const r2 = await adapter.generateContent('gemini-1.5-flash', 'prompt B');

    expect(r1.response.text()).toBe('R1');
    expect(r2.response.text()).toBe('R2');
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('uses different cache keys for different models', async () => {
    const generate = jest.fn()
      .mockResolvedValueOnce(makeResult('flash'))
      .mockResolvedValueOnce(makeResult('pro'));
    const client = makeClient(generate);
    const adapter = new GeminiCacheAdapter(client, cache);

    const r1 = await adapter.generateContent('gemini-1.5-flash', 'same prompt');
    const r2 = await adapter.generateContent('gemini-1.5-pro', 'same prompt');

    expect(r1.response.text()).toBe('flash');
    expect(r2.response.text()).toBe('pro');
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('exposes the cache instance', () => {
    const client = makeClient(jest.fn());
    const adapter = new GeminiCacheAdapter(client, cache);
    expect(adapter.cache).toBe(cache);
  });

  it('invalidateModel() removes entries by model tag', async () => {
    const generate = jest.fn().mockResolvedValue(makeResult('hi'));
    const client = makeClient(generate);
    const adapter = new GeminiCacheAdapter(client, cache, { tags: ['model:gemini-1.5-flash'] });

    await adapter.generateContent('gemini-1.5-flash', 'prompt');
    await adapter.invalidateModel('gemini-1.5-flash');
    // After invalidation a new call should hit the model
    await adapter.generateContent('gemini-1.5-flash', 'prompt');
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it('passes modelParams to getGenerativeModel', async () => {
    const generate = jest.fn().mockResolvedValue(makeResult('ok'));
    const getModel = jest.fn().mockReturnValue({ generateContent: generate });
    const client: GenerativeAIClient = { getGenerativeModel: getModel };
    const adapter = new GeminiCacheAdapter(client, cache);

    await adapter.generateContent('gemini-1.5-flash', 'hi', { temperature: 0.5 });
    expect(getModel).toHaveBeenCalledWith({ model: 'gemini-1.5-flash', temperature: 0.5 });
  });

  it('handles structured GeminiContent[] prompt', async () => {
    const generate = jest.fn().mockResolvedValue(makeResult('structured'));
    const client = makeClient(generate);
    const adapter = new GeminiCacheAdapter(client, cache);

    const contents = [{ role: 'user', parts: [{ text: 'Hello' }] }];
    const result = await adapter.generateContent('gemini-1.5-flash', contents);
    expect(result.response.text()).toBe('structured');
    expect(generate).toHaveBeenCalledWith({ contents });
  });
});

