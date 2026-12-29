import eslint from '@eslint/js'
import prettierRecommended from 'eslint-plugin-prettier/recommended'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import unusedImports from 'eslint-plugin-unused-imports'
import tseslint from 'typescript-eslint'

export default [
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'storybook-static/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      '.playwright-mcp/**',
      '.codex/**',
      'storage/**',
      '**/.data/**',
      '*.tsbuildinfo',
      '.eslintcache',
      'eslint.config.js',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      react,
      'react-hooks': reactHooks,
      'unused-imports': unusedImports,
    },
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['.storybook/*.ts', '.storybook/*.tsx'],
        },
        tsconfigRootDir: import.meta.dirname,
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/no-extra-semi': 'off',
      '@typescript-eslint/no-empty-function': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/no-deprecated': 'error',
      'no-prototype-builtins': 'off',
      'unused-imports/no-unused-imports': 'error',
      'react/no-unescaped-entities': 'off',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react/prop-types': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/jsx-no-bind': 'error',
      'react/no-array-index-key': 'error',
      'react/no-children-prop': 'off',
      'react/no-unknown-property': 'off',
      'react/jsx-uses-react': 'off',
      'no-fallthrough': 'error',
      'padding-line-between-statements': [
        'error',
        {
          blankLine: 'always',
          prev: ['multiline-const', 'multiline-let', 'multiline-var'],
          next: '*',
        },
      ],
      'no-console': [
        'error',
        {
          allow: ['warn', 'error'],
        },
      ],
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always'],
    },
  },
  {
    files: ['front/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/*.css', '*.css'],
              message:
                'Import a named Linaria styled component from styles.ts instead of a CSS side effect.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/*.css', '*.css'],
              message:
                'Import a named Linaria styled component from styles.ts instead of a CSS side effect.',
            },
            {
              group: ['**/plugins/**', '@local-ai/ui-kit'],
              message:
                'Core code must connect plugins through manifests and contracts.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['plugins/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/*.css', '*.css'],
              message:
                'Import a named Linaria styled component from styles.ts instead of a CSS side effect.',
            },
            {
              group: ['**/core/server/**', '**/core/front/**'],
              message:
                'Plugins may import only published core contracts and entry points.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
      },
    },
  },
  {
    files: ['plugins/ui-kit/front/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/*.css', '*.css'],
              message:
                'Import a named Linaria styled component from styles.ts instead of a CSS side effect.',
            },
            {
              group: ['**/core/server/**', '**/core/front/**'],
              message:
                'Plugins may import only published core contracts and entry points.',
            },
            {
              group: [
                '**/apps/**',
                '**/ThemeProvider/**',
                '@local-ai/plugin-contracts/**',
                '@local-ai/core-front',
              ],
              message:
                'UI kit components must stay isomorphic and independent from application contexts.',
            },
          ],
        },
      ],
    },
  },
  prettierRecommended,
]
