# Contributing to plotkit

Thanks for helping. Contributions are welcome from people and from coding agents alike: bug reports, fixes, features,
docs, examples, skills. Whoever or whatever writes a pull request, it is reviewed by a maintainer before it is merged,
and held to the same bar.

plotkit is in **beta** (`0.1.0-beta.*`): public APIs can still change, so a pull request may rename or reshape
things when that makes the library clearer. Say so in its description.

## Before you start

- **Bugs**: open an [issue](https://github.com/Romainlg29/plotkit/issues/new/choose) with the steps to reproduce,
  the browser and GPU, and what `plotCanvas.backend` says (WebGPU or WebGL2). A small repository is the fastest way to a fix.
- **Features**: for anything larger than a small fix, open an issue first so we can agree on the shape of the API
  before you write it.
- **Read [AGENTS.md](AGENTS.md)**: the repository's layout, its rules (WebGPU first and TSL only, full names with
  units, `protected` over `#private`, a vanilla class for every React component) and how the checks work. It is written for coding agents and applies to everyone.
- Big features ship as several small pull requests that each work on their own, not one large one.

## Set up

Node 22 or later and pnpm (the version is pinned in `package.json` under `packageManager`; `corepack enable` picks it up).

```sh
pnpm install
pnpm dev     # the playground on http://localhost:5173
pnpm --filter docs dev   # the docs on http://localhost:3000
```

The playground runs on the libraries' source: `/` shows every example with its code, `/vanilla.html` the scenes of the browser checks.
`/?example=millions` streams a million samples a second and shows the frame rate; `&points=` and `&rate=` change how many.

## Run the checks

Run only what your change reaches. CI runs the full typecheck, unit tests, skill checks and build on every pull request,
so there is no need to run the whole suite locally again and again.

```sh
pnpm typecheck
pnpm test:changed                       # the unit tests your branch's changes reach (pnpm test runs them all)
pnpm validate:skills && pnpm check:examples   # when you touched a skill or a public name it mentions
pnpm build
```

### Browser checks (rendering changes)

The browser checks are local only. Run them when you change anything that draws, and look at the pictures they leave in
`apps/playground/test-results/`.

```sh
npm i -g playwright@1.63.0 && npx playwright@1.63.0 install chromium   # once
NODE_PATH="$(npm root -g)" xvfb-run -a node apps/playground/tests/run.mjs        # all of them, about half a minute
NODE_PATH="$(npm root -g)" xvfb-run -a node apps/playground/tests/run.mjs line   # those with "line" in their name
```

They need a headed Chromium (on Linux without a display, `xvfb-run`). With a GPU, set `BROWSER_CHECKS_GPU=1`.

## Pull requests

- Branch from `main` and keep the pull request to one change.
- **Add a changeset** when the pull request changes what a published package does: run `pnpm changeset`, pick the
  packages and the bump, and write one line for the changelog. Docs-only, playground-only and test-only changes need
  none. See [.changeset/README.md](.changeset/README.md); only the maintainer releases.
- **Keep the skills current**: the agent skills in `packages/*/skills/` are part of the public API. When you change a
  public name, a default, a prop or a behaviour, update the skills that mention it.
- Public exports get doc comments with an example.
- Errors and warnings say how to fix the problem.
- Describe what changed and how you checked it (tests, browser checks, screenshots for visual changes).

### Coding agents

Agents are welcome to open pull requests. A few extra asks:

- Load [AGENTS.md](AGENTS.md) (it is also `CLAUDE.md`) before changing anything.
- Say in the pull request that an agent wrote it, and which checks you ran and which you did not.
- Do not invent APIs in docs or skills: `check:examples` typechecks every example against the source.
- Do not skip, disable or loosen a test to get CI green.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
