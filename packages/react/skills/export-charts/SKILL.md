---
name: export-charts
description: >
  Use when saving a plotkit chart as a file from a React app: a download or share button, a PNG, JPEG or WebP, an SVG for print, a paper or
  a drawing program, or a picture at another size or resolution than on the page.
metadata:
  purpose: 'Documents the export of charts from React: canvasRef, usePlotCanvas, PlotCanvas.toBlob and toSvg.'
  type: framework
  framework: 'react'
  library: '@plotkit/react'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/react/src/Chart.tsx'
  - 'Romainlg29/plotkit:packages/react/src/contexts.ts'
  - 'Romainlg29/plotkit:packages/three/src/PlotCanvas.ts'
  - 'Romainlg29/plotkit:packages/three/src/svg/toSvg.ts'
requires:
  - '@plotkit/react#compose-charts'
---

# Save charts as files in React

`canvasRef` is the canvas of a chart. Its `toBlob` makes an image, and `toSvg` of `@plotkit/three` an SVG. Both lay the chart out again at
the size you ask for, and leave the page as it is.

## Setup

```tsx
import { Axes, Chart, Line } from '@plotkit/react'
import { type PlotCanvas, toSvg } from '@plotkit/three'
import { useRef } from 'react'

export const Shareable = ({ values, save }: { values: Float32Array; save: (file: Blob) => void }) => {
  const canvas = useRef<PlotCanvas>(null)
  const makeImage = async () => {
    if (canvas.current !== null) save(await canvas.current.toBlob({ width: 1200, height: 630, pixelRatio: 2, background: 'white' }))
  }
  const makeDrawing = () => {
    if (canvas.current !== null) save(new Blob([toSvg(canvas.current, { width: 680, background: 'white' })], { type: 'image/svg+xml' }))
  }

  return (
    <>
      <button type="button" onClick={() => void makeImage()}>Share</button>
      <button type="button" onClick={makeDrawing}>Print</button>
      <Chart canvasRef={canvas} style={{ height: 320 }}>
        <Axes />
        <Line data={values} />
      </Chart>
    </>
  )
}
```

The background is transparent without one. `type: 'image/jpeg'` and `quality` make a JPEG. In a component inside the chart,
`usePlotCanvas()` gives the same canvas.

## What an SVG holds

Lines, areas, bars, slices, shapes, axes, arrows and up to 20,000 symbols per mark are shapes, and texts are texts. Heatmaps, density,
larger scatters and what stands in space are pictures inside the file, drawn by the GPU.

- `width: 680` is 18 cm: a CSS pixel is 1/96 inch. Texts keep their size, so lay the chart out as large as it is printed.
- `pictureRatio` is how sharp the pictures are: 3, the default, is about 300 pixels per inch.
- `maximumShapes` is how many symbols a mark may write before it is a picture.
- Texts name the font of the page. A machine without it shows another one: use a common font, or turn them into outlines in a drawing program.
- For several files inside one page, give each its own `idPrefix`.
- HTML over the chart, such as `<Tooltip>`, `<Anchor>` and `<Legend>`, is in neither file. `<Label>` is.

## Common mistakes

- **Before the first frame.** The GPU is not there yet: export in a click, not in an effect.
- **An SVG to make a page faster.** Charts on the page are drawn by the GPU, and an SVG of many shapes is slower. It is for files.
- **Light lines on white paper.** A chart from a dark page keeps its colours: give `background`, or `ink` to the chart.

## Completion

- [ ] The file has a `background` when it goes on paper
- [ ] Its `width` is that of the print
