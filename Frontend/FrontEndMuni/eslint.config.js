import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', {
        varsIgnorePattern: '^[A-Z_]',
        // ([_, value]) => ... skips the key on purpose
        destructuredArrayIgnorePattern: '^_',
        // const { confirmPassword, ...payload } = form drops a field on purpose
        ignoreRestSiblings: true,
      }],
      // Swal.fire(title, html, icon): the second argument is rendered as HTML. A
      // value from the API or the user must go in { text } (plain text) instead.
      'no-restricted-syntax': ['error', {
        selector: "CallExpression[callee.object.name='Swal'][callee.property.name='fire'][arguments.1]:not([arguments.1.type='Literal'])",
        message: "El 2.º argumento de Swal.fire es HTML: use Swal.fire({ title, text, icon }) para mostrar datos.",
      }],
    },
  },
  {
    // A context file exports its Provider together with its use...() hook by
    // design. The rule only affects hot reload during development.
    files: ['src/context/**/*.jsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
])
