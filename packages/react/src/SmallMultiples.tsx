import { Cursor, type GroupKey, type SampleColumns, splitBy } from '@plotkit/core'
import { countColumns, type PanelGroup, sharesAxis, type SmallMultiplesLayout, type SplitData } from '@plotkit/three'
import { type ReactNode, useMemo } from 'react'

import { Title } from './marks.js'
import { Plot } from './Plot.js'
import { PlotCanvas, type PlotCanvasProps } from './PlotCanvas.js'
import { useInstance } from './useInstance.js'
import { usePlotGrid } from './usePlotGrid.js'
import type { PlotPointerProps } from './usePlotInstance.js'
import { useSharedView } from './useSharedView.js'

/** The props of `<SmallMultiples>`. */
export type SmallMultiplesProps<Data> = SplitData<Data> &
  SmallMultiplesLayout &
  PlotPointerProps &
  Omit<PlotCanvasProps, 'children'> & {
    /** The marks of one plot, from the data of its group. */
    children: (group: PanelGroup<Data>, index: number) => ReactNode
  }

/** Split again for other data only. A list of names written in place is a new one at each render. */
const useGroups = <Data,>(data: Data, by: unknown, names: readonly string[] | undefined): PanelGroup<Data>[] => {
  const key = names === undefined ? null : JSON.stringify(names)

  return useMemo(
    () =>
      splitBy(data as readonly object[], by as GroupKey<object>, key === null ? {} : { names: JSON.parse(key) as string[] }) as unknown as PanelGroup<Data>[],
    [data, by, key],
  )
}

/**
 * A plot for each group of one data set, side by side on one canvas, with axes in common: easier to compare than ten lines in one plot.
 * Pointing at one points at all of them. Keep `data` between renders, and `by` too when it is a function.
 *
 * @example
 * ```tsx
 * import { pickColumns } from '@plotkit/core'
 * import { Axes, Line, SmallMultiples } from '@plotkit/react'
 * const rows = [{ city: 'Brest', day: 1, load: 12 }, { city: 'Brest', day: 2, load: 14 }, { city: 'Lyon', day: 1, load: 18 }]
 * const chart = (
 *   <SmallMultiples data={rows} by="city" columns={2} style={{ height: 300 }}>
 *     {({ data }) => <><Axes x="Day" y="Load" /><Line data={pickColumns(data, { x: 'day', y: 'load' })} /></>}
 *   </SmallMultiples>
 * )
 * ```
 */
export const SmallMultiples = <const Data extends readonly object[] | SampleColumns>(props: SmallMultiplesProps<Data>): ReactNode => {
  const { data, by, names, columns, gap, shared, title, x, y, children, className, style, label, backend, maximumPixelRatio, ref, ...plot } = props
  const groups = useGroups(data as Data, by, names)
  const grid = usePlotGrid({ columns: columns ?? countColumns(groups.length), ...(gap !== undefined && { gap }) })
  const views = { x: useSharedView(x), y: useSharedView(y) }
  const cursor = useInstance(() => new Cursor(), [])

  return (
    <PlotCanvas className={className} style={style} label={label} backend={backend} maximumPixelRatio={maximumPixelRatio} ref={ref}>
      {groups.map((group, i) => (
        <Plot
          key={group.name}
          cursor={cursor}
          {...plot}
          x={sharesAxis(shared, 'x') ? views.x : x}
          y={sharesAxis(shared, 'y') ? views.y : y}
          region={grid.cell(i)}
        >
          {title !== false && <Title {...title} text={group.name} />}
          {children(group, i)}
        </Plot>
      ))}
    </PlotCanvas>
  )
}
