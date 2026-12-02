import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    pool: 'forks',
    // One fork: the test database is a single PGlite engine, so parallel
    // workers would only queue behind each other while fighting over fixtures.
    poolOptions: { forks: { singleFork: true } },
    globalSetup: ['tests/setup/global.ts'],
  },
});
