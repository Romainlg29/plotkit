---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

Names that agree from one mark to the next, before the first release on npm:

- The views a mark follows are `xView` and `yView` on every mark: `<Line data={rain} yView={second} />`. They were `x` and `y` on some, which look like data.
- `<BoxPlot>` has `strokeWidth` for its lines, as other marks with a `fill` and a `stroke`. It was `width`.
- A text turns by `angleDegrees`, clockwise. It was `angle`, in radians.
- `<Surface>` colours by `values`, as `<Scatter3D>` and `<Bars3D>` do. It was `colors`.
- `PieMark.findAt` is gone: `plot.hit` and `useHit` tell the slice, as for every mark.

A chart in a container without a height now says so in the console, where it stayed blank without a word.
