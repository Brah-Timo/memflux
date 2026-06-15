import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'storage/redis.store': 'src/storage/redis.store.ts',
    'storage/sqlite.store': 'src/storage/sqlite.store.ts',
    'middleware/index': 'src/middleware/index.ts',
    'adapters/gemini.adapter': 'src/adapters/gemini.adapter.ts',
  },
  format: ['esm', 'cjs'],
  dts: {
    resolve: true,
    compilerOptions: {
      skipLibCheck: true,
    },
  },
  splitting: false,
  sourcemap: true,
  clean: true,
  target: 'node18',
  treeshake: true,
  external: [
    'express',
    'ioredis',
    'better-sqlite3',
    '@google/generative-ai',
  ],
});

