// What the site needs to know about where it lives

export const appName = 'plotkit'

// What search engines and link previews show
export const description =
  'plotkit draws GPU charts for three.js and React: lines of millions of samples, live data, areas, scatters, bars, heatmaps and polar plots, made of small marks you compose, on WebGPU with a WebGL2 fallback.'

// The base path, for URLs Next does not prefix itself (a plain <a>, fetch)
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

// Where the site is served, for absolute URLs: the sitemap, link previews
export const siteUrl = `${process.env.NEXT_PUBLIC_SITE_ORIGIN ?? 'https://romainlg29.github.io'}${basePath}`

export const repository = process.env.NEXT_PUBLIC_REPOSITORY_URL ?? 'https://github.com/Romainlg29/plotkit'

// The playground, published next to the docs
export const playgroundUrl = `${basePath}/playground/`

/** Where a page's markdown is served, for the copy and open buttons: the route's segments, and its URL. */
export const pageMarkdown = (page: { slugs: string[] }) => {
  const segments = [...page.slugs, 'content.md']

  // Fetched by hand, so it needs the base path
  return { segments, url: `${basePath}/llms.mdx/docs/${segments.join('/')}` }
}
