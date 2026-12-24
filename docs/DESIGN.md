# How plotkit is built

Why the library is shaped as it is, and what was measured. Change it together with the code it describes.

## Three packages

`@plotkit/core` knows data and axes, `@plotkit/three` draws them, `@plotkit/react` puts them in components. Each imports only
those before it, so a binding for another framework is one more package on `@plotkit/three`. The React package wraps the classes
and adds no behaviour of its own: an option of a mark is a prop of its component.

Fiber is optional. A chart is a flat picture on a canvas of its own size, which a scene renderer, its camera and its frame loop
would only slow down. `@plotkit/react/fiber` is a separate entry for a plot inside a 3D scene.

## A view is an object, and sharing it is the synchronisation

`AxisView` holds which part of an axis is on screen. Plots, marks and interactions all read or move the same instance. Two plots
that pan together are two plots given one view: no group identifiers, events or context. `Cursor` does the same for what the
reader points at.

A view without a domain fits what is drawn in it. Each plot tells it the extent of its own marks, so a view shared by two plots
fits both, and a plot that goes away takes its part back. Marks keep the range of a series until the series changes, and a mark
that has no data of its own (an axis, a limit) says nothing.

## Interactions are objects, like marks

What the reader can do is a list of `Interaction`s on the plot, not an option of it: `WheelZoom`, `DragPan`, `KeyReset`. Each names
its keys, button and axes, so binding a key needs no code in the library, and an app's own gesture is one more class. One
`InteractionController` per canvas hears the events and gives each to the first interaction that takes it, those that need the
most held keys first: Shift and the wheel can zoom one axis while the wheel alone zooms both.

Interactions hold no plot. They get an `InteractionArea`, the views and the place of the plot on screen, so one can serve several
plots, and the default ones are a single list for the page. Adding any replaces the default ones: a mix would leave the reader
of the code guessing what else a plot does.

Keys go to the plot under the pointer, then to the one with the focus, and never while a field has it. `touch-action` is worked out
from the interactions, so a finger still scrolls the page in the directions that no chart uses.

## A chart is read through its cursor

`KeyRead` goes from value to value with keys. It moves the plot's `Cursor`, so crosshairs, tooltips and linked charts need nothing more,
and writes one line of text in a live region that screen readers say. The usual answer, a hidden table of the data, costs an element per
value, which a line of a million samples cannot pay. Marks say what they hold through `readParts()`, one value at a time and only when
asked: a mark that is never read costs nothing.

It is an interaction to add and not a default. It makes the canvas a stop for Tab and takes the arrow keys, which a page of thirty small
charts must be able to refuse. The canvas is then `role="application"`, or a screen reader would keep the arrows for itself; without it,
the canvas stays an image with a label.

## What a frame does

1. A view, a series or an option changes. Its plot marks itself, or only the mark concerned, as stale and asks for a frame.
   There is one `requestAnimationFrame` for the page, and none while nothing changes. Callbacks of `PlotCanvas.onFrame` run
   first, for every canvas, so what they change is drawn in the same frame even on a canvas that shares a view.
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

**A number per point.** A scatter can colour and filter its points by a third number. The GPU holds that number, not the colour, so another
ramp, range or filter writes four numbers on the mesh. Ramps are rows of one texture for the page, so marks of different ramps share a
pipeline.

**Too many points.** A density mark counts samples in cells of about two pixels, on the CPU: both backends draw the same, the highest count is
known at once, and a tooltip can read a cell. The grid is two views wide and its cells stand still in the data, so a pan and most of a zoom
only move a texture. It counts again when the view leaves the grid or cells are 1.4 times too large or small, which takes about 15 ms for a million samples in no order. A stream remembers the
cell of each sample, and takes it away when it is forgotten.

**Too many bars.** Bars and candles are chosen for the view as the points of a line are, by groups of a power of two samples that stand still in
the data, so a pan does not make them flicker. A group of bars reaches as far as its highest and lowest; a group of candles is the candle
of a longer period. Up to 4096 are all kept instead: that is less work than choosing again.

**Legends are HTML, colour bars are not.** A legend is buttons, for the keyboard and screen readers. A colour bar has nothing to press, so it is a
mark, and is in saved images and scenes too. Both stand beyond the axes: the plot measures them after every axis. Fading a mark writes one
number per mesh, which `writeColor` reads, so pointing at a legend uploads nothing.

**Pointing and selecting.** Both are worked out on the CPU from the data, when asked: nothing is drawn off screen to be read back. Sorted samples
are cut to the pixels around the pointer first. What covers the pointer wins over a line near it, unless the line is within 4 pixels.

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

**Marks made of marks.** Candlesticks, box plots and error bars are `CompositeMark`s: bars, segments and symbols that exist
already, so they add no shader and no pipeline. Caps are a symbol of the scatter, and keep their size at any zoom.

**Diagrams are layouts and marks.** Where the tiles of a treemap or the nodes of a Sankey go is a pure function in `core`, tested without
a renderer. What draws them exists already: tiles, rings and boxes are bars, ribbons and countries are the shapes of one `ShapeMark`. A
layout runs when the data changes, or the size of a treemap, never on a pan or a zoom. Texts in boxes are fitted again as the view moves, since
more of them fit.

**Edges of shapes.** Triangles of a ribbon or a violin are thinner than a pixel, so an edge cannot be softened inside them. Each side of a
polygon has a strip outside it instead, one device pixel wide on screen, that fades out.

**What the pointer is on.** `plot.hit` asks the marks from the top one down, only when someone reads it: a scatter of a million unsorted points
costs nothing to those who never ask.

**Curves.** A smooth or stepped line has its extra points added on the CPU after the samples in view are chosen, and only when there
are fewer samples than pixels. The curve is monotone (Steffen's): it never goes past the samples.

**Transitions move the options.** A mark on its way to new data draws options between the old ones and the new, made on the CPU at each frame, so
every mark that has numbers can move, those made of others too, and no shader knows about it. Each says in `movingOptions` which of its options move.
Automatic axes go from what the old data needed to what the new needs, at the same pace, or bars would leave the plot. Past 100,000 samples the change is
at once: a frame has no room for more. A view has a `transition` of its own, for where it is told to go; what follows the hand never waits. All of
them run on the frame that the page's canvases share, and a reader who wants less motion sees only the end.

**Small multiples are plots in a grid.** `SmallMultiples` only splits data and makes plots; the plots of a `PlotGrid` agree on where their areas start and
end, because the canvas measures them all, then gives each row and column the most that any needs. A plot asks its place (`frame.cell`) whether its
neighbour shows the same `AxisView`: then the axis between them is not written. Sharing the view is what makes an axis common, with no option for it. A
shared automatic view fits all the plots before any is drawn, so the first frame is right.

**Text.** The browser draws each glyph once, at the exact size it is shown at, into one atlas for the page. Any CSS font
works, nothing is downloaded, and scripts whose letters join are drawn whole.

## In space

`Plot3D` is a `Plot` with a third view and an `OrbitView`, on the same canvases. Sharing the orbit is the synchronisation, as with
the other views, and the interactions of a flat plot work because `InteractionArea` knows the orbit.

**Marks project themselves.** A 3D plot has no camera of its own. One matrix on the mesh takes a place in the plot's box to pixels
and a depth, so 2D and 3D plots share a canvas, its camera, the text and the pointer. Lines and symbols keep their size in pixels.
The perspective is fixed to the box: zooming and moving are done to the picture, so nothing ever crosses a near plane, and zooming in
deep keeps the shape of what is seen.

**Depth, and only there.** Flat plots need no depth and smooth their edges themselves. In space, marks hide each other per pixel, which
takes a depth buffer, and an edge that hides what is behind it takes four samples. So 3D canvases use a second shared renderer,
started when the first 3D plot appears. A solid mark turns the coverage its shader worked out into samples and blends within
them, which gives edges near those of a flat plot. A see-through one paints after, over what is there, and writes no depth.

**Points that stand out.** A selection paints a scatter twice from the same buffers: those selected as solid as ever, then the others,
see-through but writing depth. Without it, thousands of faint points add up to a solid cloud. A selected box is two vectors on the mesh, so it can
follow the pointer over any number of points; a list of numbers writes a colour per point.

**A surface is a texture.** The mesh is one row of cells, drawn once per row, and the vertex shader reads heights. New rows of a
stream go into the texture as those of a heatmap do. Slopes for the light come from the neighbours, in the shader.

**Picking is on the CPU.** A point is found by running through them with the matrix the GPU has, all of them or those an index
leaves, a bar and a surface by following the line of sight. Reading a picture back from the GPU would answer frames later. The search runs only when something
follows the cursor.

**Axes stay behind.** The three walls away from the reader have the lines, and values are written along the outer edges of the box.
Which ones those are follows from the orbit. The number of values does not, or they would flicker as the plot turns.

## Fields and volumes

**The maths is in core.** Fitting, following a field and tracing a surface need no renderer, so they run in a worker or a test, and their
results are plain arrays.

**An isosurface is traced on the CPU.** A mesh hides and is hidden, is lit, and costs nothing to turn. The tracer visits each cell once, and cells
share their corners, so a million values take some tens of milliseconds: fast enough for a slider. The table of its cases is generated, and
picks the same diagonal on both sides of a face, which leaves no holes.

**See-through surfaces are drawn in two halves.** All far sides from the outermost level to the innermost, then the near sides back out. For levels
inside each other, that is the order from back to front from anywhere, without sorting a triangle.

**A volume is marched on the GPU.** The mesh is the box, and each pixel reads a 3D texture along its line of sight, from once per place to 256 times. Values are half
floats, which every device filters. Its cost is that of the pixels it covers and not that of its data. It does not read the depth of what is
inside it, which would need a pass of its own: a solid mark inside looks as if it were behind. The CPU follows the same ray for the pointer.

**Arrows bend with the axes.** A vector is given in the units of the data. The slope of both scales at its point turns it into a direction
on screen, in the vertex shader, so panning and zooming write no vertex.

## Finding points in a place

`findInside` of a series answers in the values of the data, so a query needs no chart, and a shape is an object with bounds and a
`contains`. The pointer and the lasso ask in pixels. Both use one index per series: a tree of boxes over points sorted along a Morton
curve. It is made from the data and not from what is drawn, so every plot and every zoom shares it.

Sorting a million points takes more than a frame. A mark that is pointed at therefore makes it in steps of a few milliseconds, and looks at
every point until it is there. It starts only after several looks at points that did not change, so a stream never pays for one. Sorted
samples need none: their x finds them. When a query wants more than a sixteenth of the points, reading all of them in order is faster.

## SVG is for files only

Charts on a page are drawn by the GPU. `toSvg` is a function beside the classes, so an app that never exports does not ship it.

**It reads what the shaders read.** A mark writes nothing for it. Each material has a writer that turns the same instance buffers and vectors into
paths, so a new mark made of the usual parts exports by itself, with its zoom, theme and rounding. A browser check draws scenes both ways and
compares the pixels: a material that changes without its writer fails there.

**What has no writer is a picture.** Grids, volumes, lit things in space, custom shaders and scatters over 20,000 symbols are drawn alone, at 300 pixels
per inch, and placed at their turn between the shapes. In a 3D plot the lines on the walls come first, as nothing is behind them. All that
hides each other shares one picture, and texts come last.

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
| Turn a scatter of 1,000,000 points in space, with its axes | 0.15 ms |
| Turn a surface of 1,000,000 values, with its axes | 0.15 ms |
| A live scatter in space of 1,000,000 points, 20,000 more each frame | 0.45 ms |
| Find which of 1,000,000 points in space the pointer is on | 2 ms, 7 ms until its index is made |
| Find which of 1,000,000 points in space are in a sphere | 0.3 ms with an index, 13 ms without |
| Make that index (once; a chart does it over some 30 moves of the pointer) | about 130 ms |
| Filter a scatter of 1,000,000 points by a number | about 8 µs |
| Pan or zoom the density of 1,000,000 points, without counting again | about 8 µs |
| A live density of 1,000,000 points, 20,000 more each frame | 1.9 ms |
| Pan 1,000,000 bars | about 7 µs, 1 ms when others are chosen |
| Pan 1,000,000 candles | about 14 µs, 2.4 ms when others are chosen |
| Find the nearest of 1,000,000 samples of a line, or the bar, under the pointer | about 1 ms |
| Find what a lasso holds of 1,000,000 points (once, on release) | 0.03 to 0.1 s |
| Trace an isosurface through 1,000,000 values (once per level) | about 25 ms |
| Fit a line to 1,000,000 samples, with its R² (once per change) | about 60 ms |
| Trace a flow with 30 streamlines side by side (once) | about 7 ms |
| First draw of 1,000,000 samples (once) | about 10 ms |
| First draw of 10,000,000 samples (once) | about 100 ms |

A scatter draws every point, so its limit is the GPU. The first draw of a long line builds its pyramid on the main thread.

## Not here yet

- Trails that fade over time (phosphor persistence). A `HeatmapMark` fed with rows shows history in the meantime.
- Building the pyramid of very long series in a worker.
- See-through surfaces and points sorted by distance: they blend in the order they are drawn. Isosurfaces inside each other are the exception.
- Solid marks inside a volume, hidden by the part of it before them.
- A 3D plot inside a scene of your own: `<ScenePlot>` takes flat plots.
- Bindings for other frameworks.
