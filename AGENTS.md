# WebToEpub

Browser extension (Chrome MV3 + Firefox MV2) that converts web novels/pages into EPUB. Plain JavaScript: no bundler, no TypeScript, no transpile. Files under `plugin/` ship as-is.

## Build & lint (there is no separate build)

- Run `npm install` first. Its `postinstall` copies `@zip.js/zip.js` and `dompurify` into `plugin/` (both gitignored); packaging fails without those copies.
- `npm run lint` is the real build + lint: `eslint/pack.js`, then `eslint *.js` inside `eslint/`. CI (Windows, Node 18) runs only `npm install` + `npm run lint`; unit tests never run in CI.
- `npm run build` packs without linting. `npm run lint:fix` runs eslint with `--fix` over `plugin/js`.
- Everything derives from the `<script src>` list in `plugin/popup.html`, in order: `pack.js` concatenates all non-vendor files into `eslint/packed.js` (the lint target) and zips `plugin/` into `eslint/WebToEpub<version>.{zip,xpi}`.
- `eslint/packed.js`, `eslint/index.csv`, and the `.zip`/`.xpi` files are gitignored artifacts. Never edit them.
- Judge success by exit code 0 plus written artifacts, not log text: pack output is async and interleaved, and the `Done in XXXs` ending mentioned in `readme.md` no longer exists.

## Tests

- `npm test` only runs `http-server -o unitTest/Tests.html`. Tests are QUnit 1.19 in a browser: no Node runner, no headless setup.
- Filter without editing HTML: open `.../unitTest/Tests.html?filter=<test name>` or `?module=<module name>`.
- Test files use QUnit 1.19 globals (`module(...)`, `test(...)`, `QUnit.test(...)`) and load fixtures from `testdata/` with synchronous XHR, so they must be served over HTTP.
- A new test file needs its own `<script src>` in `unitTest/Tests.html`, plus the parser base class it depends on.
- Do not assume `npm run lint` covers tests: it lints only `packed.js`. `lint:fix` covers `plugin/js` but not `unitTest/`, and `plugin/js/ContentScript.js` is in neither (see below).

## Adding / changing a site parser

- One `<Site>Parser.js` per site in `plugin/js/parsers/`. Self-register at top level: `parserFactory.register(host, () => new SiteParser())`. Duplicate hosts throw and `www.` is stripped; use `registerRule`/`registerUrlRule` for heuristic matching.
- Register the file in two places: `plugin/popup.html` (all files; order is dependency order) and `unitTest/Tests.html` (smaller subset). A file missing from `popup.html` is neither linted nor packaged.
- `plugin/js/parsers/experimental/` files are stripped from the packaged zip only. They *are* concatenated into `packed.js`, so lint does check them.
- Base classes are `plugin/js/parsers/DefaultParser.js` and `plugin/js/parsers/WordpressBaseParser.js`; both extend `plugin/js/Parser.js`.

## Architecture (non-obvious bits)

- `plugin/popup.html` is the de-facto dependency graph. There is no module system: top-level classes/globals are shared through load order and concatenation.
- `plugin/js/ContentScript.js` is a standalone injected script (via `Firefox.injectContentScript`/`chrome.scripting`) and is added to the zip explicitly, not through `popup.html`. Don't assume popup globals or imports are available there.
- `parserFactory` is the singleton created at the bottom of `ParserFactory.js`; `main.js` is the popup entrypoint.
- `plugin/js/debugging/FakeParser.js` is not referenced by any HTML. Add it temporarily to `popup.html` to exercise the UI with its fake, slow chapters.

## Lint conventions that differ from JS defaults

`eslint/.eslintrc.js` extends `eslint:recommended`, then adds: 4-space indent, double quotes, required semicolons, `no-unused-vars`/`no-undef` as errors, `function(){}`/`function foo()` but `async () => {}`, and `no-redeclare` with `builtinGlobals: false`.

Because `npm run lint` checks one concatenated file, cross-file globals pass there; per-file `lint:fix` needs them listed in the `.eslintrc.js` `globals` block. `DOMPurify`/`zip` are readonly globals because `pack.js` excludes the vendor libs from `packed.js`.

## Manifest, release, branches

- `plugin/manifest.json` is the only manifest (MV3). `pack.js` derives the Firefox MV2 manifest and strips Firefox-only keys for Chrome. Never add per-browser manifests.
- Don't hand-bump `version`: `AutoRelease.yml` bumps it on pushes to `ExperimentalTabMode`, and the version names the artifacts.
- CI watches `ExperimentalTabMode` (`CONTRIBUTING.md` says "ExperimentalTab", meaning this branch). `npm run release` requires `master` checked out and pushed to origin; `pre`/`draft` args produce prereleases/drafts.
- Contributor checklist: add your name to `package.json` `contributors` and the `readme.md` Credits section; new behavior must be user-disableable and off by default.

## Where to read more

`readme.md` ("From Source" and "To run unit tests"), `CONTRIBUTING.md` (PR checklist), and the parser walkthrough in the GitHub wiki linked from `readme.md`.
