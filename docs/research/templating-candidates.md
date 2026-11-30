# Research: templating library candidates to replace React

Research for [issue #114](https://github.com/xentac/FFScouter/issues/114).
The map is [issue #113](https://github.com/xentac/FFScouter/issues/113).

Question: which templating approach can replace React, and how do the
candidates compare on two goals? The goals are code that is simple to
read and maintain, and a small increase in the unminified bundle.

Work done on 2026-11-30 against `main` (`5f0e065c`). All sizes come from
this repo's Vite build with `minify: false`.

## Short answer

Prototype these three. Each one tests a different model.

1. **Preact 11, bundled from its `src/` files.** It is the lowest-cost
   port. The JSX, the hooks and the test shape stay almost the same. It
   adds about 36 KB.
2. **lit-html, templates only.** It uses tagged templates and an explicit
   `render()` call. The project used Lit before. It adds about 32 KB, and
   it needs a small build patch.
3. **Hand-written DOM helpers.** This is the size floor. The library
   cost is about 2 KB, but every component carries its own update code.

Runners-up:

- **VanJS with van-x** adds about 11 KB. It is a good middle option if
  the hand-written helpers grow too large. Its tag functions and reactive
  state are a third model, so it is a larger change in style.
- **uhtml 4.7.1** adds about 14 KB. It works, but the 4.x line is frozen
  and the maintainer now works on 5.x.

Rejected:

- **uhtml 5.0.9.** The probe failed. A conditional template that changes
  from `null` to a template threw an error or rendered
  `[object Object]`. Upstream has open reports of the same class of bug.

## The minified-dependency trap

The Greasy Fork code rules forbid minified code. Bundled output must
keep its whitespace and its variable names. Source:
<https://greasyfork.org/en/help/code-rules>.

`build.minify: false` does not make dependencies unminified. Most
libraries publish minified files as their default entry point:

| Package | Default entry | Unminified source in the npm package |
| --- | --- | --- |
| `preact` 11.2.0 | `dist/preact.mjs`, minified | `src/`, `hooks/src/`, `compat/src/`, `test-utils/src/` |
| `lit-html` 3.3.3 | `lit-html.js`, minified | `development/`, through the `development` export condition |
| `uhtml` 5.0.9 | `dist/prod/dom.js`, minified | `src/dom/index.js`, through the `uhtml/dom` export |
| `uhtml` 4.7.1 | `esm/index.js`, not minified | the default entry |
| `vanjs-core` 1.6.2 | `src/van.js`, not minified | the default entry |
| `vanjs-ext` 0.6.4 | `src/van-x.js`, not minified | the default entry |

Rolldown prints the minified code again with new whitespace. The long
lines go away, but the short names stay. A check on line length does
not find this. A count of new one-letter declarations (`var t$2 = ...`)
in the added code does:

| Build | Added lines | One-letter declarations |
| --- | --- | --- |
| Hand-written helpers | 74 | 3 |
| VanJS and van-x | 264 | 2 |
| uhtml 4.7.1 | 424 | 5 |
| lit-html, development build | 897 | 14 |
| Preact, `src/` | 1072 | 7 |
| lit-html, default (minified) entry | 531 | 107 |
| Preact, default (minified) entry | 493 | 45 |

So a library that ships minified code needs a Vite alias or an export
condition that points at its source. The prototype must keep this in the
build options.

The build also strips every comment. That removes the license headers of
the bundled libraries. Greasy Fork asks that an inlined library "include
information as to the source of the library". The migration must add a
banner or keep legal comments.

## Sizes

Method: a probe module renders the same small component with each
candidate. The component has a text input, a conditional paragraph, and
a keyed list with click handlers that remove rows. The probe is imported
from `src/index.ts`, so tree shaking keeps it. The baseline is the
standard edition with no probe: 436,310 bytes, 98,257 bytes with
`gzip -9`.

The numbers are the fixed library cost plus a toy component of about
1 KB. They are not the cost of a full port. Port size depends on how
much code each style needs per component.

Builds that follow the Greasy Fork rules:

| Candidate | Source used | Added bytes | Added gzip bytes |
| --- | --- | --- | --- |
| Hand-written helpers | own code, about 90 lines | 2,117 | 735 |
| VanJS 1.6.2 and van-x 0.6.4 | default entries | 11,014 | 3,306 |
| uhtml 4.7.1 (`uhtml/keyed`) | default entry | 14,308 | 4,439 |
| lit-html 3.3.3, `DEV_MODE` patched to `false` | `development/` | 32,235 | 7,694 |
| lit-html 3.3.3, development build as shipped | `development/` | 40,263 | 10,120 |
| uhtml 5.0.9, `DEBUG` patched to `false` | `src/` | 33,773 | 9,134 |
| Preact 11.2.0, core and hooks | `src/` | 36,165 | 8,865 |
| Preact 11.2.0, core, hooks and compat | `src/` | 43,415 | 10,904 |

Builds that are **not allowed** on Greasy Fork, shown only to compare
with published sizes:

| Candidate | Added bytes |
| --- | --- |
| lit-html, minified entry | 16,538 |
| Preact core and hooks, minified entry | 19,172 |
| uhtml 5, minified entry | 23,012 |
| Preact with `@preact/signals`, minified entry | 31,610 |

Notes on the numbers:

- The unminified source is about twice the size of the minified file
  for Preact and lit-html.
- lit-html and Preact from source are about the same size. lit-html is
  not the smaller choice once the code must stay readable.
- The hand-written row has no state model. Each component must hold its
  own update code, so the real cost grows with each port.
- Removing React also removes the shims in the bundle. They are about
  5.5 KB of bundled code (`react-loader`, the `react` and `react-dom`
  proxies, and the JSX runtime). It also removes the `@require` of
  Torn's `react-dom` build, which every user downloads and runs on every
  page load (ADR 0007).

## How React features map to each candidate

The components use these React features today:

| Feature | Where |
| --- | --- |
| `useState`, `useEffect` | most components |
| `useReducer` | `bounty-board.tsx` (the board state machine) |
| `useRef`, `useId`, `useImperativeHandle` | `faction-filter-box.tsx` (9 refs) |
| `useMemo`, custom hooks | `bounty-board.tsx` (`useViewState`, `useTornNow`, `useFloatingDrag`) |
| `useCallback` | `od-insurance.tsx` |
| `createPortal` | `od-insurance.tsx` |
| `key` in lists | bounty board, filter box, OD insurance, OD send helper, settings panel |
| `createRoot` | every feature mount, and the settings panel |

No component calls `useSyncExternalStore`. Only the shim exports it.

### Preact 11

- Hooks: `preact/hooks` exports `useState`, `useReducer`, `useEffect`,
  `useLayoutEffect`, `useRef`, `useImperativeHandle`, `useMemo`,
  `useCallback`, `useContext`, `useId` and `useErrorBoundary`
  (`hooks/src/index.js`). The custom hooks keep working as they are.
- `createPortal` is in core in Preact 11 (`src/index.js`). Compat is not
  needed for it.
- A function component gets `ref` as a normal prop. Core only removes
  `ref` from props for DOM elements (`src/create-element.js`, line 24).
  So `FFFactionFilterBox` can keep its `ref` prop with
  `useImperativeHandle`, as in React 19.
- **Trap: `onChange`.** Core passes `onChange` to the native `change`
  event. On a text input that fires on blur, not on each key. React and
  `preact/compat` map it to `input` (`compat/src/render.js`, lines
  218 to 222). There are 60 `onChange` props in `src/ui/*.tsx`. Some are
  text inputs, for example the filter box min and max inputs
  (`faction-filter-box.tsx`, lines 810 and 823). A port to core must
  change those to `onInput`. The tests use `fireEvent.change`, which
  still passes, so the tests do not catch this.
- Keyed lists, controlled inputs and focus work as in React. The probe
  test keeps the same input node, keeps focus, and keeps the identity of
  the remaining row after a removal.
- `@preact/signals` cannot be used with Preact from source. Its source
  uses the mangled names that only the minified Preact build has (`__b`,
  `__e`, `__c` in `@preact/signals/src/index.ts`). Preact source uses
  `_diff` and similar names.

### lit-html

- Model: a function builds a template from state, and code calls
  `render(template, container)` again after each change. lit-html
  updates only the parts that changed.
- State: plain variables or a small store object. A `dispatch` or
  `set_state` function changes state and then calls `render()` again.
  `useReducer` maps to a plain reducer plus that call.
- Effects: the mount function starts timers and listeners and returns a
  cleanup function. Also, an `AsyncDirective` can run cleanup code. It
  runs that code at the time its part leaves the DOM.
- Keyed lists: the `repeat(items, key, template)` directive.
- Inputs: bind `.value=${x}` with the `live()` directive. Without
  `live()`, lit-html compares to the last value it rendered and can skip
  a reset after the user types.
- Refs: the `ref()` directive.
- The probe test passed for focus and keyed rows.
- Types: lit-html ships its own types, but `tsc` does not check
  the HTML inside a template. Wrong attribute names and wrong event
  handler types are not compile errors.
- Build: the readable code is only in the `development` build. That
  build warns "Lit is in dev mode" in the console and has extra checks.
  A small Vite transform that changes `const DEV_MODE = true` to `false`
  removes them (40.3 KB becomes 32.2 KB). The prototype must keep this
  patch.
- Trusted Types: if the browser supports Trusted Types, lit-html calls
  `trustedTypes.createPolicy("lit-html", ...)` at import. It sets template HTML through
  `innerHTML` on a `<template>`. Check this by hand on Torn.

### Hand-written DOM helpers

- Model: an `h(tag, props, ...children)` factory, plus a
  `keyed_list()` helper that reuses the node for each key. The probe
  version is about 90 lines.
- State: the same as lit-html. Code holds state and calls an update
  function. There is no diff. Each update function must change the
  exact nodes it owns.
- Focus and inputs: the update code must keep the input node. If it
  rebuilds the node, the input loses focus. This is easy
  in a small component. It is easy to get wrong in the filter box and
  the settings panel.
- Types: full `tsc` checks, because everything is a normal function
  call.
- The probe test passed.

### VanJS with van-x (runner-up)

- Model: tag functions (`div(...)`, `input({...})`) and `van.state()`.
  If a state changes, each function child that reads it runs again. `vanX.list`
  gives keyed lists over a `vanX.reactive` array.
- Core VanJS has no keyed list. The probe failed until it used
  `vanX.list`.
- Updates are batched and run later, so tests must wait.
- The source is short but dense. The authors use `let` everywhere and
  alias built-ins to save bytes. It keeps whitespace and names, so it
  meets the Greasy Fork rule.
- `van.tags` and `vanX.reactive` use `Proxy`. That is fine in the
  sandbox, but check by hand in Firefox. VanJS looks up property setters
  on the element prototype, and Firefox content scripts see DOM objects
  through Xray wrappers.

### uhtml (runner-up and rejected)

- uhtml 4.7.1 (`uhtml/keyed`, `html`, `htmlFor`, `render`) passed the
  probe test. Its default entry is readable source. The last release was
  on 2025-04-28. Version 5.0.0 replaced it on 2025-08-05.
- uhtml 5.0.9 failed the probe. A component that renders
  `${cond ? html`<p>...</p>` : null}` rendered `[object Object]` after
  the condition changed. A second test threw
  `hole.n.replaceWith is not a function`. Upstream reports similar
  bugs. Issue [#157](https://github.com/WebReflection/uhtml/issues/157)
  is a list update error in 5.0.9. Issue
  [#164](https://github.com/WebReflection/uhtml/issues/164) is an error
  on the third render of a number. Pull request
  [#165](https://github.com/WebReflection/uhtml/issues/165) fixes
  repeated updates and is still open. The last release is 5.0.9 from
  2025-08. A work-in-progress PR
  ([#161](https://github.com/WebReflection/uhtml/issues/161)) removes
  signals again. The API is not stable enough to build on.
- In 5.x, a signal change does not run `render(where, fn)` again. Only
  components used as `<${App} />` render again.
- Both versions parse templates through `innerHTML`, like lit-html.

## Sandbox safety

The hard constraints are: no objects from the Torn page scripts, no
`eval`, no `new Function`, and no custom elements.

- No candidate adds `eval`, `new Function` or `customElements` to the
  bundle. Each probe build has the same count of these strings as the
  baseline build. The two existing `customElements` uses come from
  FFScouter itself (see Surprises).
- No candidate reads `unsafeWindow` or page globals. Each one uses the
  `document` and `globalThis` that the userscript itself sees.
- lit-html and uhtml parse template HTML through `<template>.innerHTML`.
  Preact, VanJS and the hand-written helpers only call
  `document.createElement` and set properties.
- All checks above come from jsdom and from reading the bundle. Nobody
  has run any candidate on Torn yet. The prototype must be checked by
  hand on Torn in Firefox with Tampermonkey, Safari, and Torn PDA.

## Tests

The current tests use `@testing-library/react`. The probe test used
`@testing-library/dom` 10.4.2 with jsdom for every candidate. It
checked these three things after each update:

- the input is the same node,
- the input keeps focus,
- the remaining list row is the same node after another row is removed.

| Candidate | Result | How tests render it |
| --- | --- | --- |
| Hand-written helpers | pass | `@testing-library/dom` |
| VanJS and van-x | pass (with `vanX.list`) | `@testing-library/dom`, with a wait after each event |
| lit-html | pass | `@testing-library/dom` |
| uhtml 4.7.1 | pass | `@testing-library/dom` |
| uhtml 5.0.9 | **fail** | not usable |
| Preact (minified and `src/`) | pass | `@testing-library/preact` 3.2.6 or `@testing-library/dom` |

For Preact from source, Vitest needs two extra options. Without them
the tests load two copies of Preact and fail with
`currentComponent.__hooks` errors.

- Alias `preact/test-utils` to `preact/test-utils/src/index.js`, like the
  other Preact entries.
- Set `test.server.deps.inline` to include `@testing-library/preact` and
  `preact`. Otherwise Vitest loads them as external modules, and they
  skip the aliases.

With those options, a hook test through `@testing-library/preact`
passed against Preact source.

## Maintenance, license and TypeScript

| Package | Version and date | License | Activity | Types |
| --- | --- | --- | --- | --- |
| `preact` | 11.2.0, 2026-11-06 | MIT | repo pushed 2026-11-30, 42 open issues | bundled, full JSX checks |
| `lit-html` | 3.3.3, 2026-05 | BSD-3-Clause | Lit monorepo pushed 2026-11-05 | bundled, templates not checked |
| `vanjs-core` | 1.6.2, 2026-11-01 | MIT | repo pushed 2026-11-01 | bundled |
| `vanjs-ext` | 0.6.4, 2026-11-01 | MIT | same repo family | bundled |
| `uhtml` | 5.0.9 (2025-08) and 4.7.1 (2025-04) | MIT | last commit 2025-12, one maintainer | bundled, templates not checked |

Sources: `npm view <package> version license time.modified` and
`gh api repos/<owner>/<repo>`.

For a lint check to replace react-doctor: Preact keeps the hooks rules,
and Biome already has hook rules (`useExhaustiveDependencies`,
`useHookAtTopLevel`). This research did not check which lint tools work
for lit-html templates.

## Readability

The same probe component in each style. These are excerpts.

Preact (the current TSX stays almost the same):

```tsx
<input ref={input} value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
{query ? <p>{query}</p> : null}
<ul>{rows.map((r) => <li key={r.id} onClick={() => remove(r)}>{r.name}</li>)}</ul>
```

lit-html:

```ts
html`<input .value=${live(query)} @input=${on_input} />
  ${query ? html`<p>${query}</p>` : null}
  <ul>${repeat(rows, (r) => r.id, (r) => html`<li @click=${() => remove(r)}>${r.name}</li>`)}</ul>`
```

Hand-written helpers:

```ts
const input = h("input", { oninput: () => { out.textContent = input.value; out.hidden = !input.value; } });
keyed_list(list, rows, (r) => r.id, (r) => h("li", { onclick: () => remove(r) }, r.name),
  (el, r) => { el.textContent = r.name; }, cache);
```

VanJS with van-x:

```ts
div(
  input({ value: query, oninput: (e) => { query.val = e.target.value; } }),
  () => (query.val ? p(query.val) : div()),
  vanX.list(ul, rows, (r, deleter) => li({ onclick: deleter }, r.val.name)),
)
```

Assessment:

- Preact keeps the largest amount of existing code and knowledge. The
  main port work is the `onChange` audit and the mount calls.
- lit-html reads like HTML and has no hook rules. Each component must be
  restructured into "state plus render function plus mount and cleanup".
- Hand-written helpers are clear for small components. For the filter
  box (1,324 lines) and the settings panel (1,999 lines), the hand-kept
  update code will be the main cost.

## Surprises

- `build.minify: false` does not unminify dependencies. Rolldown prints
  minified code again with new whitespace, so it looks readable but
  keeps the short names. Any new library needs a source alias.
- The build strips all comments, which includes library license headers.
- The current bundle still defines a custom element:
  `customElements.define("ff-settings-panel", FFSettingsPanel)`
  (`src/ui/settings-panel.tsx`, `class FFSettingsPanel extends
  HTMLElement`). The map end state rules out custom elements, so the
  settings panel port must remove this too.
- No component uses `useSyncExternalStore`, although the ticket listed
  it.
- Preact 11 moved `createPortal` into core and passes `ref` as a prop to
  function components. Compat is no longer needed for this codebase.
- Preact core `onChange` is the native change event. The tests do not
  catch the difference.

## How to reproduce

The probes ran in a throwaway jj workspace. They are not committed. To
repeat them:

1. Add the candidates:
   `bun add lit-html uhtml uhtml4@npm:uhtml@4.7.1 preact @preact/signals vanjs-core vanjs-ext @testing-library/dom @testing-library/preact`.
2. Write a probe module for each candidate in `src/probe/`. Each one
   renders the component described under "Sizes" into a detached `div`.
3. Add a `vite.probe.config.ts` that merges `vite.config.ts` with:
   - `resolve.conditions: ["development"]` for lit-html,
   - aliases from `preact`, `preact/hooks`, `preact/compat`,
     `preact/jsx-runtime`, `preact/test-utils` and `uhtml` to their
     `src/` files,
   - a `transform` plugin that sets lit-html `DEV_MODE` and uhtml
     `DEBUG` to `false`,
   - `test.server.deps.inline: [/@testing-library\/preact/, /preact/]`.
4. For each probe, append `import "./probe/<name>";` to `src/index.ts`,
   run `bun x vite build -c vite.probe.config.ts` in the throwaway
   workspace (not in the main working copy), and compare the size of
   `dist/base.user.js` with the baseline build.
5. Run the probe tests with
   `bun run test --run -c vite.probe.config.ts src/probe`.
