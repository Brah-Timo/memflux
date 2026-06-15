// =============================================================================
// src/embeddings/embedding.service.ts — OpenAI embedding generation
// =============================================================================
//
// Peer dependency: openai >= 4.0.0
// Install: npm install openai
//
// Usage:
//   import OpenAI from 'openai';
//   import { EmbeddingService } from 'memflux/embeddings';
//   const service = new EmbeddingService(new OpenAI({ apiKey: process.env.OPENAI_API_KEY }));
//   const vector = await service.embed('Hello world');

// ─── Minimal OpenAI type shims ────────────────────────────────────────────
// Defined locally so this file compiles without 'openai' installed.

export interface OpenAIEmbeddingResponse {
  data: Array<{ embedding: number[]; index: number }>;
  model: string;
  usage: { prompt_tokens: number; total_tokens: number };
}

export interface OpenAIClient {
  embeddings: {
    create(params: {
      model: string;
      input: string | string[];
      dimensions?: number;
    }): Promise<OpenAIEmbeddingResponse>;
  };
}

// ─── Service ──────────────────────────────────────────────────────────────

export interface EmbeddingServiceOptions {
  /** Embedding model. Default: 'text-embedding-3-small' */
  model?: string;
  /** Output dimensions (supported by text-embedding-3-*). Default: undefined (model default) */
  dimensions?: number;
  /** Batch size for bulk embedding. Default: 100 */
  batchSize?: number;
}

export class EmbeddingService {
  private readonly _client: OpenAIClient;
  private readonly _model: string;
  private readonly _dimensions?: number;
  private readonly _batchSize: number;

  constructor(client: OpenAIClient, options: EmbeddingServiceOptions = {}) {
    this._client     = client;
    this._model      = options.model ?? 'text-embedding-3-small';
    this._dimensions = options.dimensions;
    this._batchSize  = options.batchSize ?? 100;
  }

  /**
   * Embed a single string. Returns a float32 vector.
   */
  async embed(text: string): Promise<number[]> {
    const results = await this.embedBatch([text]);
    return results[0]!;
  }

  /**
   * Embed multiple strings in batches. Returns one vector per input.
   */
  async embedBatch(texts: string[]): Promise<number[][]> {
    const all: number[][] = [];
    for (let i = 0; i < texts.length; i += this._batchSize) {
      const batch = texts.slice(i, i + this._batchSize);
      const res = await this._client.embeddings.create({
        model: this._model,
        input: batch,
        ...(this._dimensions ? { dimensions: this._dimensions } : {}),
      });
      // Sort by index to preserve order
      const sorted = [...res.data].sort((a, b) => a.index - b.index);
      all.push(...sorted.map((d) => d.embedding));
    }
    return all;
  }

  get model(): string { return this._model; }
}

