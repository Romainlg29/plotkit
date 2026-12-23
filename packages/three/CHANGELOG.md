# @plotkit/three

## 0.1.0-beta.0

### Minor Changes

- Zoom, pan, box zoom, selection and reset are objects (`WheelZoom`, `DragZoom`, `KeyReset`…) and components (`<WheelZoom axes="x" keys="Shift" />`) bound to any key, button or wheel. They replace the `gestures` option. ([7eac9e3](https://github.com/Romainlg29/plotkit/commit/7eac9e331b0014724469146b66d9f93c9813913c))

  New charts: stacked, range and horizontal bars, bars and pies around a centre, bands, smooth and stepped curves, candlesticks, box plots, error bars, contours, segments, and three more scatter symbols.

  A shorter way to a chart: `Chart`, `AxesMark` and `<Axes>`, axes that fit the data, names as an axis, `useNearestSample`, `pickColumns`, `stackLayers`, `createHistogram`, and `CompositeMark` for marks made of others.

- First version: composable GPU charts for three.js and React. Line, area, scatter, bar, band, rule, polygon, heatmap, label,
  grid, axis and crosshair marks, on cartesian and polar plots, with linear, logarithmic and time scales, streams, shared views
  and cursors, and plots inside a React Three Fiber scene. ([f09ef46](https://github.com/Romainlg29/plotkit/commit/f09ef46875f2d9ab36ae34890a265a3bc7fee75e))
