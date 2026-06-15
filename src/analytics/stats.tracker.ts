// =============================================================================
// src/analytics/stats.tracker.ts — Cache usage statistics tracker
// =============================================================================

export interface RequestRecord {
  model: string;
  cached: boolean;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  timestamp: number;
}

export interface AggregatedStats {
  totalRequests: number;
  cachedRequests: number;
  uncachedRequests: number;
  hitRate: number;
  avgLatencyMs: number;
  avgCachedLatencyMs: number;
  avgUncachedLatencyMs: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  byModel: Record<string, ModelStats>;
}

export interface ModelStats {
  requests: number;
  hits: number;
  hitRate: number;
  avgLatencyMs: number;
}

export class StatsTracker {
  private _records: RequestRecord[] = [];
  private readonly _maxRecords: number;

  constructor(maxRecords = 10_000) {
    this._maxRecords = maxRecords;
  }

  record(entry: RequestRecord): void {
    this._records.push(entry);
    if (this._records.length > this._maxRecords) {
      this._records.splice(0, this._records.length - this._maxRecords);
    }
  }

  aggregate(sinceMs?: number): AggregatedStats {
    const records = sinceMs
      ? this._records.filter((r) => r.timestamp >= Date.now() - sinceMs)
      : this._records;

    if (records.length === 0) {
      return {
        totalRequests: 0, cachedRequests: 0, uncachedRequests: 0,
        hitRate: 0, avgLatencyMs: 0, avgCachedLatencyMs: 0, avgUncachedLatencyMs: 0,
        totalInputTokens: 0, totalOutputTokens: 0, byModel: {},
      };
    }

    const cached   = records.filter((r) => r.cached);
    const uncached = records.filter((r) => !r.cached);
    const avg = (arr: RequestRecord[], key: keyof RequestRecord) =>
      arr.length === 0 ? 0 : arr.reduce((s, r) => s + (r[key] as number), 0) / arr.length;

    const byModel: Record<string, ModelStats> = {};
    for (const r of records) {
      if (!byModel[r.model]) byModel[r.model] = { requests: 0, hits: 0, hitRate: 0, avgLatencyMs: 0 };
      byModel[r.model]!.requests++;
      if (r.cached) byModel[r.model]!.hits++;
    }
    for (const m of Object.keys(byModel)) {
      const s = byModel[m]!;
      const modelRecords = records.filter((r) => r.model === m);
      s.hitRate      = s.requests > 0 ? s.hits / s.requests : 0;
      s.avgLatencyMs = avg(modelRecords, 'latencyMs');
    }

    return {
      totalRequests:         records.length,
      cachedRequests:        cached.length,
      uncachedRequests:      uncached.length,
      hitRate:               records.length > 0 ? cached.length / records.length : 0,
      avgLatencyMs:          avg(records,   'latencyMs'),
      avgCachedLatencyMs:    avg(cached,    'latencyMs'),
      avgUncachedLatencyMs:  avg(uncached,  'latencyMs'),
      totalInputTokens:      records.reduce((s, r) => s + r.inputTokens,  0),
      totalOutputTokens:     records.reduce((s, r) => s + r.outputTokens, 0),
      byModel,
    };
  }

  reset(): void {
    this._records = [];
  }

  get recordCount(): number {
    return this._records.length;
  }
}

