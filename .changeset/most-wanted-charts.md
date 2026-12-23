---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

More charts: `<Treemap>`, `<Sunburst>`, `<Tree>` (an org chart), `<Sankey>`, `<Network>`, `<Funnel>`, `<Gauge>`, `<Waterfall>`, `<Violins>` and `<Shapes>` for maps, each with its class in `@plotkit/three` (`TreemapMark`…). Their layouts are functions of `@plotkit/core`, for marks of your own.

`useHit`, `plot.hit` and the `hit` of pointer events now work in flat plots: they tell which point, slice, tile, node or shape the pointer is on. `<Labels overlap="hide">` leaves out labels that would cover others. `createColorScale` gives values the colours of a ramp.

A polar plot that turns less than a full circle now fills its area: half a pie is twice as large. The edges of `<Polygon>` are smoother.
