// =============================================================================
// src/cache/cache.manager.ts — High-level semantic cache manager
// =============================================================================
//
// Combines memflux storage with optional embedding-based semantic search.
// When an EmbeddingService is provided, semantically similar prompts can
// return cached responses even if the exact text differs.
//
// Peer dependency: openai >= 4.0.0 (only if semantic mode is used)

import type { memflux } from '../cache-mind.js';
import type { EmbeddingService } from '../embeddings/embedding.service.js';
import type { SimilarityEngine } from '../similarity/similarity.engine.js';
import { buildCacheKey } from '../utils/hash.utils.js';

// ─── Minimal OpenAI response shim ────────────────────────────────────────

export interface ChatCompletionMessage {
  role: string;
  content: string | null;
}

export interface ChatCompletion {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: ChatCompletionMessage;
    finish_reason: string | null;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface OpenAIChatClient {
  chat: {
    completions: {
      create(params: {
        model: string;
        messages: ChatCompletionMessage[];
        temperature?: number;
        max_tokens?: number;
        [key: string]: unknown;
      }): Promise<ChatCompletion>;
    };
  };
}

// ─── Options ──────────────────────────────────────────────────────────────

export interface CacheManagerOptions {
  /** TTL for cached responses in ms. Defaults to memflux's defaultTtl. */
  ttl?: number;
  /** Tags applied to all cached responses. */
  tags?: string[];
  /** If true, also cache responses with non-200 finish reasons. Default: false */
  cachePartial?: boolean;
}

// ─── Semantic cache entry ─────────────────────────────────────────────────

interface SemanticEntry {
  embedding: number[];
  cacheKey: string;
}

// ─── Manager ──────────────────────────────────────────────────────────────

export class CacheManager {
  private readonly _cache: memflux;
  private readonly _embedder?: EmbeddingService;
  private readonly _similarity?: SimilarityEngine;
  private readonly _semanticIndex: SemanticEntry[] = [];

  constructor(
    cache: memflux,
    embedder?: EmbeddingService,
    similarity?: SimilarityEngine
  ) {
    this._cache      = cache;
    this._embedder   = embedder;
    this._similarity = similarity;
  }

  /**
   * Attempt to retrieve a cached chat completion.
   * If embedder + similarity are configured, performs semantic search.
   */
  async get(model: string, prompt: string): Promise<ChatCompletion | null> {
    // 1. Exact key lookup
    const exactKey = buildCacheKey(model, prompt);
    const exact    = await this._cache.get<ChatCompletion>(exactKey);
    if (exact) return exact;

    // 2. Semantic lookup (if configured)
    if (this._embedder && this._similarity && this._semanticIndex.length > 0) {
      const queryEmbedding = await this._embedder.embed(prompt);
      const match = this._similarity.findBestMatch(
        queryEmbedding,
        this._semanticIndex.map((e) => ({ embedding: e.embedding, key: e.cacheKey }))
      );
      if (match) {
        return this._cache.get<ChatCompletion>(match.key);
      }
    }

    return null;
  }

  /**
   * Cache a chat completion and optionally index its embedding.
   */
  async set(
    model: string,
    prompt: string,
    response: ChatCompletion,
    options: CacheManagerOptions = {}
  ): Promise<void> {
    if (!options.cachePartial) {
      const finishReason = response.choices[0]?.finish_reason;
      if (finishReason && finishReason !== 'stop' && finishReason !== 'length') return;
    }

    const key = buildCacheKey(model, prompt);
    await this._cache.set(key, response, { ttl: options.ttl, tags: options.tags });

    // Index embedding for semantic search
    if (this._embedder && this._similarity) {
      const embedding = await this._embedder.embed(prompt);
      this._semanticIndex.push({ embedding, cacheKey: key });
    }
  }

  /**
   * Wrap an OpenAI chat.completions.create call with caching.
   */
  async wrap(
    client: OpenAIChatClient,
    params: Parameters<OpenAIChatClient['chat']['completions']['create']>[0],
    options: CacheManagerOptions = {}
  ): Promise<ChatCompletion> {
    const prompt    = params.messages.map((m) => `${m.role}: ${m.content ?? ''}`).join('\n');
    const cached    = await this.get(params.model, prompt);
    if (cached) return cached;

    const response  = await client.chat.completions.create(params);
    await this.set(params.model, prompt, response, options);
    return response;
  }

  /** Clear all cached responses and the semantic index. */
  async clear(): Promise<void> {
    await this._cache.clear();
    this._semanticIndex.splice(0);
  }

  get cache(): memflux { return this._cache; }
  get semanticIndexSize(): number { return this._semanticIndex.length; }
}

