---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

A million bars or candles now pan and zoom at 60 fps: `<Bars>` and `<Candlesticks>` only write those in view, and draw the ones too narrow to see as one. `mergeBelow` says how narrow, and `mergeBelow={0}` draws each as before. For marks of your own, `SampleGroups` in `@plotkit/core` makes the choice.
