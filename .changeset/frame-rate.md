---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

`useAnimationFrame` and `PlotCanvas.onFrame` take `fps`, to be called less often than every frame: for a row of a spectrogram or a reading, in place of a timer. With `enabled`, the hook pauses and goes on from the same time.
