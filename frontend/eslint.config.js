//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config';
import prettierPlugin from 'eslint-plugin-prettier';
import simpleImportSort from 'eslint-plugin-simple-import-sort';

export default [
  {
    // Build output and generated caches (TanStack Start / Nitro).
    ignores: ['.output/**', '.nitro/**', '.tanstack/**', '.vinxi/**'],
  },
  ...tanstackConfig,
  {
    // Root-level JS config files are not part of tsconfig.json (no allowJs),
    // so type-aware linting uses the TypeScript project service's default
    // project for them instead of failing with "file not found in project".
    languageOptions: {
      parserOptions: {
        project: false,
        projectService: {
          allowDefaultProject: ['*.js'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    plugins: {
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      'import/order': 'off',
      'sort-imports': 'off',
    },
  },
  {
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      'prettier/prettier': 'error',
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unnecessary-condition': 'off',
    },
  },
];
