import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'dist/', 'build/', 'coverage/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.test.js', '**/__tests__/**/*.js', 'tests/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.jest, // use globals.vitest or globals.mocha if that's your runner
      },
    },
  },
];