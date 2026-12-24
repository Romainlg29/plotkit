# @plotkit/react

## 0.1.0-beta.2

### Minor Changes

- Scientific charts. `<Trend>` draws a line, a curve or a local trend through samples, with its confidence. `<Vectors>` and `<Vectors3D>` draw an arrow at each point of a field, `<Streamlines>` lines that follow it. `<Isosurfaces>` draws the surfaces where a volume has given values, and `<Volume>` all of it as a fog. Each has its class in `@plotkit/three`, and `fitTrend`, `sampleVectorField`, `traceStreamlines`, `VolumeData` and `traceIsosurface` in `@plotkit/core` work without a chart. ([156036d](https://github.com/Romainlg29/plotkit/commit/156036d44a3b864fc6275910467a1225319db37a))
- `<Scatter3D>` can let some of its points stand out: `selected`, by their numbers, or `selectedBox`, a part of space that moves at no cost over a million points. `filterRange` shows only those whose height, or number in `values`, is within a range. ([fc913b7](https://github.com/Romainlg29/plotkit/commit/fc913b7f60c0cd036bec0bfb281d89107badfa39))
- `<SelectionBox3D>`: a box in a 3D chart to drag and resize. Its handles move its sides, its faces slide it, and `onChange` gives its ranges at every move, for the `selectedBox` of a scatter or for `findInside`. ([aafd349](https://github.com/Romainlg29/plotkit/commit/aafd349b410356594e36b2f2b9f9cbc400e9851f))
- `findInside` of a `SampleSeries` or a `PointSeries` gives the points inside a shape, in the values of the data and without a chart: `BoxShape`, `SphereShape`, `CircleShape`, `PolygonShape`, or one of your own. An index, which charts make by themselves, makes pointing at one of a million scattered points far faster; `buildIndex` makes it for your own queries. A lasso in a 3D plot no longer selects points beyond its walls, and `plot.hit` numbers the points of a 3D stream as its series does, as in a flat plot. ([ab172ad](https://github.com/Romainlg29/plotkit/commit/ab172ad2aef40007ddea6269c6750ac1bded6743))
- Small multiples. `SmallMultiples` draws one plot per category of a single data set, with axes, zoom and cursor in common, each axis written once on the outside. `PlotGrid` (`usePlotGrid` in React) lines up any plots of a canvas in rows and columns, whatever room their axes need: give each `region: grid.cell(0)`. `TitleMark` (`<Title>`) writes a line over a plot, and `splitBy` splits rows or lists into groups. ([5e84659](https://github.com/Romainlg29/plotkit/commit/5e846591798a258bb2ff7825562d25802fe7b31d))
- `toSvg(canvas)` writes a chart as an SVG file, for print and drawing programs. Lines, bars, symbols, shapes and axes stay sharp at any size, and texts can still be edited. Heatmaps, marks in space and scatters of many points are pictures inside it, drawn by the GPU at 300 per inch. Charts on the page draw with WebGPU as before. ([0ff848c](https://github.com/Romainlg29/plotkit/commit/0ff848c6faefdaf18de79381be17fdbbe405964c))
- Animated transitions. `transition` on a mark moves it from its old data to the new, and automatic axes with it: bars, lines, areas, points, slices, labels, grids and 3D marks. `keys` follow each sample to its new place, and `appear` grows a chart when it is first shown. `transition` on an `AxisView` or an `OrbitView` makes it glide to a new domain, range or angle, after a reset and with keys. `Transition` moves anything else. Readers who asked their system for less motion see the end at once. ([7acab9d](https://github.com/Romainlg29/plotkit/commit/7acab9d149f5f813fafa64c18d81edbd569fb246))

## 0.1.0-beta.1

### Minor Changes

- Names that agree from one mark to the next, before the first release on npm: ([#24](https://github.com/Romainlg29/plotkit/pull/24))

  - The views a mark follows are `xView` and `yView` on every mark: `<Line data={rain} yView={second} />`. They were `x` and `y` on some, which look like data.
  - `<BoxPlot>` has `strokeWidth` for its lines, as other marks with a `fill` and a `stroke`. It was `width`.
  - A text turns by `angleDegrees`, clockwise. It was `angle`, in radians.
  - `<Surface>` colours by `values`, as `<Scatter3D>` and `<Bars3D>` do. It was `colors`.
  - `PieMark.findAt` is gone: `plot.hit` and `useHit` tell the slice, as for every mark.

  A chart in a container without a height now says so in the console, where it stayed blank without a word.

- 3D charts: `Chart3D` and `Plot3D`, with surfaces, scatters, lines, bars, labels, axes and a crosshair in space (`<Chart3D><Axes3D /><Surface data={heights} /></Chart3D>`). They share canvases, views and interactions with flat plots, turn with `DragOrbit` and `KeyOrbit` on any button or key, and turn together when they share an `OrbitView`. ([3bd8d45](https://github.com/Romainlg29/plotkit/commit/3bd8d45e3eae3818922b5c8e7e3bb608bd816c14))

  `PointSeries` holds points in space, streamed or not. `useHit` and `plot.hit` tell which point the pointer is on. Pointer events carry `z` and `hit`.

- `<Scatter>` colours its points by a number with `ramp` and `valueRange`, and shows some of them with `filterRange`. The GPU does both, so moving a filter over a million points costs nothing. The numbers are the `values` of the data: `new SampleSeries({ x, y, values })`, or `append(x, y, value)` for a stream. ([e4a9bf5](https://github.com/Romainlg29/plotkit/commit/e4a9bf54cada1e517be100c38b09d9047407ed5e))
- `<Density>` (`DensityMark`) shows how many points there are in each place, for millions of them that would hide each other in a scatter. It works with streams and on any scale, and `readCount(x, y)` gives the count for a tooltip. Its counting is `DensityGrid` in `@plotkit/core`. ([043b52f](https://github.com/Romainlg29/plotkit/commit/043b52f7762e7120d05b123abcc2c0d9f69f66cf))
- `useAnimationFrame` calls a function at each frame of the chart around it, like React Three Fiber's `useFrame` for charts on a page. It stops while the chart is off screen, and what it changes is drawn in the same frame. `PlotCanvas.onFrame` does the same without React. ([dcdf332](https://github.com/Romainlg29/plotkit/commit/dcdf3328ae5b9c970092ec1bbbc8da2f42b44b5c))
- `useAnimationFrame` and `PlotCanvas.onFrame` take `fps`, to be called less often than every frame: for a row of a spectrogram or a reading, in place of a timer. With `enabled`, the hook pauses and goes on from the same time. ([cdf67db](https://github.com/Romainlg29/plotkit/commit/cdf67db4ee7dde8588f9dd2362320bee9b3c6bfd))
- `Tooltip` and `Anchor` for plain three.js: HTML that follows the pointer, or stays at a value while the view moves. Add them to a plot as you add marks, and extend `Overlay` for one of your own. `<Tooltip>` and `<Anchor>` now wrap them, and take a `ref`. ([12b0d69](https://github.com/Romainlg29/plotkit/commit/12b0d69d01e61624e64d723000d1bd4d08052648))
- `PlotCanvas.toBlob` draws a chart at a size of its own, whatever its size on the page: `toBlob({ width: 1200, height: 630, pixelRatio: 2, background: 'white' })`. It also takes a `quality` for JPEG and WebP, and refuses a type the browser cannot write in place of giving a PNG. `<Chart>` and `<Chart3D>` have a `canvasRef` to reach it. ([08c2e7e](https://github.com/Romainlg29/plotkit/commit/08c2e7ee1356d2b15c09414cdcc427d6513742a9))
- `<Legend>` lists the marks given a `name`: a click hides one, pointing at it fades the others, and the plot makes room for it. `<ColorBar>` (`ColorBarMark`) shows what the colours of a heatmap, a density, a surface or a scatter stand for. Also new: `mark.fadeTo(amount)`, and `GridData.touch()` after a change in place. A mark with `visible = false` no longer counts for automatic axes. ([bce13c1](https://github.com/Romainlg29/plotkit/commit/bce13c12e082afa7f322a764eb9259e01d97b969))
- A million bars or candles now pan and zoom at 60 fps: `<Bars>` and `<Candlesticks>` only write those in view, and draw the ones too narrow to see as one. `mergeBelow` says how narrow, and `mergeBelow={0}` draws each as before. For marks of your own, `SampleGroups` in `@plotkit/core` makes the choice. ([8d9aa0d](https://github.com/Romainlg29/plotkit/commit/8d9aa0d02ecaf792e31c16ff5f04f9b40e2f4bdf))
- More axes. `createBusinessTimeScale` leaves out weekends, nights and holidays, so that prices follow each other without holes. `createTimeScale` takes a time zone by its name, such as `'Europe/Paris'`, as well as `'local'` and `'utc'`. `createSymmetricLogarithmicScale` is a logarithmic scale that goes through zero, to negative values. ([eea3783](https://github.com/Romainlg29/plotkit/commit/eea378363f5cdb67a4b810788cb8c2ede16e9b86))
- More charts: `<Treemap>`, `<Sunburst>`, `<Tree>` (an org chart), `<Sankey>`, `<Network>`, `<Funnel>`, `<Gauge>`, `<Waterfall>`, `<Violins>` and `<Shapes>` for maps, each with its class in `@plotkit/three` (`TreemapMark`…). Their layouts are functions of `@plotkit/core`, for marks of your own. ([9462231](https://github.com/Romainlg29/plotkit/commit/9462231bb77e6aa1c1bf15ba50299859395da6d7))

  `useHit`, `plot.hit` and the `hit` of pointer events now work in flat plots: they tell which point, slice, tile, node or shape the pointer is on. `<Labels overlap="hide">` leaves out labels that would cover others. `createColorScale` gives values the colours of a ramp.

  A polar plot that turns less than a full circle now fills its area: half a pie is twice as large. The edges of `<Polygon>` are smoother.

- An overview slider: `<RangeSlider>` (`RangeSliderMark`) draws handles over a small chart of all the data, and moves the view of another chart. Its gestures and keys are an interaction, `DragRange`. ([5972041](https://github.com/Romainlg29/plotkit/commit/59720417bdd5b6fcd7b3c2429a8c189e23fea21b))

  A mark can now bring interactions of its own, and an interaction can set the pointer's cursor with `readCursor`.

- Charts can be read with the keyboard and a screen reader. Add `new KeyRead()`, or `<KeyRead />`, beside the default interactions: the arrows go from value to value and from series to series, the cursor shows each, and a screen reader says it as the axes write it. It works for every mark that draws values, flat and in space. ([35561ba](https://github.com/Romainlg29/plotkit/commit/35561baa916d9e5100dd9b15bd15259b0b7f6230))

  Every mark takes a `name`, `<Pie>` and `<Gauge>` take `names`, and bars and areas take the `values` that `stackLayers` now returns. `AxisView.describe` writes a value for a tooltip, and `Mark.readParts` makes a mark of your own readable.

- `plot.hit`, `useHit` and the pointer events now also find bars, areas, candles and the nearest line; they were null there before. `<ClickSelect>` and `<LassoSelect>` select what is drawn, `<DragSelect>` does with `onSelectParts`, and `selected` of `<Scatter>` and `<Bars>` fades the rest. For marks of your own: `findNear` and `findInside`, and `click` for interactions. ([4825151](https://github.com/Romainlg29/plotkit/commit/4825151aec762c601611e5ac12243fc1801f607e))

## 0.1.0-beta.0

### Minor Changes

- Zoom, pan, box zoom, selection and reset are objects (`WheelZoom`, `DragZoom`, `KeyReset`…) and components (`<WheelZoom axes="x" keys="Shift" />`) bound to any key, button or wheel. They replace the `gestures` option. ([7eac9e3](https://github.com/Romainlg29/plotkit/commit/7eac9e331b0014724469146b66d9f93c9813913c))

  New charts: stacked, range and horizontal bars, bars and pies around a centre, bands, smooth and stepped curves, candlesticks, box plots, error bars, contours, segments, and three more scatter symbols.

  A shorter way to a chart: `Chart`, `AxesMark` and `<Axes>`, axes that fit the data, names as an axis, `useNearestSample`, `pickColumns`, `stackLayers`, `createHistogram`, and `CompositeMark` for marks made of others.

- First version: composable GPU charts for three.js and React. Line, area, scatter, bar, band, rule, polygon, heatmap, label,
  grid, axis and crosshair marks, on cartesian and polar plots, with linear, logarithmic and time scales, streams, shared views
  and cursors, and plots inside a React Three Fiber scene. ([f09ef46](https://github.com/Romainlg29/plotkit/commit/f09ef46875f2d9ab36ae34890a265a3bc7fee75e))
