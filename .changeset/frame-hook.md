---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

`useAnimationFrame` calls a function at each frame of the chart around it, like React Three Fiber's `useFrame` for charts on a page. It stops while the chart is off screen, and what it changes is drawn in the same frame. `PlotCanvas.onFrame` does the same without React.
