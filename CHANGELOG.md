# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [0.2.6] - 2026-12-17

### Changed

- Type on a focused popup autocomplete trigger to start searching. Space and the arrow keys open the list for browsing.
- In a form, Enter on a closed select or popup autocomplete trigger now activates the default submit button. Outside a form, Enter still opens the list.

### Fixed

- Select typeahead now focuses the matching option so Enter commits it, even after a single keystroke.
- Enter with no matches in autocomplete or combobox keeps the query open for editing and prevents accidental form submission. On-demand searches still run on Enter.
- Holding Enter after selecting a match no longer submits the form. Press Enter again to submit.

## [0.2.5] - 2026-10-29

### Added

- Added `filter={false}` to both autocomplete variants so server search results retain their supplied order without client-side label or keyword filtering.
- Added on-demand autocomplete search with `search_event`, a customizable `search_label`, and a `search` hook command. Enter or the Search button submits the query, with LiveComponent targeting and loading/disabled guards.
- Added component screenshot previews and canonical URLs for shared documentation links, including automatic Netlify production and preview URLs.

### Changed

- Updated library and demo dependencies to current stable releases, including Phoenix 1.8.16, LiveView 1.2.13, Lucide Icons 2.4.7, Bandit 1.14.1, and Req 0.7.5, and refreshed transitive packages to address reported security advisories.
- Excluded vulnerable Phoenix and LiveView releases from library dependency requirements while retaining the Phoenix 1.7 and LiveView 1.0/1.1 release lines. The optional Lucide integration and demo require Elixir 1.18+; the core library still supports Elixir 1.16+.
- Aligned demo, static docs, and installation examples on Tailwind CSS 4.3.3, upgraded esbuild to 0.28.2, and made first-time docs asset installation use the npm lockfile.
- Updated Playwright, TypeScript, Vitest, jsdom, and vendored Topbar; pinned contributor and CI runtimes; and refreshed GitHub Pages, GitHub Script, and Netlify CLI tooling.
- Aligned documentation examples around shared Futurama records and local portraits, added simulated server-search previews, and separated popup screenshot setup from copyable snippets.
- Added syntax highlighting for fenced code in documentation prose and preserved nested indentation in Markdown examples.

### Fixed

- Fixed the demo and exported marketing page showing the demo application's version instead of the Cinder UI release version, and synchronized the packaged JavaScript version and installation examples.
- Fixed autocomplete popup keyboard events propagating to the enclosing popover.

## [0.2.4] - 2026-08-03

### Added

- Added seamless `input_group/1` composition for inputs, selects, native selects, and both autocomplete variants. Grouped controls now share the group's border, radius, shadow, and focus ring while autocomplete popup content remains visible.
- Added a `:keywords` attribute to autocomplete options for search-only terms that do not change the visible or selected label.

### Changed

- Hardened `mix cinder_ui.install` JavaScript patching for quoted hook keys, comments, template strings, regular expressions, and unrelated hook objects, and made invalid options and unexpected arguments fail before files are changed.

### Fixed

- Fixed explicit select and native-select widths being overridden inside input groups.
- Fixed progress components reporting an unclamped `aria-valuenow` when their value exceeded the configured range.
- Fixed non-positive input OTP lengths rendering phantom cells.
- Fixed tabs generating duplicate DOM IDs when distinct values normalized to the same slug.
- Fixed carousel indicators with invalid indexes and strengthened resizable panels against invalid persisted sizes, impossible minimum-size constraints, and stale pointer listeners.

## [0.2.3] - 2026-07-04

### Fixed

- Fixed invalid CSS in the inlined `tailwindcss-animate` utilities that logged `@property` errors in consumer browser consoles. The 17 `--tw-*` animation `@property` rules were wrapped in a `:root { … }` block; because `@property` is a top-level at-rule, browsers rejected each nested declaration. The rules are now declared at the top level (matching upstream `tw-animate-css`), so the custom properties register correctly and inherit type checking as intended.

### Changed

- Upgraded `tailwind_combine` from `~> 0.1.0` to `~> 0.4.0`.

## [0.2.2] - 2026-07-04

### Changed

- Cinder UI now inlines the `tailwindcss-animate` animation utilities directly into its CSS (via the Tailwind v4 `tw-animate-css` port). Consuming apps no longer need the `tailwindcss-animate` npm package — the animation classes resolve straight from `deps/cinder_ui` with no peer dependency or extra setup. This also fixes plugin resolution failures under the default (non-copy) install, where `@plugin "tailwindcss-animate"` could not be resolved from `deps/cinder_ui`.

### Removed

- Removed copy mode from `mix cinder_ui.install` (the `--copy`, `--skip-existing`, and `--package-manager` options) along with the npm install step. With the animation utilities inlined, the installer only patches `app.css` and `app.js` to reference `deps/cinder_ui`; `--assets-path`, `--skip-patching`, and `--dry-run` remain.

## [0.2.0] - 2026-07-03

### Changed

- `mix cinder_ui.install` now references Cinder UI's CSS and JS directly from `deps/cinder_ui` by default instead of copying them into your project, so they stay in sync automatically on upgrade. It patches `app.css` to `@import` the library CSS from deps and `app.js` to import `CinderUIHooks` from the `cinder_ui` package (resolved via Phoenix's esbuild `NODE_PATH`).

### Added

- Added a `--copy` flag to `mix cinder_ui.install` that restores the previous behavior of vendoring `cinder_ui.css`/`cinder_ui.js` into `assets/`. Use it to customize the shipped files or when your build cannot resolve `deps/cinder_ui`. Re-run with `--copy --skip-patching` to refresh copies after upgrading.
- Added a root `package.json` (shipped in the Hex package) exposing `priv/templates/cinder_ui/index.js` so consumers can `import { CinderUIHooks } from "cinder_ui"`.

## [0.1.1] - 2026-07-03

### Added

- Added autocomplete and combobox visual regression coverage, including custom and grouped item examples.

### Changed

- Improved autocomplete and combobox slot rendering for richer item content.

### Fixed

- Fixed select click-open behavior so the current selection is not highlighted as an active navigation target.

## [0.1.0] - 2026-06-19

### Added

- Added a canonical component registry for shared runtime, docs, and public API metadata.
- Added field-family components for grouped fields, fieldsets, legends, content, titles, and separators.
- Added typography recipes with opt-in alias helpers.
- Added composed docs recipes, including auth form, settings page, admin shell, data table, date input, field-family, and typography examples.
- Added modular Cinder UI hook source templates and a build script for generated JavaScript assets.
- Added Netlify preview/site deployment support and static hosting documentation.

### Changed

- Decomposed forms and advanced components into focused modules while preserving the public component surface.
- Reworked static docs generation around shared renderers, metadata extraction, inline examples, recipes, sample assets, and theme-model data.
- Improved docs theme behavior and added a homepage command palette.
- Improved installer JavaScript hook patching and generated asset checks.
- Updated visual regression snapshots for the new docs, recipes, and component examples.
- Removed the retired `earmark` dependency.

### Fixed

- Fixed stale generated JavaScript handling by serving generated Cinder UI JavaScript in the demo app.
- Fixed generated demo CSS checks in CI.
- Fixed cleared autocomplete selection updates.
- Fixed `Forms.input` example stripping in docs.
- Fixed input group button spacing and restored focused input group button/text helpers.
- Fixed registry alias ordering.

## [0.1.0-beta.6] - 2026-05-07

### Added

- Added interactive docs links to component and component-family HexDocs.
- Added docs catalog support for stripping generated self-links from static docs pages.

### Changed

- Improved docs theme persistence and refresh behavior across the homepage and docs site.
- Improved form field label rendering and examples.
- Updated static docs screenshots after intentional visual changes.

### Fixed

- Fixed native select sizing and shared form control class handling.
- Fixed select focus management and related keyboard interaction coverage.
- Fixed flash dismiss icon alignment.

## [0.1.0-beta.1] - 2026-03-16

### Added

- First public beta release for Hex publishing and release-process validation.
- Initial release.
