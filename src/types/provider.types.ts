// src/types/provider.types.ts

// ─────────────────────────────────────────────────────────────
//  Chat message (OpenAI-compatible)
// ─────────────────────────────────────────────────────────────

export type MessageRole = 'system' | 'user' | 'assistant' | 'function';

export interface ChatMessage {
  role: MessageRole;
  content: string;
  name?: string;
}

// ─────────────────────────────────────────────────────────────
//  Per-call options
// ─────────────────────────────────────────────────────────────

export interface ChatOptions {
  /**
   * Override the default model for this call.
   * e.g. "gpt-4o", "gpt-4o-mini", "gemini-2.0-flash"
   */
  model?: string;
  /**
   * Sampling temperature. Lower = more deterministic.
   * Default: 0.7
   */
  temperature?: number;
  /**
   * Optional system-level instruction prepended to the conversation.
   */
  systemPrompt?: string;
  /**
   * When true, skips cache lookup and always calls the AI API.
   * The fresh response is still stored in cache.
   * Default: false
   */
  bypassCache?: boolean;
  /**
   * Per-call TTL override in seconds.
   * When set, overrides the global TTL for this specific entry.
   */
  ttl?: number;
  /**
   * Maximum tokens for the response.
   */
  maxTokens?: number;
  /**
   * Additional metadata to attach to the cache entry (user-defined).
   */
  tags?: Record<string, string>;
}

// ─────────────────────────────────────────────────────────────
//  Provider pricing
// ─────────────────────────────────────────────────────────────

export interface PricingModel {
  /** USD per 1,000 input tokens */
  inputCostPer1K: number;
  /** USD per 1,000 output tokens */
  outputCostPer1K: number;
}


