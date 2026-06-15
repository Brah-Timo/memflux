// =============================================================================
// src/adapters/gemini.adapter.ts — Google Gemini AI caching adapter
// =============================================================================
//
// Peer dependency: @google/generative-ai >= 0.11.0
// Install: npm install @google/generative-ai
//
// Usage:
//   import { GoogleGenerativeAI } from '@google/generative-ai';
//   import { createCache } from 'memflux';
//   import { GeminiCacheAdapter } from 'memflux/adapters/gemini.adapter';
//
//   const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
//   const cache = createCache({ defaultTtl: 5 * 60_000 });
//   const adapter = new GeminiCacheAdapter(genAI, cache);
//   const result = await adapter.generateContent('gemini-1.5-flash', 'Hello!');

import type { memflux } from '../cache-mind.js';
import { hashKey } from '../utils.js';

// ─── Minimal Gemini type shims ────────────────────────────────────────────
// We define only the subset of @google/generative-ai types we actually use,
// so DTS build succeeds even when the peer dep is not installed.

export interface GeminiPart {
  text?: string;
  inlineData?: { data: string; mimeType: string };
}

export interface GeminiContent {
  role: string;
  parts: GeminiPart[];
}

export interface GeminiGenerateContentResult {
  response: {
    text(): string;
    candidates?: Array<{ content: GeminiContent }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
  };
}

export interface GeminiModel {
  generateContent(
    request: string | GeminiContent[] | { contents: GeminiContent[] }
  ): Promise<GeminiGenerateContentResult>;
}

export interface GenerativeAIClient {
  getGenerativeModel(params: { model: string; [key: string]: unknown }): GeminiModel;
}

// ─── Adapter options ─────────────────────────────────────────────────────

export interface GeminiCacheAdapterOptions {
  /**
   * Default TTL in milliseconds for cached Gemini responses.
   * Defaults to the memflux instance's defaultTtl.
   */
  ttl?: number;
  /**
   * Tags applied to every cached response (useful for group invalidation).
   */
  tags?: string[];
  /**
   * If true, include the model name in the cache key.
   * Default: true.
   */
  includeModelInKey?: boolean;
}

// ─── Adapter ─────────────────────────────────────────────────────────────

export class GeminiCacheAdapter {
  private readonly _client: GenerativeAIClient;
  private readonly _cache: memflux;
  private readonly _opts: GeminiCacheAdapterOptions;

  constructor(
    client: GenerativeAIClient,
    cache: memflux,
    options: GeminiCacheAdapterOptions = {}
  ) {
    this._client = client;
    this._cache = cache;
    this._opts = { includeModelInKey: true, ...options };
  }

  /**
   * Generate content from Gemini, using the cache for identical requests.
   *
   * @param modelName   Gemini model identifier (e.g. 'gemini-1.5-flash')
   * @param prompt      Text prompt or structured content array
   * @param modelParams Additional model parameters (passed to getGenerativeModel)
   */
  async generateContent(
    modelName: string,
    prompt: string | GeminiContent[],
    modelParams: Record<string, unknown> = {}
  ): Promise<GeminiGenerateContentResult> {
    const cacheKey = this._buildKey(modelName, prompt, modelParams);

    const cached = await this._cache.get<GeminiGenerateContentResult>(cacheKey);
    if (cached !== null) return cached;

    const model = this._client.getGenerativeModel({ model: modelName, ...modelParams });
    const result = await model.generateContent(
      typeof prompt === 'string' ? prompt : { contents: prompt }
    );

    await this._cache.set(cacheKey, result, {
      ttl: this._opts.ttl,
      tags: this._opts.tags,
    });

    return result;
  }

  /**
   * Invalidate all cached responses for a specific model.
   */
  async invalidateModel(modelName: string): Promise<number> {
    return this._cache.deleteByTags([`model:${modelName}`]);
  }

  /**
   * Return a raw memflux reference for direct cache management.
   */
  get cache(): memflux {
    return this._cache;
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private _buildKey(
    modelName: string,
    prompt: string | GeminiContent[],
    modelParams: Record<string, unknown>
  ): string {
    const parts: unknown[] = [prompt, modelParams];
    if (this._opts.includeModelInKey) parts.unshift(modelName);
    return hashKey(parts);
  }
}

