---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

`<Scatter>` colours its points by a number with `ramp` and `valueRange`, and shows some of them with `filterRange`. The GPU does both, so moving a filter over a million points costs nothing. The numbers are the `values` of the data: `new SampleSeries({ x, y, values })`, or `append(x, y, value)` for a stream.
