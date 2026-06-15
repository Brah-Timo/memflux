// =============================================================================
// src/similarity/similarity.engine.ts — Pluggable similarity engine
// =============================================================================

import { cosineSimilarity }      from './cosine.similarity.js';
import { dotProductSimilarity }  from './dot-product.similarity.js';
import { euclideanSimilarity }   from './euclidean.similarity.js';

export type SimilarityMetric = 'cosine' | 'dot-product' | 'euclidean';

export interface SimilarityResult {
  score: number;
  metric: SimilarityMetric;
  isMatch: boolean;
}

export class SimilarityEngine {
  private readonly _metric: SimilarityMetric;
  private readonly _threshold: number;

  constructor(metric: SimilarityMetric = 'cosine', threshold = 0.92) {
    this._metric    = metric;
    this._threshold = threshold;
  }

  /**
   * Compute similarity between two embedding vectors.
   */
  compare(a: number[], b: number[]): SimilarityResult {
    let score: number;
    switch (this._metric) {
      case 'cosine':       score = cosineSimilarity(a, b);      break;
      case 'dot-product':  score = dotProductSimilarity(a, b);  break;
      case 'euclidean':    score = euclideanSimilarity(a, b);   break;
    }
    return { score, metric: this._metric, isMatch: score >= this._threshold };
  }

  /**
   * Find the best matching vector from a list of candidates.
   * Returns null if no candidate meets the threshold.
   */
  findBestMatch(
    query: number[],
    candidates: Array<{ embedding: number[]; key: string }>
  ): { key: string; score: number } | null {
    let best: { key: string; score: number } | null = null;
    for (const candidate of candidates) {
      const { score, isMatch } = this.compare(query, candidate.embedding);
      if (isMatch && (!best || score > best.score)) {
        best = { key: candidate.key, score };
      }
    }
    return best;
  }

  get threshold(): number { return this._threshold; }
  get metric(): SimilarityMetric { return this._metric; }
}

