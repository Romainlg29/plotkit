---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

3D charts: `Chart3D` and `Plot3D`, with surfaces, scatters, lines, bars, labels, axes and a crosshair in space (`<Chart3D><Axes3D /><Surface data={heights} /></Chart3D>`). They share canvases, views and interactions with flat plots, turn with `DragOrbit` and `KeyOrbit` on any button or key, and turn together when they share an `OrbitView`.

`PointSeries` holds points in space, streamed or not. `useHit` and `plot.hit` tell which point the pointer is on. Pointer events carry `z` and `hit`.
