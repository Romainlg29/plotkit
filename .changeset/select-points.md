---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

`plot.hit`, `useHit` and the pointer events now also find bars, areas, candles and the nearest line; they were null there before. `<ClickSelect>` and `<LassoSelect>` select what is drawn, `<DragSelect>` does with `onSelectParts`, and `selected` of `<Scatter>` and `<Bars>` fades the rest. For marks of your own: `findNear` and `findInside`, and `click` for interactions.
