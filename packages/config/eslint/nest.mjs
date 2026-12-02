import globals from 'globals';

import { baseConfig } from './base.mjs';

/** Flat config для застосунку NestJS. */
export const nestConfig = [
  ...baseConfig,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      // Nest спирається на runtime-імпорти для DI-токенів, тому імпорти значень мають лишатися імпортами значень.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];

export default nestConfig;
