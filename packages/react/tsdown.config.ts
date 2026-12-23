import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: { index: 'src/index.ts', fiber: 'src/fiber/index.ts' },
  format: 'esm',
  target: 'es2024',
  platform: 'browser',
  dts: { generator: 'tsrs' },
  clean: true,
  deps: { neverBundle: [/^@plotkit\//, /^three(\/.*)?$/, /^react(\/.*)?$/, '@react-three/fiber'] },
  // Every module here has hooks or state: a server component can still render them
  banner: { js: "'use client'" },
  // Not minified, so the published code reads as it is
  sourcemap: false,
})
