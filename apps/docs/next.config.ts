import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'
import { fileURLToPath } from 'node:url'

// GitHub Pages serves a project site under /<repository>/, and the workflow says which. Locally it is the root.
const basePath = (process.env.BASE_PATH ?? '/').replace(/\/$/, '')

/** The part of webpack's configuration the docs change. */
interface WebpackConfiguration {
  cache: unknown
  plugins: object[]
  resolve: { alias: Record<string, string | false | string[]>; extensionAlias?: Record<string, string[]> }
}

/** What Next.js passes beside webpack's configuration, as far as the docs read it. */
interface WebpackContext {
  dev: boolean
  isServer: boolean
  webpack: { IgnorePlugin: new (options: { resourceRegExp: RegExp }) => object }
}

/** A package's source, so the live examples always run the code in the tree, not a build. */
const library = (path: string) => fileURLToPath(new URL(`../../packages/${path}`, import.meta.url))

const config: NextConfig = {
  output: 'export',
  // Only `out` is published: the server's code runs once, to write the pages
  experimental: { serverMinification: false },
  outputFileTracingExcludes: { '*': ['**/*'] },
  basePath,
  // Every page is a folder with an index.html, which any static host serves
  trailingSlash: true,
  images: { unoptimized: true },
  // `pnpm typecheck` covers the site (CI runs it on every pull request), so the build does not check it again
  typescript: { ignoreBuildErrors: true },
  // A second mount would start every example twice
  reactStrictMode: false,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_REPOSITORY_URL: process.env.REPOSITORY_URL ?? 'https://github.com/Romainlg29/plotkit',
  },
  // webpack, not Turbopack: the libraries' source imports './Plot.js' for './Plot.ts', which only webpack's
  // extensionAlias maps (Turbopack has no equivalent yet)
  webpack: (webpackConfig: WebpackConfiguration, { dev, isServer, webpack }: WebpackContext) => {
    // Writing the cache takes 12 s and 1.4 GB, and CI does not keep it
    if (!dev) webpackConfig.cache = false

    webpackConfig.resolve.extensionAlias = { '.js': ['.ts', '.tsx', '.js'] }
    webpackConfig.resolve.alias = {
      ...webpackConfig.resolve.alias,
      '@plotkit/core$': library('core/src/index.ts'),
      '@plotkit/three$': library('three/src/index.ts'),
      '@plotkit/three/nodes$': library('three/src/nodes/index.ts'),
      '@plotkit/react$': library('react/src/index.ts'),
      '@plotkit/react/fiber$': library('react/src/fiber/index.ts'),
    }

    // The charts run in the browser only, so the server's build leaves out their libraries. "Cannot find module 'three'" (or
    // '@plotkit/three') means a server component imports one: load it with `dynamic(…, { ssr: false })`
    if (isServer) {
      webpackConfig.plugins.push(new webpack.IgnorePlugin({ resourceRegExp: /^(?:@plotkit|@react-three|three)(?:\/|$)/ }))
    }

    // With `outputFileTracingExcludes`: no list of the files a Node server would need
    webpackConfig.plugins = webpackConfig.plugins.filter(plugin => plugin.constructor.name !== 'TraceEntryPointsPlugin')

    return webpackConfig
  },
}

export default createMDX()(config)
