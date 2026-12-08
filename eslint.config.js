const js = require('@eslint/js');
const tseslint = require('typescript-eslint');
const react = require('eslint-plugin-react');
const hooks = require('eslint-plugin-react-hooks');
const reactNative = require('eslint-plugin-react-native');
const native = require('@react-native/eslint-plugin');
const comments = require('eslint-plugin-eslint-comments');
const jest = require('eslint-plugin-jest');
const globals = require('globals');
const prettier = require('eslint-config-prettier');

module.exports = [
  {ignores: ['**/node_modules/**', '**/Pods/**', '**/build/**', '**/.gradle/**']},
  js.configs.recommended,
  ...tseslint.configs.recommended.map(config => ({
    ...config,
    files: ['**/*.{ts,tsx}'],
  })),
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      globals: {...globals.node, ...globals['react-native']},
      parserOptions: {ecmaFeatures: {jsx: true}},
    },
    settings: {react: {version: 'detect'}},
    plugins: {
      react,
      'react-hooks': hooks,
      'react-native': reactNative,
      '@react-native': native,
      'eslint-comments': comments,
    },
    rules: {
      ...react.configs.recommended.rules,
      ...comments.configs.recommended.rules,
      'react/prop-types': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/no-unknown-property': 'off',
      'react/no-unstable-nested-components': 'warn',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react-native/no-inline-styles': 'warn',
      '@react-native/no-deep-imports': 'warn',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', {argsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_'}],
      '@typescript-eslint/no-shadow': 'warn',
      '@typescript-eslint/no-require-imports': ['error', {allow: ['\\.(png|jpe?g|gif|webp)$']}],
    },
  },
  {
    files: ['**/__tests__/**/*.{ts,tsx}', '**/__mocks__/**/*.{js,ts,tsx}'],
    languageOptions: {globals: globals.jest},
    plugins: {jest},
    rules: {
      ...jest.configs.recommended.rules,
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      'react-native/no-inline-styles': 'off',
    },
  },
  prettier,
];
