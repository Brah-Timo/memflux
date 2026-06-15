// =============================================================================
// src/similarity/euclidean.similarity.ts — Euclidean distance similarity
// =============================================================================

/**
 * Euclidean distance between two vectors.
 */
export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`);
  }
  return Math.sqrt(a.reduce((sum, ai, i) => sum + (ai - b[i]!) ** 2, 0));
}

/**
 * Convert Euclidean distance to a similarity score in [0, 1].
 * Closer = higher score.
 */
export function euclideanSimilarity(a: number[], b: number[]): number {
  const dist = euclideanDistance(a, b);
  return 1 / (1 + dist);
}

