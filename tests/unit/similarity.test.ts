// =============================================================================
// tests/unit/similarity.test.ts
// =============================================================================

import { cosineSimilarity, normalise, findMostSimilar } from '../../src/similarity/cosine.similarity';
import { dotProduct, dotProductSimilarity } from '../../src/similarity/dot-product.similarity';
import { euclideanDistance, euclideanSimilarity } from '../../src/similarity/euclidean.similarity';
import { SimilarityEngine } from '../../src/similarity/similarity.engine';

const v1 = [1, 0, 0];
const v2 = [0, 1, 0];
const v3 = [1, 0, 0]; // same as v1

describe('cosineSimilarity()', () => {
  it('returns 1 for identical vectors', () => {
    expect(cosineSimilarity(v1, v3)).toBeCloseTo(1, 10);
  });

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(0, 10);
  });

  it('throws for length mismatch', () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow('length mismatch');
  });

  it('throws for empty vectors', () => {
    expect(() => cosineSimilarity([], [])).toThrow();
  });

  it('returns 0 for zero vector', () => {
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });
});

describe('normalise()', () => {
  it('returns unit vector', () => {
    const n = normalise([3, 4]);
    const len = Math.sqrt(n.reduce((s, x) => s + x * x, 0));
    expect(len).toBeCloseTo(1, 10);
  });

  it('returns copy for zero vector', () => {
    expect(normalise([0, 0])).toEqual([0, 0]);
  });
});

describe('findMostSimilar()', () => {
  it('returns index -1 for empty candidates', () => {
    expect(findMostSimilar([1, 0], [])).toEqual({ index: -1, score: -Infinity });
  });

  it('finds the most similar vector', () => {
    const result = findMostSimilar(v1, [v2, v3]);
    expect(result.index).toBe(1); // v3 (same as v1) is at index 1
    expect(result.score).toBeCloseTo(1, 10);
  });
});

describe('dotProduct()', () => {
  it('returns correct dot product', () => {
    expect(dotProduct([1, 2, 3], [4, 5, 6])).toBe(32);
  });

  it('throws for length mismatch', () => {
    expect(() => dotProduct([1, 2], [1])).toThrow();
  });
});

describe('dotProductSimilarity()', () => {
  it('matches dotProduct for unit vectors', () => {
    expect(dotProductSimilarity(v1, v3)).toBeCloseTo(1, 10);
  });
});

describe('euclideanDistance()', () => {
  it('returns 0 for identical vectors', () => {
    expect(euclideanDistance(v1, v3)).toBe(0);
  });

  it('returns correct distance', () => {
    expect(euclideanDistance([0, 0], [3, 4])).toBeCloseTo(5, 10);
  });

  it('throws for length mismatch', () => {
    expect(() => euclideanDistance([1], [1, 2])).toThrow();
  });
});

describe('euclideanSimilarity()', () => {
  it('returns 1 for identical vectors', () => {
    expect(euclideanSimilarity(v1, v3)).toBe(1);
  });

  it('returns value in (0,1] for different vectors', () => {
    const s = euclideanSimilarity([0, 0], [3, 4]);
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(1);
  });
});

describe('SimilarityEngine', () => {
  it('uses cosine by default', () => {
    const engine = new SimilarityEngine();
    expect(engine.metric).toBe('cosine');
  });

  it('compare() returns isMatch:true for identical vectors', () => {
    const engine = new SimilarityEngine('cosine', 0.99);
    const result = engine.compare([1, 0, 0], [1, 0, 0]);
    expect(result.isMatch).toBe(true);
    expect(result.score).toBeCloseTo(1, 10);
  });

  it('compare() returns isMatch:false below threshold', () => {
    const engine = new SimilarityEngine('cosine', 0.99);
    const result = engine.compare([1, 0, 0], [0, 1, 0]);
    expect(result.isMatch).toBe(false);
  });

  it('findBestMatch() returns null for empty candidates', () => {
    const engine = new SimilarityEngine('cosine', 0.9);
    expect(engine.findBestMatch([1, 0], [])).toBeNull();
  });

  it('findBestMatch() finds matching candidate', () => {
    const engine = new SimilarityEngine('cosine', 0.9);
    const match = engine.findBestMatch(
      [1, 0, 0],
      [{ embedding: [0, 1, 0], key: 'k1' }, { embedding: [1, 0, 0], key: 'k2' }]
    );
    expect(match).not.toBeNull();
    expect(match!.key).toBe('k2');
  });

  it('works with dot-product metric', () => {
    const engine = new SimilarityEngine('dot-product', 0.9);
    const result = engine.compare([1, 0], [1, 0]);
    expect(result.metric).toBe('dot-product');
  });

  it('works with euclidean metric', () => {
    const engine = new SimilarityEngine('euclidean', 0.9);
    const result = engine.compare([1, 0], [1, 0]);
    expect(result.metric).toBe('euclidean');
    expect(result.score).toBe(1);
  });
});

