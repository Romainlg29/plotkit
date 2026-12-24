---
name: export-charts
description: >
  Use when saving a plotkit chart as a file with three.js and no framework: a PNG, JPEG or WebP to share, an SVG for print, a paper or a
  drawing program, or a picture at another size or resolution than on the page.
metadata:
  purpose: 'Documents the export of charts in @plotkit/three: PlotCanvas.toBlob and toSvg.'
  type: framework
  framework: 'three'
  library: '@plotkit/three'
  library_version: '0.1.0-beta.1'
sources:
  - 'Romainlg29/plotkit:packages/three/src/PlotCanvas.ts'
  - 'Romainlg29/plotkit:packages/three/src/svg/toSvg.ts'
requires:
  - '@plotkit/three#draw-charts'
---

# Save charts as files

`canvas.toBlob()` makes an image, `toSvg(canvas)` an SVG. Both lay the chart out again at the size you ask for, and leave the page as it is.

## Setup

```ts
import { type Chart, toSvg } from '@plotkit/three'

declare const chart: Chart
// As on the page, or laid out at a size of its own: more room gets more ticks, and text keeps its size
export const asShown = chart.canvas.toBlob()
export const forAPost = chart.canvas.toBlob({ width: 1200, height: 630, pixelRatio: 2, background: 'white' })
// A string: put it in a file, or in a page
export const forPrint = toSvg(chart.canvas, { width: 680, height: 420, background: 'white' })
```

The background is transparent without one. `type: 'image/jpeg'` and `quality` make a JPEG.

## Core patterns

### Let the reader download it

```ts
import { type PlotCanvas, toSvg } from '@plotkit/three'

export const download = (canvas: PlotCanvas) => {
  const link = document.createElement('a')

  link.href = URL.createObjectURL(new Blob([toSvg(canvas)], { type: 'image/svg+xml' }))
  link.download = 'chart.svg'
  link.click()
  URL.revokeObjectURL(link.href)
}
```

### What an SVG holds

| Written as shapes and texts | A picture inside the file |
| --- | --- |
| Lines, areas, bars, slices, shapes, axes, colour bars, arrows, streamlines | Heatmaps and density |
| Symbols, up to `maximumShapes` of them (20,000) | A mark with more of them than that |
| The axes and texts of a 3D plot | What stands in space: surfaces, points, volumes |
| | Marks with a shader of your own, and an area that fades over a base that is not level |

- `width: 680` is 18 cm: a CSS pixel is 1/96 inch. Texts keep their size, so lay the chart out as large as it is printed.
- `pictureRatio` is how sharp the pictures are: 3, the default, is about 300 pixels per inch.
- Texts name the font of the page. A machine without it shows another one: use a common font, or turn them into outlines in a drawing program.
- For several files inside one page, give each its own `idPrefix`.
- HTML over the canvas, such as a `Tooltip` or a `Legend`, is in neither file. A `LabelMark` is.

## Common mistakes

- **Before the first frame.** The GPU is not there yet: export after a click, or once `canvas.backend` is not null.
- **An SVG to make a page faster.** Charts on the page are drawn by the GPU, and an SVG of many shapes is slower. It is for files.
- **Light lines on white paper.** A chart from a dark page keeps its colours: give `background`, or set the plot's `ink` before.

## Completion

- [ ] The file has a `background` when it goes on paper
- [ ] Its `width` is that of the print
