import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))

// Two pages come out of one build: the site and portal (index.html) and Stemify Play (play/index.html).
export default defineConfig({
  plugins: [react()],
  base: '/thestemifyway/',
  // Set STEMIFY_E2E=1 when building for the browser play-through in play/e2e. Never set it for a real build.
  define: { __PREVIEW_TEST__: JSON.stringify(process.env.STEMIFY_E2E === '1') },
  resolve: { alias: { '@stemify/engine': at('./packages/engine/src/index.ts') } },
  build: { rolldownOptions: { input: { main: at('./index.html'), play: at('./play/index.html') } } },
})
