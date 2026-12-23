import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { plotkitAliases } from '../../packages/vitest.aliases.ts'

const page = (name: string): string => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  // GitHub Pages serves it beside the docs, under /<repository>/playground/
  base: process.env.PLAYGROUND_BASE ?? '/',
  plugins: [react()],
  build: { rolldownOptions: { input: { react: page('index.html'), vanilla: page('vanilla.html') } } },
  // The libraries' source, with no build to wait for
  resolve: { alias: plotkitAliases() },
  optimizeDeps: { include: ['three', 'three/tsl', 'three/webgpu', '@react-three/fiber', '@react-three/fiber/extension', 'react', 'react-dom/client'] },
  server: { port: 5173 },
})
