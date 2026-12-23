import { defineConfig } from 'vitest/config'

import { plotkitAliases } from '../vitest.aliases.ts'

export default defineConfig({
  resolve: { alias: plotkitAliases() },
  test: { environment: 'happy-dom' },
})
