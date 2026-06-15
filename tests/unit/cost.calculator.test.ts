// =============================================================================
// tests/unit/cost.calculator.test.ts
// =============================================================================

import { CostCalculator, MODEL_PRICING } from '../../src/analytics/cost.calculator';

describe('CostCalculator', () => {
  let calc: CostCalculator;

  beforeEach(() => {
    calc = new CostCalculator();
  });

  describe('estimate()', () => {
    it('returns zero cost for unknown model', () => {
      const result = calc.estimate('unknown-model', 1000, 500);
      expect(result.totalCost).toBe(0);
      expect(result.inputCost).toBe(0);
      expect(result.outputCost).toBe(0);
    });

    it('calculates cost for gpt-4o correctly', () => {
      // gpt-4o: $0.005/1K input, $0.015/1K output
      const result = calc.estimate('gpt-4o', 1000, 1000);
      expect(result.inputCost).toBeCloseTo(0.005, 6);
      expect(result.outputCost).toBeCloseTo(0.015, 6);
      expect(result.totalCost).toBeCloseTo(0.02, 6);
    });

    it('calculates cost for gpt-4o-mini correctly', () => {
      const result = calc.estimate('gpt-4o-mini', 2000, 500);
      expect(result.inputCost).toBeCloseTo(0.0003, 7);
      expect(result.outputCost).toBeCloseTo(0.0003, 7);
    });

    it('includes model in result', () => {
      expect(calc.estimate('gpt-4o', 100, 100).model).toBe('gpt-4o');
    });

    it('includes token counts in result', () => {
      const r = calc.estimate('gpt-4', 500, 250);
      expect(r.inputTokens).toBe(500);
      expect(r.outputTokens).toBe(250);
    });
  });

  describe('savings()', () => {
    it('returns zero for zero hits', () => {
      const s = calc.savings('gpt-4o', 0, 1000, 500);
      expect(s.savedCost).toBe(0);
      expect(s.savedRequests).toBe(0);
    });

    it('calculates savings correctly for known model', () => {
      const s = calc.savings('gpt-4o', 10, 1000, 1000);
      expect(s.savedRequests).toBe(10);
      expect(s.savedCost).toBeCloseTo(0.2, 5);
    });
  });

  describe('getPricing()', () => {
    it('returns pricing for known model', () => {
      expect(calc.getPricing('gpt-4o')).toBeDefined();
    });

    it('returns undefined for unknown model', () => {
      expect(calc.getPricing('unknown')).toBeUndefined();
    });
  });

  describe('knownModels()', () => {
    it('lists known models', () => {
      const models = calc.knownModels();
      expect(models).toContain('gpt-4o');
      expect(models).toContain('gemini-1.5-flash');
      expect(models.length).toBeGreaterThan(5);
    });
  });

  describe('custom pricing', () => {
    it('allows overriding pricing', () => {
      const custom = new CostCalculator({ 'my-model': { inputPer1k: 0.1, outputPer1k: 0.2 } });
      const r = custom.estimate('my-model', 1000, 1000);
      expect(r.inputCost).toBeCloseTo(0.1, 5);
      expect(r.outputCost).toBeCloseTo(0.2, 5);
    });
  });

  describe('MODEL_PRICING', () => {
    it('exports static pricing table', () => {
      expect(MODEL_PRICING['gpt-4o']).toBeDefined();
      expect(MODEL_PRICING['gpt-4o']!.inputPer1k).toBeGreaterThan(0);
    });
  });
});

