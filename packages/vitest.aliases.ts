import { fileURLToPath } from 'node:url'

/** Every workspace package's entry points by folder, with the file each import path resolves to under `src/`. */
const ENTRIES: Record<string, Record<string, string>> = {
  core: { '@plotkit/core': 'index.ts' },
  three: { '@plotkit/three': 'index.ts', '@plotkit/three/nodes': 'nodes/index.ts' },
  react: { '@plotkit/react': 'index.ts', '@plotkit/react/fiber': 'fiber/index.ts' },
}

/**
 * Aliases that run the tests and the playground on the workspace packages' source, so neither loads a build.
 * @example
 * export default defineConfig({ resolve: { alias: plotkitAliases() } })
 */
export const plotkitAliases = (): { find: RegExp; replacement: string }[] =>
  Object.entries(ENTRIES).flatMap(([folder, entries]) =>
    Object.entries(entries).map(([importPath, file]) => ({
      find: new RegExp(`^${importPath.replaceAll(/[/@-]/g, '\\$&')}$`),
      replacement: fileURLToPath(new URL(`./${folder}/src/${file}`, import.meta.url)),
    })),
  )
