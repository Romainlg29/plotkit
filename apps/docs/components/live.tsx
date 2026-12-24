'use client'

import dynamic from 'next/dynamic'
import { type ComponentType, type FC, useEffect, useRef } from 'react'

const Loading = () => <div className="example-fallback">Starting…</div>

// Browser only: three/webgpu has nothing to render on the server
const load = (module: () => Promise<{ default: ComponentType }>): ComponentType => dynamic(module, { ssr: false, loading: Loading })

/** An example without React: a `mount` function that fills an element and returns its clean-up. */
const loadVanilla = (module: () => Promise<{ mount: (container: HTMLElement) => () => void }>): ComponentType =>
  load(async () => {
    const { mount } = await module()

    const Mounted = () => {
      const container = useRef<HTMLDivElement>(null)

      useEffect(() => mount(container.current!), [])

      return <div ref={container} className="size-full" />
    }

    return { default: Mounted }
  })

/** Every live example, by its file in examples/. */
const EXAMPLES = {
  'first-chart.tsx': load(() => import('@/examples/first-chart')),
  'linked-charts.tsx': load(() => import('@/examples/linked-charts')),
  'live-signal.tsx': load(() => import('@/examples/live-signal')),
  'key-bindings.tsx': load(() => import('@/examples/key-bindings')),
  'range-slider.tsx': load(() => import('@/examples/range-slider')),
  'select-range.tsx': load(() => import('@/examples/select-range')),
  'stacked-area.tsx': load(() => import('@/examples/stacked-area')),
  'candlesticks.tsx': load(() => import('@/examples/candlesticks')),
  'donut.tsx': load(() => import('@/examples/donut')),
  'box-plot.tsx': load(() => import('@/examples/box-plot')),
  'pick-points.tsx': load(() => import('@/examples/pick-points')),
  'drag-a-limit.tsx': load(() => import('@/examples/drag-a-limit')),
  'grouped-bars.tsx': load(() => import('@/examples/grouped-bars')),
  'small-multiples.tsx': load(() => import('@/examples/small-multiples')),
  'transitions.tsx': load(() => import('@/examples/transitions')),
  'waterfall.tsx': load(() => import('@/examples/waterfall')),
  'treemap.tsx': load(() => import('@/examples/treemap')),
  'sunburst.tsx': load(() => import('@/examples/sunburst')),
  'org-chart.tsx': load(() => import('@/examples/org-chart')),
  'sankey.tsx': load(() => import('@/examples/sankey')),
  'network.tsx': load(() => import('@/examples/network')),
  'funnel.tsx': load(() => import('@/examples/funnel')),
  'gauge.tsx': load(() => import('@/examples/gauge')),
  'world-map.tsx': load(() => import('@/examples/world-map')),
  'violins.tsx': load(() => import('@/examples/violins')),
  'running-total.tsx': load(() => import('@/examples/running-total')),
  'polar-plot.tsx': load(() => import('@/examples/polar-plot')),
  'in-a-scene.tsx': load(() => import('@/examples/in-a-scene')),
  'surface.tsx': load(() => import('@/examples/surface')),
  'points-in-space.tsx': load(() => import('@/examples/points-in-space')),
  'bars-in-space.tsx': load(() => import('@/examples/bars-in-space')),
  'trend-line.tsx': load(() => import('@/examples/trend-line')),
  'arrows.tsx': load(() => import('@/examples/arrows')),
  'streamlines.tsx': load(() => import('@/examples/streamlines')),
  'isosurfaces.tsx': load(() => import('@/examples/isosurfaces')),
  'volume.tsx': load(() => import('@/examples/volume')),
  'arrows-in-space.tsx': load(() => import('@/examples/arrows-in-space')),
  'without-react.ts': loadVanilla(() => import('@/examples/without-react')),
  'surface-without-react.ts': loadVanilla(() => import('@/examples/surface-without-react')),
  'lollipops.ts': loadVanilla(() => import('@/examples/lollipops')),
} satisfies Record<string, ComponentType>

export type ExampleFile = keyof typeof EXAMPLES

/** One live example. */
export const Live: FC<{ file: ExampleFile }> = ({ file }) => {
  const Example = EXAMPLES[file]

  return <Example />
}
