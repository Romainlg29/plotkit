# Working on plotkit

Guidance for coding agents and contributors changing this repository. To *use* the library in an app, read the shipped
skills in `packages/*/skills/` instead. [docs/DESIGN.md](docs/DESIGN.md) says why it is built this way and what was measured: read it before an
architectural change.

## Layout

- `packages/core`: `@plotkit/core`, everything that needs neither a renderer nor a framework: scales and ticks, `AxisView`
  (the part of an axis on screen), `SampleSeries` and `GridData` (data, streamed or not), `EnvelopePyramid` and `SeriesWindow`
  (which points a view needs), `Transition` and the page's one frame (`frameScheduler`), `OrbitView` (where a 3D plot is seen from) and `PointSeries` (its points), `src/interactions` (zoom, pan, select and reset, bound to keys, buttons
  and the wheel), `Cursor`, colours, `splitBy` (one data set into groups). It imports nothing.
- `packages/three`: `@plotkit/three`, vanilla three.js classes.
  - `src/Chart.ts`: a canvas with one plot. `src/Plot.ts`: marks over two views, a three.js object. `src/PlotCanvas.ts`: a canvas for plots, `src/PlotPointer.ts` its pointer.
  - `src/PlotGrid.ts`: rows and columns of plots whose areas line up; `src/placeCells.ts` lays them out for a canvas. `src/SmallMultiples.ts`: a plot per group of one data set.
  - `src/marks`: one class per mark, all extending `Mark`; those made of others extend `CompositeMark`.
  - `src/Plot3D.ts`: a `Plot` with a z view and an orbit. `src/SpaceProjection.ts` puts its box on screen. `src/marks3d`: its marks, extending `Mark3D`.
  - `src/transitions`: what a mark draws between two sets of options (`movingOptions` in a mark says which move).
  - `src/overlays`: HTML that follows a plot (`Tooltip`, `Anchor`), all extending `Overlay`.
  - `src/materials`: one shared TSL material per kind of mark. `src/nodes` (`@plotkit/three/nodes`): the parts for marks of an app's own.
  - `src/text`: the glyph atlas. `src/rendering`: the renderer every canvas of the page shares.
- `packages/react`: `@plotkit/react`, components and hooks that wrap those classes. `src/fiber` (`@plotkit/react/fiber`) puts a plot in a
  React Three Fiber scene; nothing else imports Fiber.
- `apps/playground`: Vite app on the libraries' source. `/` is the playground: every file of `src/examples`, listed in
  `src/app/catalog.ts`, running and with its code to edit (`?example=<name>`, `&view=chart` for the chart alone). `/vanilla.html` holds
  the scenes of the browser checks (`?scene=<name>`, `&backend=webgl2`). `tests/run.mjs` drives both in Chromium.
- `apps/docs`: the docs site (Next.js and Fumadocs, a static export to GitHub Pages with the playground under `/playground/`).
  Pages are MDX in `content/docs/<package>/`; live examples are self-contained files in `examples/`, registered in
  `components/live.tsx` and shown with `<Example file="…" />` (a Preview and a Code tab). They import the libraries' source.
  Two scripts write the rest before each build, not committed: `scripts/guides.ts` the Guides, from the packages' skills (add a
  new skill to its `SECTIONS`), and `scripts/reference.ts` the Reference, from the entry points and their doc comments.
- `tools/oxlint-plotkit`: the local oxlint plugin with the rules no published plugin has (listed under Lint).

An import goes one way: `react` → `three` → `core` (lint enforces it). A binding for another framework is another package on
`@plotkit/three`, and needs nothing from `react`.

## Rules

- WebGPU first, with three's WebGL2 fallback: node materials and TSL only, no GLSL or `onBeforeCompile`.
- Full names, no abbreviations (but `fps`, which everyone reads). Units spelled out in public names: `startDegrees`, `xPixels`.
- `protected`, not `#private`, so classes stay extensible.
- Vanilla is first-class: every component wraps the class it is named after and only passes options on. A feature lands in
  `@plotkit/three` (or `core`) first.
- Composition over configuration: a chart is marks and interactions inside a plot. A new look is a new mark or an option of one, never a flag on `Plot`.
- Two plots that must agree share an instance (`AxisView`, `Cursor`): there is no other synchronisation.
- Errors and warnings state the fix (`<Plot> must sit inside <PlotCanvas>`).
- The library makes no network request.
- Performance floor: 60 fps on a phone with a page full of charts. When writing or optimizing hot paths, follow
  [`.claude/skills/optimize-javascript/SKILL.md`](.claude/skills/optimize-javascript/SKILL.md) and
  [`.claude/skills/optimize-webgpu/SKILL.md`](.claude/skills/optimize-webgpu/SKILL.md). In particular:
  - A pan or a zoom writes uniforms, not vertices. What a mark uploads depends on the screen, never on the size of the data.
  - Marks of one kind share one material, so one pipeline: what differs goes in the mesh's vectors (`PlotMesh`).
  - Nothing is drawn, and no frame callback runs, while nothing changes.
- three is pinned to r187. `PlotRenderer` relies on `CanvasTarget`, on a linear `outputColorSpace` skipping the framebuffer pass, and on
  `copyTextureToTexture` being submitted at once (`HeatmapMark`). Re-check those when bumping.

## Lint

`pnpm lint` (oxlint, type-aware, zero warnings, `.oxlintrc.json`) runs in CI. The local plugin `tools/oxlint-plotkit` enforces
the rules above that a machine can check:

- `no-private-fields`: no `#private`; `no-glsl`: no `onBeforeCompile`, `ShaderMaterial`, `RawShaderMaterial` or glsl templates.
- `no-new-in-render`: no `new` inside `useMemo` or `useState`; make the instance with `useInstance`.
- `no-abbreviations`: no `Ms`, `Deg`, `Rad`, `Lng`, `Lat`, `Pos`, `Opts`, `Cfg` or `Btn` in a name.
- `no-hardcoded-urls`: no URL string in `packages/*/src`.
- `no-dotted-compound-parts`: no `Component.Part = …`; every part is a flat export.
- `no-object-dictionaries`: a `Map`, not `object[key] = …` or `delete object[key]`, for an object declared as a dictionary.
- `comment-length`: a `//` or `/* */` comment over 3 lines, or a JSDoc description over 6 lines (`@example` and tags not counted),
  fails; put the long explanation in a skill or `docs/DESIGN.md` and leave a one-line pointer.
- `no-filler-comments`: no "This function", "Here we", "Note that", "Simply", "Basically", "It's important", "Step 1" openings,
  no banner lines (`// -----`), no emoji.
- `no-allocation-in-hot-code`: in a function tagged `/** @hot */` and in a `useFrame`, `useAnimationFrame`, `onFrame` or `onBeforeRender` callback, no object or array
  literals, spread, closures, array methods with callbacks, `new Vector3` and the other math types, template strings,
  `Math.hypot` or `push`. Tag every function that runs per sample or per frame `@hot`.

Fix a violation instead of disabling the rule. When a line cannot be fixed, disable that line only with
`oxlint-disable-next-line` and the reason beside it. Add a rule or change one with a fixture in
`tools/oxlint-plotkit/test/fixtures` and its expected lines in `test/rules.test.mjs` (`pnpm test:lint-plugin`).

### Review checklist for comments

A linter cannot judge what a comment says. In every review, read each new or changed comment and ask:

1. Does it say why (a reason, a constraint, a trap, a measurement), never what the next line already says?
2. Would the code read the same without it? Then delete it.
3. Is it still true after this change (names, numbers, behaviour)?
4. Does a long explanation belong in a skill or `docs/DESIGN.md`, with a one-line pointer here?
5. Is a public export's JSDoc description what a user needs (what it is for, what to pass) rather than how it works inside?

## Releases

The packages publish to npm under the `@plotkit` scope with changesets. A pull request that changes a published package adds
one (`pnpm changeset`, or `pnpm changeset --empty` when users see no difference: CI checks), and its text becomes the
package's `CHANGELOG.md` and the release notes; see [.changeset/README.md](.changeset/README.md). Never publish from a local machine, except the
very first version.

`pnpm-workspace.yaml` holds the supply chain rules for dependencies: a new version waits 3 days, one published with weaker
proof of origin than before is refused, and no dependency runs a script at install. When one blocks an update, check the
package before adding an exception, and name the exact version. Pin actions to a full commit SHA, and never give a job that
runs dependencies' code `id-token: write`.

## Checks

Run before pushing. CI runs all of these on every pull request except the browser checks and the benchmark, which are local
only: run the browser checks yourself when you change anything that draws.

```sh
pnpm format      # oxfmt, the one formatter (CI runs `pnpm format:check`); lint adds the blank lines between statements
pnpm typecheck
pnpm lint        # oxlint, type-aware, zero warnings; `pnpm lint --fix` applies the safe fixes
pnpm duplication && pnpm dead-code   # jscpd and knip: fail on a finding the baselines do not hold
pnpm test        # a few seconds, every package in one run; `pnpm test:changed` runs only what the branch's changes reach
pnpm validate:skills   # the skills' frontmatter, size and links
pnpm check:examples    # every @example in the JSDoc and every example in the skills typechecks
pnpm build
pnpm --filter docs build   # when you change apps/docs, a skill or a doc comment; `pnpm --filter docs dev` serves it
xvfb-run -a node apps/playground/tests/run.mjs   # starts its own server; add names to run some: `run.mjs line gestures`
pnpm benchmark         # what a frame costs the CPU, on the built packages
```

The browser checks draw every scene on WebGPU and on WebGL2, compare the two, and try the gestures, the keys, the editor and the idle
state. They need a headed Chromium (a headless one has no WebGPU device) and Playwright once: `npm i -g playwright@1.63.0 &&
npx playwright@1.63.0 install chromium`, then `NODE_PATH="$(npm root -g)"` in front. Without a GPU they run on SwiftShader, which proves
that the picture is right and says nothing about speed; on a machine with one, set `BROWSER_CHECKS_GPU=1`. Pictures land in
`apps/playground/test-results/`: look at them after a change to a material.

`pnpm typecheck`, `check:examples` and the builds' type declarations run tsrs, the Oxc team's Rust port of TypeScript 7. When a type error looks
wrong, compare with `npx -p typescript@7 tsc --noEmit` in the package's folder.

## Documenting exports

The docs' build fails for an export that misses this. Every export of a package's entry points has a JSDoc description, and every function, class and component a fenced
`@example` that compiles on its own (imports from the public paths, `declare const` for what the app owns; mark a fence
`no-check` only when it cannot). An export that is not part of the entry points says `@internal` instead of an example.

## Keeping the skills current

The skills are part of the public API. When you change a public name, a default, a prop or a behaviour:

1. Update every skill that mentions it (`grep -r <name> packages/*/skills`). Each lists the files it is derived from under
   `sources:` in its frontmatter.
2. Run `pnpm validate:skills` and `pnpm check:examples`: a renamed export fails there.
3. A new feature gets a section in an existing skill, or a new `skills/<task-name>/SKILL.md` with a "Use when…" description,
   under 500 lines. Keep READMEs short: what it is, a quick start, a link to the skills.
