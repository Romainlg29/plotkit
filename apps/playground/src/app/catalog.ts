import type { ComponentType } from 'react'

/** What an example's file exports: a React component, or a function that draws in an element and returns how to stop. */
export type ReactExample = ComponentType
export type VanillaExample = (container: HTMLElement) => () => void

export interface ExampleEntry {
  readonly name: string
  readonly title: string
  readonly description: string
  readonly kind: 'react' | 'three'
  /** Too much work to run beside the others in the gallery. */
  readonly isHeavy: boolean
}

export interface ExampleGroup {
  readonly title: string
  readonly entries: readonly ExampleEntry[]
}

const entry = (name: string, title: string, description: string, options: Partial<Pick<ExampleEntry, 'kind' | 'isHeavy'>> = {}): ExampleEntry => ({
  name,
  title,
  description,
  kind: 'react',
  isHeavy: false,
  ...options,
})

export const GROUPS: readonly ExampleGroup[] = [
  {
    title: 'Lines and areas',
    entries: [
      entry('line', 'Lines', 'Two series with a crosshair and a tooltip. The axes fit the data.'),
      entry('legend', 'Legend', 'Point at a name to pick out its line, click it to hide it.'),
      entry('curves', 'Curves', 'Straight, in steps or smooth.'),
      entry('band', 'Range', 'An area between two lines, around a forecast.'),
      entry('stacked-area', 'Stacked areas', 'Layers put on top of each other.'),
      entry('streamgraph', 'Streamgraph', 'Layers around the middle.'),
      entry('sparklines', 'Sparklines', 'Small charts in the rows of a table.'),
      entry('small-multiples', 'Small multiples', 'One chart per city from one list of rows, on the same axes.'),
      entry('time', 'Dates', 'Rows from an API on a time axis.'),
      entry('through-zero', 'Through zero', 'A logarithmic axis for gains and losses.'),
      entry('second-axis', 'Two axes', 'Bars and a line, each with its own scale.'),
    ],
  },
  {
    title: 'Bars',
    entries: [
      entry('grouped-bars', 'Side by side', 'Names on the axis, two bars for each.'),
      entry('stacked-bars', 'Stacked', 'Above zero and below it.'),
      entry('horizontal-bars', 'Across', 'Bars on their side, with values at the end.'),
      entry('transitions', 'Transitions', 'Bars go to their new places, and a view glides to the year.'),
      entry('timeline', 'Timeline', 'Bars from one date to another.'),
      entry('waterfall', 'Waterfall', 'Each bar starts where the last one ended, and totals are worked out.'),
      entry('dumbbell', 'Dumbbell', 'Two values and the way between them.'),
    ],
  },
  {
    title: 'Points and statistics',
    entries: [
      entry('scatter', 'Scatter', 'A hundred thousand points in two draws.'),
      entry('density', 'Density', 'Two million points, as how many there are in each place.', { isHeavy: true }),
      entry('filter', 'Filter', 'Half a million points coloured and filtered by a number, on the GPU.', { isHeavy: true }),
      entry('bubbles', 'Bubbles', 'A size and a colour for each point.'),
      entry('error-bars', 'Error bars', 'How far each value may be off.'),
      entry('histogram', 'Histogram', 'Twenty thousand values counted in ranges.'),
      entry('box-plot', 'Box plot', 'Quartiles, whiskers and outliers from raw values.'),
      entry('violin', 'Violins', 'Shapes as wide as values are common.'),
    ],
  },
  {
    title: 'Hierarchies and flows',
    entries: [
      entry('treemap', 'Treemap', 'Tiles whose areas are their values. Zoom in to read the small ones.'),
      entry('sunburst', 'Sunburst', 'The same kind of tree, as rings.'),
      entry('org-chart', 'Organisation', 'Boxes and lines, laid out from who comes under whom.'),
      entry('sankey', 'Sankey', 'Flows as thick as their values.'),
      entry('network', 'Network', 'Linked things come close together. Zoom in for more names.'),
    ],
  },
  {
    title: 'Progress',
    entries: [
      entry('funnel', 'Funnel', 'How many are left after each stage.'),
      entry('gauge', 'Gauge', 'One value on a part of a ring.'),
      entry('rings', 'Rings', 'Several goals, one around the other.'),
    ],
  },
  {
    title: 'Around a centre',
    entries: [
      entry('donut', 'Donut', 'Parts of a whole, with room between them.'),
      entry('radar', 'Radar', 'Lines and areas on a polar plot.'),
      entry('wind-rose', 'Wind rose', 'Stacked bars on a polar plot.'),
    ],
  },
  {
    title: 'Maps, grids and prices',
    entries: [
      entry('map', 'World map', 'Any GeoJSON, with a colour for each country and cities over it.'),
      entry('calendar', 'Calendar', 'A square for each day of a year.'),
      entry('heatmap', 'Heatmap and contours', 'A grid as colours, with lines of equal height.'),
      entry('spectrogram', 'Spectrogram', 'A new row 30 times a second.'),
      entry('candlesticks', 'Candlesticks', 'Prices over volume, moving together.'),
      entry('business-time', 'Without weekends', 'Daily prices on an axis that skips weekends and holidays.'),
    ],
  },
  {
    title: 'Science',
    entries: [
      entry('trend', 'Trend lines', 'A line, a curve or what is near, with how sure it is.'),
      entry('vectors', 'Arrows', 'Which way a field goes at each place, and how strongly.'),
      entry('streamlines', 'Flow', 'Lines that follow a field, with dashes that move along them.'),
      entry('isosurface', 'Isosurfaces', 'Where a field is as strong as the slider says.'),
      entry('volume', 'Volume', 'Values through space as a fog, thicker where they are higher.'),
      entry('vectors-3d', 'Arrows in space', 'The field of a magnet, and its strength at each arrow.'),
    ],
  },
  {
    title: 'In space',
    entries: [
      entry('surface', 'Surface', 'A grid of heights. Drag to turn it, point at it to read it.'),
      entry('surface-map', 'Landscape', 'Lines of equal height, over the same grid laid flat.'),
      entry('scatter-3d', 'Points in space', 'Three measures of each flower, and a tooltip for each.'),
      entry('nearby-points', 'Points near another', 'Click a star for those within some light years of it.'),
      entry('selection-box', 'A box to select with', 'Drag a handle or a face. A million points follow.', { isHeavy: true }),
      entry('bars-3d', 'Bars in space', 'A bar for each day and hour.'),
      entry('line-3d', 'Paths in space', 'Two that start together and part. New points come with each frame.'),
      entry('linked-orbits', 'Turned together', 'Two 3D plots and a flat one on a canvas, sharing their views.'),
      entry('orbit-keys', 'Turned with your own keys', 'Turn, move and zoom are components too.'),
      entry('live-surface', 'Live surface', 'A new row 30 times a second.'),
      entry('million-3d', 'A million points in space', 'A galaxy to turn and zoom into.', { isHeavy: true }),
    ],
  },
  {
    title: 'Live',
    entries: [
      entry('live-signal', 'Live signal', '20,000 samples a second.'),
      entry('live-scene', 'Live in a 3D scene', 'A plot on a panel, fed by the useFrame of React Three Fiber.'),
      entry('live-million', 'A live million', 'A million samples a second, as a line and as points.', { isHeavy: true }),
    ],
  },
  {
    title: 'Interactions',
    entries: [
      entry('key-bindings', 'Your own keys', 'Zoom, pan and reset are components: bind each to any key.'),
      entry('read-with-keys', 'Read with the keyboard', 'Arrow keys go from value to value, and a screen reader says each.'),
      entry('range-slider', 'Overview slider', 'All of the data in a small chart, with handles for the part shown.'),
      entry('select-points', 'Select points', 'Click one, or hold Shift and draw around some.'),
      entry('nearest-line', 'Nearest line', 'The tooltip is about the line closest to the pointer.'),
      entry('select-range', 'Select a range', 'Drag over one chart to set what the other shows.'),
      entry('linked', 'Linked charts', 'One view and one cursor for two charts.'),
      entry('drag-limit', 'A limit to drag', 'Take the pointer for a drag of your own.'),
    ],
  },
  {
    title: 'Images',
    entries: [entry('save-image', 'Save as an image', 'At the size and sharpness you ask for, whatever its size on the page.')],
  },
  {
    title: 'three.js',
    entries: [
      entry('three-line', 'Without React', 'A million samples with the classes alone.', { kind: 'three' }),
      entry('three-small-multiples', 'Small multiples', 'One plot per machine from three lists.', { kind: 'three' }),
      entry('three-transitions', 'Transitions', 'New data, new points and new angles, over a moment.', { kind: 'three' }),
      entry('three-legend', 'Legend and colour bar', 'Names of marks, and what colours stand for.', { kind: 'three' }),
      entry('three-tooltip', 'A tooltip', 'HTML at the pointer, and a button at a value.', { kind: 'three' }),
      entry('three-range-slider', 'An overview slider', 'One chart that moves the view of another.', { kind: 'three' }),
      entry('three-stream', 'A stream', 'Append to it: the chart draws by itself.', { kind: 'three' }),
      entry('three-keys', 'An interaction of your own', 'Double click to leave a pin.', { kind: 'three' }),
      entry('three-surface', 'A surface', 'A 3D chart with the classes alone.', { kind: 'three' }),
      entry('three-isosurface', 'An isosurface', 'Traced from 700,000 values.', { kind: 'three' }),
      entry('three-composite', 'A mark of your own', 'Two marks made into one.', { kind: 'three' }),
      entry('scene', 'In a 3D scene', 'The same marks with React Three Fiber.'),
    ],
  },
]

const entries = new Map(GROUPS.flatMap(group => group.entries).map(example => [example.name, example]))

export const findEntry = (name: string | null): ExampleEntry | null => (name === null ? null : (entries.get(name) ?? null))

const modules = import.meta.glob<{ default: ReactExample | VanillaExample }>('../examples/*.{ts,tsx}')
const sources = import.meta.glob<string>('../examples/*.{ts,tsx}', { query: '?raw', import: 'default' })

const readFile = ({ name, kind }: ExampleEntry): string => `../examples/${name}.${kind === 'react' ? 'tsx' : 'ts'}`

/** The example as it was built with the page: nothing to compile. */
export const loadExample = async (example: ExampleEntry): Promise<ReactExample | VanillaExample> => (await modules[readFile(example)]!()).default

export const loadSource = (example: ExampleEntry): Promise<string> => sources[readFile(example)]!()
