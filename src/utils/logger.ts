// =============================================================================
// src/utils/logger.ts — Structured logger for memflux
// =============================================================================

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  silent: 4,
};

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  data?: unknown;
}

export class Logger {
  private _level: number;
  private readonly _prefix: string;

  constructor(level: LogLevel = 'warn', prefix = 'memflux') {
    this._level = LEVELS[level];
    this._prefix = prefix;
  }

  setLevel(level: LogLevel): void {
    this._level = LEVELS[level];
  }

  private _log(level: LogLevel, message: string, data?: unknown): void {
    if (LEVELS[level] < this._level) return;
    const entry: LogEntry = {
      level,
      message: `[${this._prefix}] ${message}`,
      timestamp: new Date().toISOString(),
      data,
    };
    const fn = level === 'error' ? console.error
              : level === 'warn'  ? console.warn
              : level === 'info'  ? console.info
              : console.debug;
    fn(entry.message, data !== undefined ? data : '');
  }

  debug(message: string, data?: unknown): void { this._log('debug', message, data); }
  info(message: string, data?: unknown): void  { this._log('info',  message, data); }
  warn(message: string, data?: unknown): void  { this._log('warn',  message, data); }
  error(message: string, data?: unknown): void { this._log('error', message, data); }
}

/** Shared singleton logger — configure via memflux_LOG_LEVEL env var. */
export const logger = new Logger(
  (process.env['memflux_LOG_LEVEL'] as LogLevel | undefined) ?? 'warn'
);

