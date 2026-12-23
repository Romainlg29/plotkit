import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: { index: 'src/index.ts', nodes: 'src/nodes/index.ts' },
  format: 'esm',
  target: 'es2024',
  platform: 'browser',
  dts: { generator: 'tsrs' },
  clean: true,
  deps: { neverBundle: [/^@plotkit\//, /^three(\/.*)?$/, /^react(\/.*)?$/, '@react-three/fiber'] },
  // Not minified, so the published code reads as it is
  sourcemap: false,
})
