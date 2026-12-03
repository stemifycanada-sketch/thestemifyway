import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  // 'play' and 'packages' (Stemify Play and its question engine) are not linted yet: bring them under these rules, then remove them here.
  { ignores: ['dist', 'deployments', 'node_modules', 'test-results', 'playwright-report', '.data', 'artifacts', 'play', 'packages'] },
  js.configs.recommended,
  { files: ['public/scroll-proof.js'], languageOptions: { globals: globals.browser } },
  { files: ['**/*.mjs'], languageOptions: { globals: globals.node } },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
)
