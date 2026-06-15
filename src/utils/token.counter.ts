// =============================================================================
// src/utils/token.counter.ts — Approximate token counting for LLM prompts
// =============================================================================
//
// Uses the GPT-2/GPT-3/GPT-4 approximation:
//   ~4 characters per token for English text
//   ~3 tokens per word for mixed content
//
// For precise counting, use tiktoken or the model provider's own counter.

/**
 * Estimate token count from a string using the 4-chars-per-token heuristic.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  // Whitespace-split word count as primary signal, chars as fallback
  const words = text.trim().split(/\s+/).length;
  const chars = text.length;
  // Blend: ~1.3 tokens/word for English, floor of chars/4
  return Math.max(Math.ceil(words * 1.3), Math.ceil(chars / 4));
}

/**
 * Estimate tokens for an array of chat messages (OpenAI format).
 */
export interface ChatMessage {
  role: string;
  content: string;
}

export function estimateChatTokens(messages: ChatMessage[]): number {
  // Each message has ~4 overhead tokens (role + formatting)
  const overhead = messages.length * 4;
  const content  = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
  return overhead + content + 2; // +2 for reply primer
}

/**
 * Check whether a prompt exceeds a model's context window.
 * @param tokens   Estimated token count
 * @param model    Model name (used to look up context limit)
 * @returns        true if the prompt fits within the window
 */
export function fitsContextWindow(tokens: number, model: string): boolean {
  const limits: Record<string, number> = {
    'gpt-4o':                128_000,
    'gpt-4o-mini':           128_000,
    'gpt-4-turbo':           128_000,
    'gpt-4':                   8_192,
    'gpt-3.5-turbo':          16_385,
    'gemini-1.5-pro':      1_000_000,
    'gemini-1.5-flash':    1_000_000,
    'gemini-1.0-pro':         32_768,
    'claude-3-5-sonnet':     200_000,
    'claude-3-opus':         200_000,
  };
  const limit = limits[model] ?? 128_000; // default: assume 128k
  return tokens <= limit;
}

