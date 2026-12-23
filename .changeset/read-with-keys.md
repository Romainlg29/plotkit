---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

Charts can be read with the keyboard and a screen reader. Add `new KeyRead()`, or `<KeyRead />`, beside the default interactions: the arrows go from value to value and from series to series, the cursor shows each, and a screen reader says it as the axes write it. It works for every mark that draws values, flat and in space.

Every mark takes a `name`, `<Pie>` and `<Gauge>` take `names`, and bars and areas take the `values` that `stackLayers` now returns. `AxisView.describe` writes a value for a tooltip, and `Mark.readParts` makes a mark of your own readable.
