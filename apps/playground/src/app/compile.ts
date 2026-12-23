import type { ReactExample, VanillaExample } from './catalog.ts'

/** What an example may import, loaded only when one does. */
const MODULES = new Map<string, () => Promise<object>>([
  ['react', () => import('react')],
  ['react/jsx-runtime', () => import('react/jsx-runtime')],
  ['@plotkit/core', () => import('@plotkit/core')],
  ['@plotkit/three', () => import('@plotkit/three')],
  ['@plotkit/three/nodes', () => import('@plotkit/three/nodes')],
  ['@plotkit/react', () => import('@plotkit/react')],
  ['@plotkit/react/fiber', () => import('@plotkit/react/fiber')],
  ['@react-three/fiber', () => import('@react-three/fiber')],
  ['topojson-client', () => import('topojson-client')],
  ['world-atlas/countries-110m.json', () => import('world-atlas/countries-110m.json')],
  ['three', () => import('three')],
  ['three/webgpu', () => import('three/webgpu')],
  ['three/tsl', () => import('three/tsl')],
])

const REQUIRE = /require\(["']([^"']+)["']\)/g

/** Runs the code of an example and returns what it exports. It rejects with the error of the reader's code. */
export const compile = async (code: string): Promise<ReactExample | VanillaExample> => {
  const { transform } = await import('sucrase')
  const compiled = transform(code, { transforms: ['typescript', 'jsx', 'imports'], jsxRuntime: 'automatic', production: true }).code
  const loaded = new Map<string, object>()

  for (const [, name] of compiled.matchAll(REQUIRE)) {
    const load = MODULES.get(name!)

    if (load === undefined) throw new Error(`"${name}" is not available here. Import from ${[...MODULES.keys()].join(', ')}.`)

    // The copy keeps the export names and says to the compiled code that it was a module
    loaded.set(name!, { ...(await load()), __esModule: true })
  }

  const exported: { default?: ReactExample | VanillaExample } = {}

  // oxlint-disable-next-line typescript/no-implied-eval -- running what the reader typed is what the editor is for
  const run = new Function('require', 'exports', compiled) as (require: (name: string) => unknown, exports: object) => void

  run(name => loaded.get(name), exported)
  if (typeof exported.default !== 'function') throw new Error('Export the example: `export default function Example() { … }`.')

  return exported.default
}
