// =============================================================================
// src/similarity/dot-product.similarity.ts — Dot-product similarity
// =============================================================================

/**
 * Raw dot product of two vectors.
 * For unit-normalised vectors this equals cosine similarity.
 */
export function dotProduct(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`);
  }
  return a.reduce((sum, ai, i) => sum + ai * b[i]!, 0);
}

/**
 * Dot-product similarity — best used with pre-normalised embeddings
 * (e.g. OpenAI text-embedding-3 models are already unit-normalised).
 */
export function dotProductSimilarity(a: number[], b: number[]): number {
  return dotProduct(a, b);
}

