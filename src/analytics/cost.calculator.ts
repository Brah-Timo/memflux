// =============================================================================
// src/analytics/cost.calculator.ts — LLM API cost estimation
// =============================================================================

export interface ModelPricing {
  /** Cost per 1K input tokens in USD */
  inputPer1k: number;
  /** Cost per 1K output tokens in USD */
  outputPer1k: number;
}

export interface CostEstimate {
  inputTokens: number;
  outputTokens: number;
  inputCost: number;
  outputCost: number;
  totalCost: number;
  model: string;
}

/** Published pricing as of 2025 (USD). Update when providers change rates. */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  'gpt-4o':               { inputPer1k: 0.005,   outputPer1k: 0.015   },
  'gpt-4o-mini':          { inputPer1k: 0.00015,  outputPer1k: 0.0006  },
  'gpt-4-turbo':          { inputPer1k: 0.01,     outputPer1k: 0.03    },
  'gpt-4':                { inputPer1k: 0.03,     outputPer1k: 0.06    },
  'gpt-3.5-turbo':        { inputPer1k: 0.0005,   outputPer1k: 0.0015  },
  'gemini-1.5-pro':       { inputPer1k: 0.00125,  outputPer1k: 0.005   },
  'gemini-1.5-flash':     { inputPer1k: 0.000075, outputPer1k: 0.0003  },
  'claude-3-5-sonnet':    { inputPer1k: 0.003,    outputPer1k: 0.015   },
  'claude-3-opus':        { inputPer1k: 0.015,    outputPer1k: 0.075   },
  'text-embedding-3-small': { inputPer1k: 0.00002, outputPer1k: 0      },
  'text-embedding-3-large': { inputPer1k: 0.00013, outputPer1k: 0      },
};

export class CostCalculator {
  private readonly _pricing: Record<string, ModelPricing>;

  constructor(customPricing: Record<string, ModelPricing> = {}) {
    this._pricing = { ...MODEL_PRICING, ...customPricing };
  }

  /**
   * Estimate cost for a single request.
   */
  estimate(model: string, inputTokens: number, outputTokens: number): CostEstimate {
    const pricing = this._pricing[model] ?? { inputPer1k: 0, outputPer1k: 0 };
    const inputCost  = (inputTokens  / 1000) * pricing.inputPer1k;
    const outputCost = (outputTokens / 1000) * pricing.outputPer1k;
    return {
      inputTokens,
      outputTokens,
      inputCost,
      outputCost,
      totalCost: inputCost + outputCost,
      model,
    };
  }

  /**
   * Calculate savings from serving `hits` requests from cache
   * instead of calling the API.
   */
  savings(
    model: string,
    hits: number,
    avgInputTokens: number,
    avgOutputTokens: number
  ): { savedRequests: number; savedCost: number } {
    const perRequest = this.estimate(model, avgInputTokens, avgOutputTokens).totalCost;
    return {
      savedRequests: hits,
      savedCost: hits * perRequest,
    };
  }

  /**
   * Get known pricing for a model, or undefined if not found.
   */
  getPricing(model: string): ModelPricing | undefined {
    return this._pricing[model];
  }

  /**
   * List all models with known pricing.
   */
  knownModels(): string[] {
    return Object.keys(this._pricing);
  }
}

