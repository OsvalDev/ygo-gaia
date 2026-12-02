import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'deck-core',
          include: ['packages/deck-core/src/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'card-data',
          include: ['packages/card-data/src/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'engine',
          include: ['packages/engine/src/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'web',
          include: ['apps/web/src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['apps/web/src/test/setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: [
        'packages/deck-core/src/**/*.ts',
        'packages/engine/src/protocol/**/*.ts',
        'packages/engine/src/state/**/*.ts',
        'apps/web/src/**/*.{ts,tsx}',
      ],
      exclude: ['**/*.test.{ts,tsx}', '**/test/**', '**/index.ts', 'apps/web/src/main.tsx'],
      thresholds: {
        'packages/deck-core/src/**/*.ts': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
        },
        'packages/engine/src/protocol/**/*.ts': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
        },
        'packages/engine/src/state/**/*.ts': {
          lines: 90,
          branches: 90,
          functions: 90,
          statements: 90,
        },
        'packages/deck-core/src/validation/**/*.ts': {
          lines: 95,
          branches: 95,
          functions: 95,
          statements: 95,
        },
      },
    },
  },
});
