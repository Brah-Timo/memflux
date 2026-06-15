// =============================================================================
// src/storage/sqlite.store.ts — SQLite-backed persistent cache store
// =============================================================================
//
// Peer dependency: better-sqlite3 >= 9.0.0
// Install: npm install better-sqlite3 && npm install -D @types/better-sqlite3
//
// Usage:
//   import Database from 'better-sqlite3';
//   import { SqliteStore } from 'memflux/storage/sqlite.store';
//   const store = new SqliteStore(new Database('./cache.db'));
//   const cache = createCache({ store });

import type { CacheEntry, CacheStore } from '../types.js';
import { isExpired } from '../utils.js';

/**
 * Minimal better-sqlite3 interface subset required by SqliteStore.
 */
export interface SqliteDatabase {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): void;
}

export interface SqliteStatement {
  run(...params: unknown[]): { changes: number };
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
}

export interface SqliteStoreOptions {
  /** Table name for the cache. Default: 'memflux_cache' */
  tableName?: string;
}

interface CacheRow {
  key: string;
  value: string;
  expires_at: number | null;
  tags: string | null;
}

export class SqliteStore implements CacheStore {
  private readonly _db: SqliteDatabase;
  private readonly _table: string;

  constructor(db: SqliteDatabase, options: SqliteStoreOptions = {}) {
    this._db = db;
    this._table = options.tableName ?? 'memflux_cache';
    this._init();
  }

  private _init(): void {
    this._db.exec(`
      CREATE TABLE IF NOT EXISTS ${this._table} (
        key       TEXT PRIMARY KEY,
        value     TEXT NOT NULL,
        expires_at INTEGER,
        tags      TEXT,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
      );
      CREATE INDEX IF NOT EXISTS idx_${this._table}_expires_at
        ON ${this._table}(expires_at);
    `);
  }

  private _purgeExpired(): void {
    this._db.prepare(
      `DELETE FROM ${this._table} WHERE expires_at IS NOT NULL AND expires_at < ?`
    ).run(Date.now());
  }

  async get<T = unknown>(key: string): Promise<CacheEntry<T> | null> {
    this._purgeExpired();
    const row = this._db.prepare(
      `SELECT key, value, expires_at, tags FROM ${this._table} WHERE key = ?`
    ).get(key) as CacheRow | undefined;

    if (!row) return null;
    const entry = JSON.parse(row.value) as CacheEntry<T>;
    entry.expiresAt = row.expires_at ?? undefined;
    entry.tags = row.tags ? JSON.parse(row.tags) : undefined;
    if (isExpired(entry.expiresAt)) {
      await this.delete(key);
      return null;
    }
    return entry;
  }

  async set<T = unknown>(key: string, entry: CacheEntry<T>): Promise<void> {
    const value = JSON.stringify({ value: entry.value, createdAt: entry.createdAt, hits: entry.hits });
    const tagsJson = entry.tags ? JSON.stringify(entry.tags) : null;
    this._db.prepare(
      `INSERT INTO ${this._table}(key, value, expires_at, tags)
       VALUES(?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value, expires_at=excluded.expires_at, tags=excluded.tags`
    ).run(key, value, entry.expiresAt ?? null, tagsJson);
  }

  async delete(key: string): Promise<boolean> {
    const result = this._db.prepare(`DELETE FROM ${this._table} WHERE key = ?`).run(key);
    return result.changes > 0;
  }

  async deleteByTags(tags: string[]): Promise<number> {
    const rows = this._db.prepare(
      `SELECT key, tags FROM ${this._table} WHERE tags IS NOT NULL`
    ).all() as Array<{ key: string; tags: string }>;

    let deleted = 0;
    for (const row of rows) {
      const rowTags: string[] = JSON.parse(row.tags);
      if (rowTags.some((t) => tags.includes(t))) {
        this._db.prepare(`DELETE FROM ${this._table} WHERE key = ?`).run(row.key);
        deleted++;
      }
    }
    return deleted;
  }

  async clear(): Promise<void> {
    this._db.exec(`DELETE FROM ${this._table}`);
  }

  async size(): Promise<number> {
    this._purgeExpired();
    const row = this._db.prepare(`SELECT COUNT(*) as cnt FROM ${this._table}`).get() as { cnt: number };
    return row.cnt;
  }

  async has(key: string): Promise<boolean> {
    const entry = await this.get(key);
    return entry !== null;
  }
}

