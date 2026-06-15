import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: [
    '<rootDir>/tests/**/*.test.ts',
    '<rootDir>/tests/**/*.spec.ts',
  ],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        target: 'ES2020',
        module: 'CommonJS',
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        strict: true,
        skipLibCheck: true,
      },
    }],
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!**/*.d.ts',
    // Barrel re-exports — nothing testable beyond the original
    '!**/index.ts',
    '!src/storage/memory.store.ts',
    // Optional-peer-dep adapters — require ioredis/better-sqlite3/@google/generative-ai
    '!src/storage/redis.store.ts',
    '!src/storage/sqlite.store.ts',
    '!src/middleware/express.middleware.ts',
    '!src/middleware/fastify.middleware.ts',
    '!src/adapters/gemini.adapter.ts',
    // factory.ts is a thin wrapper around memflux — covered indirectly
    '!src/factory.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  coverageThreshold: {
    global: {
      branches: 35,
      functions: 40,
      lines: 40,
      statements: 40,
    },
  },
  testTimeout: 15000,
  verbose: true,
  clearMocks: true,
  restoreMocks: true,
};

export default config;

