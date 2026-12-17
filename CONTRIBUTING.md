# Contributing to Cinder UI

Thanks for contributing. This guide is for humans first: the goal is to help you get productive quickly, run the right checks, and submit high-signal changes.

## Ground Rules

- Keep APIs Phoenix-first (`attr`/`slot`-typed function components, clear HEEx usage).
- Keep styles aligned with shadcn conventions and token model.
- Prefer composition with Cinder UI components in docs/examples.
- Ship tests with behavior changes.
- Keep `README.md` user-focused and keep contributor workflow docs here.

## Prerequisites

- Elixir 1.20.4 / Erlang/OTP 29.1.2 and Node.js 26.12.1 + npm via `mise` (pinned in `.mise.toml` and shared with CI)
- The demo and optional Lucide icon integration require Elixir 1.18+; the core library retains its Elixir 1.16 requirement.
- Chromium for Playwright (`npx playwright install --with-deps chromium`)

## Local Setup

```bash
./bin/bootstrap
./bin/demo
./bin/demo --port 4001
```

Notes:

- `./bin/bootstrap` runs `mise trust`, `mise install`, and dependency installation for both the repo root and `demo`. The demo references Cinder UI's CSS and JS **directly from the library source** (`../../../priv/templates/...`) rather than from `deps/cinder_ui`, because it depends on Cinder UI as an in-repo path dependency and has no `deps/cinder_ui` to reference.
- `./bin/bootstrap` also installs git hooks via `lefthook install`.
- `./bin/demo` accepts `--port <port>` or `--port=<port>` to avoid conflicts with Playwright or another local server.
- Root package includes `lucide_icons` as an optional dependency for `CinderUI.Icons.icon/1` and icon-backed component primitives.
- Demo includes `lucide_icons` directly so browser/docs examples always render icon previews.
- Hex package artifacts intentionally ship only runtime modules and `mix cinder_ui.install`; static docs/site build tasks remain repository-only maintainer tooling.

## Git Hooks (Lefthook + mise)

- Hook config lives in `.lefthook.yml`.
- Hooks run through `mise exec` so tool versions come from `.mise.toml`.
- Install/update hooks at any time with:

```bash
mise exec -- lefthook install
```

Default hooks:

- `pre-commit`: root+demo formatting, root compile warnings check, root+demo credo.
- `pre-push`: full root quality/coverage/docs build plus demo unit/assets/browser checks.

## Development Workspaces

- Library: `lib/cinder_ui/**`
- Hook JS sources: `priv/templates/cinder_ui/**`
- Assembled hook install artifact: generated on demand from `priv/templates/cinder_ui/**`
- Public install task: `lib/mix/tasks/cinder_ui.install.ex`
- Internal docs/site tasks: `dev/lib/mix/tasks/**`
- Static docs catalog definitions: `dev/lib/cinder_ui/docs/catalog.ex`
- Shared Futurama example records: `dev/lib/cinder_ui/docs/sample_data.ex`
- Simulated autocomplete search for demo/static previews: `dev/assets/docs/autocomplete_search_demo.js`
- Demo integration app: `demo`
- Browser tests: `demo/tests/browser/**`
- Long-lived competitive roadmap and backlog: `docs/competitive-audit-roadmap.md`

## Typical Workflow

1. Implement the component/task change in library code.
2. Update docs/examples if API or behavior changed.
   Use the shared `@characters`, `@crew`, and `@orders` assigns for people and
   record lists; keep preview data and copyable snippets aligned.
   Use `screenshot="open"` on a `vrt` HEEx fence to open a popup for visual
   capture. The screenshot runner reserves space for it; keep screenshot
   padding and forced open states out of the snippet itself.
3. Update static docs catalog sample(s) in `dev/lib/cinder_ui/docs/catalog.ex`.
4. Add or adjust unit/browser tests.
   Interaction changes should cover both confirm and cancel paths such as
   `Enter`, `Escape`, and outside-click behavior where applicable.
   Autocomplete tests must cover default client filtering and `filter={false}`
   server results in both input and popup variants.
   For select and popup autocomplete, test typing from keyboard focus and
   distinguish Enter on an open result from Enter on a closed trigger inside
   a form. For editable pickers, cover unmatched queries and verify the form
   receives the committed value only after a separate Enter press.
5. For hook JavaScript changes, edit `priv/templates/cinder_ui/**`; the install task, docs build, and tests assemble the single install artifact on demand.
6. If the change relates to strategic component coverage or interaction quality, update `docs/competitive-audit-roadmap.md`.
7. Run quality gates.

## Quality Gates

Run from repo root unless noted.

### Root quality + tests

```bash
mix quality
MIX_ENV=test mix coveralls.cobertura --raise
```

### Static exports

```bash
mix cinder_ui.docs.build
```

From `demo/`, export the live-rendered Phoenix pages to `dist/site` (static site artifact):

```bash
cd demo
mix site.export
```

Both exporters add Open Graph and Twitter Card metadata and copy component PNGs
from `demo/tests/browser/visual.spec.ts-snapshots/` to `dist/site/assets/social/`.
Refresh snapshots with `./bin/update-snapshots` when visuals change; every component
needs one. Exporting does not require a browser.

Metadata URLs default to `https://levibuzolic.github.io/cinder_ui`. Set
`CINDER_UI_SITE_URL` to another public root, including any subpath, before exporting.
Pages accepts it as a repository variable. Netlify resolves its production URL and
each PR's preview URL automatically before exporting.

Generate HexDocs with refreshed component screenshots:

```bash
mix docs.with_screenshots
```

Note: docs CSS is compiled with Tailwind CLI from `dev/assets/docs/package.json`. The build task installs those npm dependencies from the lockfile with `npm ci` on first run. After changing the docs lockfile, run `npm ci --prefix dev/assets/docs` to refresh an existing installation. The demo standalone Tailwind version in `demo/config/config.exs` and the docs npm packages must stay aligned.

### Demo unit tests

```bash
cd demo
mix format --check-formatted
mix test
npm run test:hooks
```

### Browser tests (Playwright)

```bash
cd demo
mix assets.build
npx playwright test
```

Visual suite only:

```bash
cd demo
npx playwright test tests/browser/visual.spec.ts
```

This suite also exports component screenshots to `doc/screenshots` for HexDocs module docs image references.
Set `CINDER_UI_EXPORT_SCREENSHOTS=1` to export those images without running screenshot baseline assertions.

Promoted example visual suite:

```bash
cd demo
npx playwright test tests/browser/example_visual.spec.ts
```

Update visual baselines (only when UI change is intentional):

```bash
cd demo
npx playwright test tests/browser/visual.spec.ts --update-snapshots
npx playwright test tests/browser/example_visual.spec.ts --update-snapshots
```

Chromium renders the typography heading stack with different font metrics on
macOS and Linux. When changing that example, refresh its two `-darwin.png`
references on macOS and the unsuffixed references on Linux. The docs use the
unsuffixed card for social previews.

## Documentation Expectations

- `README.md`: only user-facing install/usage/docs guidance.
- `CONTRIBUTING.md`: maintainer and contributor workflow.
- Module/function docs: use markdown, include realistic examples, and include multiple named fenced HEEx examples where useful.
- Visual regression policy:
  - Tier 1: every public component gets one baseline snapshot from the docs overview card.
  - Tier 2: only examples marked with the inline-docs `vrt` fence flag get dedicated snapshots from the component detail page.
  - Promote examples only when they add a distinct visual or behavioral state such as open/expanded overlays, invalid/loading/disabled form states, grouped or filtered options, alternative layout orientation, or materially different composition.
  - Do not promote examples that only change copy, labels, or other low-signal cosmetic variations.
  - Use the fence metadata marker for promoted example snapshots, for example: ```` ```heex title="Validation state" align="full" vrt ````. The `vrt` marker is consumed by the docs builder and is not shown in rendered docs.

Example inline docs pattern:

~~~elixir
@doc """
```heex title="Primary"
<.button>Save</.button>
```

```heex title="Secondary"
<.button variant={:outline}>Cancel</.button>
```
"""
~~~

## Pull Request Checklist

- [ ] Change is scoped and documented.
- [ ] Unit tests updated/passing.
- [ ] Browser tests updated/passing (if UI/interaction changed).
- [ ] Static docs/site build successfully.
- [ ] Snapshots updated only for intentional visual changes.

## Commit Style

Use concise, scoped commit messages. Existing style examples:

- `docs(samples): expand rich component examples`
- `test(visual): stabilize snapshots for cross-env size jitter`
- `docs(progress): log milestone update`

## Release Process

Follow [RELEASING.md](RELEASING.md).

In short:

1. Update `mix.exs` and `CHANGELOG.md`.
2. Run the quality gates above.
3. Publish a GitHub Release with a `vX.Y.Z` tag that matches `mix.exs`.
4. GitHub Actions publishes the Hex package and HexDocs through `.github/workflows/publish-hex.yml`.

Site deploys separately through `.github/workflows/publish-site.yml`. Netlify deploy previews are handled by `.github/workflows/netlify-site.yml` when the Netlify secrets in `docs/netlify.md` are configured.

## Need Help?

If you are unsure where to implement a change:

- API and behavior: component module in `lib/cinder_ui/components/**`
- docs examples/static pages: `dev/lib/cinder_ui/docs/catalog.ex` and docs build task
- browser behavior regressions: `demo/tests/browser/**`

Open a draft PR early for architecture feedback.

## Dependency Maintenance

Audit both Mix projects and both npm lockfiles when upgrading dependencies:

```bash
mix hex.outdated --all
mix hex.audit
(cd demo && mix hex.outdated --all && mix hex.audit)
npm outdated --prefix demo
npm audit --prefix demo
npm outdated --prefix dev/assets/docs
npm audit --prefix dev/assets/docs
```

Update compatible stable releases, inspect changelogs before widening version requirements, and run the quality gates above, including TypeScript (`cd demo && npm run typecheck`), hook tests, and the full Playwright suite. The demo imports Phoenix and LiveView JavaScript from its Hex dependencies, so rebuild assets after Mix updates. Refresh the vendored Topbar in `demo/assets/vendor/topbar.js` from its upstream release when applicable.

Keep `.mise.toml` and `.github/actions/setup-toolchains/action.yml` in sync when changing runtimes. Run `mise trust && mise install` after changing `.mise.toml`. Consumer dependency requirements should exclude known vulnerable releases without dropping supported Phoenix release lines unnecessarily.
