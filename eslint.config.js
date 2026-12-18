import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
export default [
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react },
    rules: {
      'react/jsx-uses-vars': 'error',
      'react/jsx-key': 'error',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
]
