import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import importX from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/playwright-report/**',
      '**/test-results/**',
      'apps/web/public/wasm/**',
    ],
  },
  js.configs.recommended,
  importX.flatConfigs.typescript,
  ...tseslint.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: ['**/*.{ts,tsx}'],
  })),
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'import-x': importX,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'import-x/no-cycle': 'error',
      'import-x/no-default-export': 'error',
    },
  },
  {
    files: [
      '**/vite.config.ts',
      '**/vitest.config.ts',
      '**/playwright.config.ts',
      'eslint.config.js',
      'commitlint.config.js',
    ],
    rules: {
      'import-x/no-default-export': 'off',
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@ygo-gaia/card-data',
              message: 'apps/web must never import the Node card-data pipeline directly.',
            },
          ],
          patterns: [
            {
              group: ['../features/*/*', '../../features/*/*'],
              message: 'Cross-feature imports must go through the feature index.ts public API.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/deck-core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'deck-core must stay pure TypeScript (no React).' },
            { name: 'react-dom', message: 'deck-core must stay pure TypeScript (no DOM).' },
            { name: 'react-router', message: 'deck-core must stay pure TypeScript (no routing).' },
            { name: '@ygo-gaia/web', message: 'deck-core cannot depend on apps/web.' },
            { name: '@ygo-gaia/card-data', message: 'deck-core cannot depend on card-data.' },
            { name: '@ygo-gaia/engine', message: 'deck-core cannot depend on engine.' },
          ],
          patterns: [
            {
              group: ['node:*'],
              message: 'deck-core must stay pure TypeScript with zero Node I/O.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.{js,mjs}', 'packages/card-data/**/*.{ts,mts}'],
    languageOptions: {
      globals: globals.node,
    },
  },
  eslintConfigPrettier,
);
