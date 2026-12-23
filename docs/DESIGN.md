# How plotkit is built

Why the library is shaped as it is, and what was measured. Change it together with the code it describes.

## Three packages

`@plotkit/core` knows data and axes, `@plotkit/three` draws them, `@plotkit/react` puts them in components. Each imports only
those before it, so a binding for another framework is one more package on `@plotkit/three`. The React package wraps the classes
and adds no behaviour of its own: an option of a mark is a prop of its component.

Fiber is optional. A chart is a flat picture on a canvas of its own size, which a scene renderer, its camera and its frame loop
would only slow down. `@plotkit/react/fiber` is a separate entry for a plot inside a 3D scene.

## A view is an object, and sharing it is the synchronisation

`AxisView` holds which part of an axis is on screen. Plots, marks and gestures all read or move the same instance. Two plots
that pan together are two plots given one view: no group identifiers, events or context. `Cursor` does the same for what the
reader points at.

## What a frame does

1. A view, a series or an option changes. Its plot marks itself, or only the mark concerned, as stale and asks for a frame.
   There is one `requestAnimationFrame` for the page, and none while nothing changes.
2. `Plot.prepare` lays the plot out (axes say how much margin they need) and calls `update` on the stale marks.
3. A mark checks whether the points it uploaded still cover the view. Usually they do, and it writes 16 numbers: the scale and
   offset from positions to pixels, and the area to clip to. The GPU does the rest.

**Few points.** `EnvelopePyramid` keeps the lowest and the highest sample of every bucket of 4, 8, 16… samples. A line with
more samples than pixels draws those two for each pixel, so no spike is lost. `SeriesWindow` writes the buckets in view and
half a view more on each side, so that a pan has something to move into.

**Live data.** A stream is a ring: a sample keeps its slot until one overwrites it. A batch adds itself to the pyramid, each level
made from the one below. A scatter has the same ring on the GPU, so it uploads the slots just written and nothing else. Its
symbols therefore paint in slot order, and the newest can lie under older ones after the ring starts over. A stream seen through a
narrow view would need new origins every few frames, so there the scatter writes only the samples around the view.

**Precision.** A date in milliseconds does not fit in 32 bits. Points are written as offsets from an origin near the view, and
again once the view is far from it.

**Few pipelines.** Marks of one kind share one material. What differs between two of them (colour, width, place) is on the mesh,
in vectors the shader reads through `onObjectUpdate`. Ten lines compile one pipeline.

**No multisampling, no depth.** Every edge is smoothed in the fragment shader from its distance in pixels, which stays right at
any zoom and pixel ratio. Marks paint in order.

**No second pass.** three.js draws into an intermediate target when it has to convert colours at the end. A plot canvas has a
linear output space and shaders that write sRGB, so it draws straight to the canvas, and blending matches CSS. In a scene of
your own, whose renderer does convert, the same shaders write linear light (`Plot.prepare` looks at the renderer).

**Lines without joints.** A segment is a quad, and its fragments measure their distance to it. Where two segments overlap, the
closer one paints the pixel, so a see-through line has no dark dots. Two segments can compute the same distance slightly
differently; a margin of a tenth of a pixel keeps both from giving the pixel up, which showed as holes in dense lines.

**Text.** The browser draws each glyph once, at the exact size it is shown at, into one atlas for the page. Any CSS font
works, nothing is downloaded, and scripts whose letters join are drawn whole.

## One renderer for the page

A GPU device per chart costs memory and start-up time, and browsers allow about 16 WebGL contexts. On WebGPU one
`WebGPURenderer` draws into every canvas through `CanvasTarget`. A WebGL2 context belongs to its own canvas, so there the one
renderer draws into a hidden canvas and the result is copied to a 2D one: one copy per frame, for any number of charts.
If the device is lost, every canvas asks for another and draws again.

## Measured

`pnpm build && pnpm benchmark`, Node 22 on a shared cloud machine, median of 200 frames. This is the CPU's part of a frame. No GPU
was available, so there is no frame rate here, and the browser checks run on a software rasteriser.

| What | CPU time |
| --- | --- |
| Pan or zoom a line of 100,000, 1,000,000 or 10,000,000 samples | about 1 µs |
| The slowest of those 200 frames, when points are written again | about 1 ms or less |
| Writing every point of 1,000,000 instead, as a chart that transforms on the CPU does | 5.8 ms |
| Pan a whole chart: grid, two axes, a line of 1,000,000 samples | 0.06 ms |
| Pan and zoom a scatter of 1,000,000 points | about 3 µs |
| A live line or scatter of 1,000,000 samples, 20,000 more each frame | 0.5 ms |
| A line of 1,000,000 samples, all of them replaced each frame | 6.7 ms |
| First draw of 1,000,000 samples (once) | about 10 ms |
| First draw of 10,000,000 samples (once) | about 100 ms |

A scatter draws every point, so its limit is the GPU. The first draw of a long line builds its pyramid on the main thread.

## Not here yet

- Trails that fade over time (phosphor persistence). A `HeatmapMark` fed with rows shows history in the meantime.
- Building the pyramid of very long series in a worker.
- Bindings for other frameworks, and a documentation site.
