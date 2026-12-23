---
'@plotkit/three': minor
'@plotkit/react': minor
---

`PlotCanvas.toBlob` draws a chart at a size of its own, whatever its size on the page: `toBlob({ width: 1200, height: 630, pixelRatio: 2, background: 'white' })`. It also takes a `quality` for JPEG and WebP, and refuses a type the browser cannot write in place of giving a PNG. `<Chart>` and `<Chart3D>` have a `canvasRef` to reach it.
