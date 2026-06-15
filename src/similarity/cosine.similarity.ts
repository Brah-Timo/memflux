// =============================================================================
// src/similarity/cosine.similarity.ts — Cosine similarity between vectors
// =============================================================================

/**
 * Compute cosine similarity between two embedding vectors.
 * Returns a value in [-1, 1]; 1 = identical direction.
 * @throws if vectors have different lengths or are zero-length.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`);
  }
  if (a.length === 0) throw new Error('Cannot compute similarity of empty vectors');

  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot   += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

/**
 * Normalise a vector to unit length.
 */
export function normalise(v: number[]): number[] {
  const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  if (norm === 0) return v.slice();
  return v.map((x) => x / norm);
}

/**
 * Find the index of the most similar vector in `candidates` to `query`.
 * Returns { index, score } where score is the cosine similarity.
 */
export function findMostSimilar(
  query: number[],
  candidates: number[][]
): { index: number; score: number } {
  if (candidates.length === 0) return { index: -1, score: -Infinity };
  let best = { index: 0, score: -Infinity };
  for (let i = 0; i < candidates.length; i++) {
    const score = cosineSimilarity(query, candidates[i]!);
    if (score > best.score) best = { index: i, score };
  }
  return best;
}

