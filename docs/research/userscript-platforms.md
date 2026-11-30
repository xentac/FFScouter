# Research: userscript platforms Torn players use

Research for [issue #115](https://github.com/xentac/FFScouter/issues/115)
(child of wayfinder map [issue #113](https://github.com/xentac/FFScouter/issues/113)).

Question: which browser and userscript manager pairs do Torn players use,
and what does each pair support? This file records facts only. The support
matrix tiers are a later ticket
([issue #120](https://github.com/xentac/FFScouter/issues/120)).

Sources were read on 2026-11-30. Source code was read at these commits:

- Torn PDA (`Manuito83/torn-pda`): `5bf2fb6` (2026-11-20), app v4.0.1
- Violentmonkey (`violentmonkey/violentmonkey`): `b01c5b9` (2026-11-30),
  release v2.50.0
- Safari Userscripts (`quoid/userscripts`): `8b743e3` (2026-05-10),
  App Store release v4.8.6
- Greasemonkey (`greasemonkey/greasemonkey`): `6080f91` (2026-06-02),
  release 4.14

Tampermonkey is closed source. Its facts come from its documentation only.
Torn Plus is closed source. Its facts come from the public JavaScript
bundle of `torn.plus` (the developer pages). Nothing here was tested on
torn.com.

Each fact has a tag that says where it comes from:

- **doc**: quoted from the official documentation or release notes
- **src**: read in the source code or a shipped package
- **store**: read from a store listing (version, date, users)
- **repo**: seen in this repository (ADR, issue, `CONTEXT.md`)
- **forum**: a third party claim (Greasy Fork page, Reddit, news)
- **untested**: an inference that nobody checked

## What FFScouter needs from a platform

These facts come from `vite.config.ts`, `src/`, and the ADRs **(repo)**:

- `@grant GM_xmlhttpRequest` (the `GM_` form) to reach ffscouter.com, with
  `@connect ffscouter.com`. In Torn PDA it uses `PDA_httpGet` and
  `PDA_httpPost` instead (ADR 0001).
- `@grant unsafeWindow` to borrow Torn's React (ADR 0007). The map plans to
  remove this need.
- `@require` of Torn's `react-dom` build as the React fallback (ADR 0007).
  The map plans to remove this need.
- `@run-at document-start`. A comment in `vite.config.ts` says this is to
  intercept Torn's HTTP and WebSocket traffic. `src/` has no such hook
  today, and ADR 0001 says network interception is off. So the script
  likely does not need `document-start` now **(untested)**.
- No `GM_getValue`. The script keeps its state in torn.com `localStorage`
  (`src/utils/storage.ts`, `ffconfig.ts`) and IndexedDB (`ffcache.ts`).

## Summary

- **Violentmonkey works on current Chrome again.** Chrome disabled the old
  Manifest V2 build. Violentmonkey shipped a Manifest V3 build in July 2026
  (v2.43.0 stable). The Chrome Web Store lists v2.50.0, updated
  2026-10-27, with about 900,000 users **(doc, src, store)**. It needs
  Chrome 135 or later and the "Allow User Scripts" toggle. True
  `document-start` timing is an opt-in option in the Manifest V3 build.
- **Kiwi is dead. Use Edge or Firefox on Android.** Three Greasy Fork Torn
  scripts that were checked by hand name Kiwi Browser for Android. Kiwi stopped in
  January 2025. Its README points users to Microsoft Edge **(src)**. Edge
  for Android and Firefox for Android both offer Tampermonkey and
  Violentmonkey **(store, forum)**.
- **Via is in use by at least one FFScouter player. X Browser is not
  seen.** Issue #2 is from a player on Via Browser. The owner reproduced
  the bug in Via. Removing the `@require` line made the script work
  **(repo)**. No public source shows a Torn player on X Browser. Via has no
  public API documentation. X Browser documents `GM_*` functions only.
- **torn.plus is a real platform with its own userscript runtime.** It has
  an Android app with a WebView, a browser extension, and a desktop app.
  All three run userscripts from its own script library. Its docs list a
  large `GM_*` and `GM.*` surface, `@require`, and `unsafeWindow` as the
  page window **(src, from its public bundle)**. Its review scan holds any
  script that uses `eval` or `new Function`.
- **Torn PDA is the main mobile platform.** At least 163 Torn scripts on
  Greasy Fork name PDA in their name or description (a lower bound). PDA has 100K+
  downloads on Google Play. It runs scripts in the page context, and it does
  not load `@require` files **(src, store)**.
- **Greasemonkey 4 has no `GM_xmlhttpRequest`.** It only has
  `GM.xmlHttpRequest` **(src)**. FFScouter cannot reach its API there
  today. Issue #123 tracks this.
- **Sandboxes differ by browser, not only by manager.** Tampermonkey runs
  scripts in the page by default. On Safari it can give a separate context
  where `unsafeWindow` does not carry page objects (ADR 0007). Safari
  Userscripts does not define `unsafeWindow` at all.

## Pair table

"GM\_xhr" is `GM_xmlhttpRequest`. "GM.xhr" is `GM.xmlHttpRequest`.
"GM\_get" is `GM_getValue`. "uW" is `unsafeWindow`. "Default context"
tells where a script with grants runs. No `@sandbox` or `@inject-into`
key is set.

### Desktop

| Pair | Status | GM\_xhr | GM.xhr | GM\_get | uW | `@require` | Default context |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chrome + Tampermonkey | Maintained, v5.5.x, MV3 | yes | yes | yes | yes | yes | page (`raw`) |
| Chrome + Violentmonkey | Maintained, v2.50.0, MV3 since 2026-07 | yes | yes | yes | yes | yes | page (CSP fallback: content) |
| Firefox + Tampermonkey | Maintained, v5.5.0, 840K users | yes | yes | yes | yes | yes | page (`raw`) |
| Firefox + Violentmonkey | Maintained, v2.50.0, 213K users | yes | yes | yes | yes | yes | page (CSP fallback: content) |
| Firefox + Greasemonkey 4 | Maintained, v4.14, 155K users | **no** | yes | **no** (`GM.getValue` only) | yes | yes | content (sandbox) |
| Edge + Tampermonkey | Maintained, v5.5.1, 13.8M users | yes | yes | yes | yes | yes | page (`raw`) |
| Edge + Violentmonkey | Maintained, v2.50.0, 909K users | yes | yes | yes | yes | yes | page (CSP fallback: content) |
| Safari (macOS) + Tampermonkey | Paid app, v5.6.6243, last update Oct | yes | yes | yes | separate context in one report | yes | unclear |
| Safari (macOS) + Userscripts | Maintained, v4.8.6 (2026-01) | yes | yes | **no** (`GM.getValue` only) | **no** (undefined) | yes | content (forced by any grant) |

### Mobile

| Pair | Status | GM\_xhr | GM.xhr | GM\_get | uW | `@require` | Default context |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Torn PDA (Android, iOS) | Maintained, v4.0.1 (2026-11-19) | yes, routed to PDA HTTP (see notes) | yes | yes | yes (= page `window`) | **no** (parsed, not loaded) | page |
| torn.plus Android app | Maintained, closed source | yes, with limits | yes | yes | yes (= page `window`) | yes (checked, kept on phone) | page, per script wrapper |
| Firefox Android + Tampermonkey / Violentmonkey / Greasemonkey | Same add-ons as desktop, Android marked compatible | as desktop | as desktop | as desktop | as desktop | as desktop | as desktop |
| Edge Android + Tampermonkey / Violentmonkey | In the Edge Android catalog since 2025 | as desktop | as desktop | as desktop | as desktop | as desktop | untested |
| Chrome Android | No extensions | n/a | n/a | n/a | n/a | n/a | n/a |
| Kiwi Browser | Archived, unmaintained since 2025-01 | n/a | n/a | n/a | n/a | n/a | n/a |
| Via Browser | Status unknown (site copyright 2015-2024), closed source | unknown | unknown | unknown | unknown | breaks FFScouter (issue #2) | unknown |
| X Browser | Maintained, changelog 2026-11-12 | yes | not documented | yes | not documented | yes | not documented |
| iOS Safari + Userscripts | Same app as macOS | as macOS | as macOS | as macOS | as macOS | as macOS | as macOS |
| iOS Safari + Tampermonkey | Same paid app as macOS, iOS 15+ | as macOS | as macOS | as macOS | as macOS | as macOS | unclear |

## Notes per platform

### Chrome and Edge (Chromium, Manifest V3)

- Chrome 138 and later need the per-extension "Allow User Scripts" toggle
  for any `userScripts` API manager. Before Chrome 138 the user turns on
  Developer mode **(doc: Chrome `userScripts` API)**. Tampermonkey's FAQ
  Q209 says the same for Chrome and Edge **(doc)**.
- The `USER_SCRIPT` world "is exempt from the page's CSP" by default
  **(doc: Chrome `userScripts` API)**. The `MAIN` world shares the page's
  JavaScript.
- Tampermonkey `@sandbox`: "raw" runs the script in the page (`MAIN_WORLD`).
  With no `@sandbox` key, raw is the default (per the docs).
  When CSP blocks raw, the script moves to the next enabled sandbox. `JavaScript`
  mode gets a special `USERSCRIPT_WORLD` only on Firefox. `DOM` mode runs in
  the isolated content script world **(doc)**.
- Tampermonkey `@grant none` disables the sandbox and gives no `GM_*`
  functions **(doc)**. Tampermonkey documents both `GM_xmlhttpRequest` and
  the promise form `GM.xmlHttpRequest` **(doc)**.
- Tampermonkey 5.5.1 (2026-10-01): "Injecting a userscript now requires a
  special extension permission." **(doc: changelog)**
- Violentmonkey Manifest V3 history **(doc: GitHub releases)**:
  - v2.41.2 (2026-07-07, beta): "MV3 version for Chrome ... requires
    Chrome/ium 135+".
  - v2.43.0 (2026-07-14): first stable release after it. Issue #1934
    ("Manifest V3 for Chrome") closed as completed on 2026-07-16.
  - v2.46.0 (2026-07-29): "Alternative page mode" gives real
    `document-start` timing in MV3 Chromium. It is off by default. The
    notes advise it only for pages where all injected scripts and their
    data add up to less than 1 MB.
  - v2.50.0 (2026-10-26): the release ships a `Violentmonkey-mv3` zip and a
    self-hosted `Violentmonkey-mv2` crx. The MV3 `manifest.json` says
    `manifest_version: 3`, `minimum_chrome_version: 135.0`, and asks for the
    `userScripts` permission **(src)**.
- Violentmonkey: sandbox "is enabled by default and disabled only if
  `@grant none` is specified." `GM.xmlHttpRequest` exists since VM 2.18.3
  **(doc)**. With `@inject-into auto`, Violentmonkey tries the page first. When CSP
  blocks the page, it uses the content script **(doc, from the earlier research file
  below)**.
- Risk for FFScouter **(untested)**: in MV3 Violentmonkey without
  "Alternative page mode", `document-start` can run later than on MV2.
  `src/` has no network hook today. So FFScouter likely does not need
  early timing, and the risk is small.
- Custom elements: in Chromium, `window.customElements` is `null` in
  isolated worlds. A Chromium layout test from about Chrome 56 checks this
  **(forum, dated)**. The map already forbids custom elements, so this does
  not block anything.

### Firefox

- Add-on store data from the AMO API **(store)**:
  Tampermonkey 5.5.0 (2026-05-08), 840,417 daily users. Violentmonkey 2.50.0
  (2026-10-26), 212,830. Greasemonkey 4.14 (2026-06-02), 155,163. All three
  list both Firefox and Firefox for Android as compatible.
- Greasemonkey 4 exposes only these APIs: `GM.deleteValue`, `GM.getValue`,
  `GM.listValues`, `GM.setValue`, `GM.getResourceUrl`, `GM.notification`,
  `GM.openInTab`, `GM.registerMenuCommand`, `GM.setClipboard`,
  `GM.xmlHttpRequest` (`src/supported-apis.js`) **(src)**. The internal
  `GM_*` names in `api-provider-source.js` are only bound to `GM.*`.
- Greasemonkey 4 supports `@require` ("There can be any number of @require
  keys") **(doc: Metadata Block)**. `document-end` is "The only guaranteed
  working value in Greasemonkey 4.x" for `@run-at` **(doc)**. So
  `document-start` is not reliable there.
- Greasemonkey 4: "we are currently unable to make @grant none scripts work
  in the same way" for `unsafeWindow`. Scripts must use `cloneInto` and
  `exportFunction` to share objects with the page **(doc: 2017 announcement)**.
- Tampermonkey on Firefox uses Firefox's native `userScripts` API. With
  Adblocker Ultimate on, `document.createElement` for a custom element can
  return a broken element (ADR 0003) **(repo)**.
- Firefox content scripts have long open bugs where web components built in
  the content script start as the base class (Mozilla bugs 1614251,
  1492002) **(forum)**.
- Issue #23: a player with both Greasemonkey and Tampermonkey in Firefox
  for Android did not see the settings panel. Removing one manager fixed
  it. The cause is unknown **(repo)**.

### Safari (macOS and iOS)

- Safari Userscripts (quoid) README **(doc)**:
  - `@inject-into` takes `auto` (default), `content`, `page`. The GM APIs
    work only in `content` mode.
  - A script with no `@grant` lines gets `@grant none`.
  - The App Store branch (`release/4.x.x`) lists `GM.getValue`,
    `GM.setValue`, `GM.xmlHttpRequest`, `GM_xmlhttpRequest`, `GM.addStyle`,
    `GM.info` and `GM_info`, among others. It lists no `GM_getValue` and no
    `unsafeWindow`.
  - `@require` files are downloaded once at save time. They are not
    checked for updates.
  - "Currently there is no way to allow extension content scripts to bypass
    CSPs in Safari."
- ADR 0007 addendum: `unsafeWindow` is undeclared in Userscripts, so a bare
  reference throws `ReferenceError`. `@require` code runs in the same
  `Function(...)` call as the script **(repo)**.
- Tampermonkey for Safari is one paid App Store app ($2.99) for iPhone,
  iPad and Mac. It needs iOS 15 or macOS 11. Latest version 5.6.6243, dated
  "Oct 9". 62 ratings, 3.1 average **(store)**. App Store reviews say it
  does not work on CSP sites and call it abandoned **(forum)**.
- ADR 0007: on one Safari plus Tampermonkey setup, `unsafeWindow` was a
  separate context. `unsafeWindow.React` was `undefined` on every load. Fetch
  plus `new Function` did not put the result on the observed `window`
  **(repo)**.
- The KIRA NEXUS Torn script tells iOS players to use the Userscripts app
  in Safari **(forum)**.

### Torn PDA

- The GM support table is in `docs/userscripts/gm-compatibility.md`
  **(doc)**. It lists both the `GM.*` and the `GM_*` form for these names:
  - values: `getValue`, `getValues`, `setValue`, `setValues`,
    `deleteValue`, `listValues`
  - other: `info`, `addStyle`, `notification`, `setClipboard`,
    `xmlHttpRequest`
- Both `GM.xmlHttpRequest` and `GM_xmlhttpRequest` go through the PDA
  HTTP handlers. "`unsafeWindow` is also exposed and points at the page
  `window`."
- `@require`: the same document says "Header parsing and storage" only,
  with "Implement automatic loading of required scripts" as a TODO. The
  source matches: `requires` is stored in `UserScriptModel` and is never
  fetched **(doc, src)**. ADR 0007 also says PDA ignores `@require`
  **(repo)**.
- Injection: `wrapSource()` wraps each script in
  `(function() { ... }());` and injects it into the page. There is no
  sandbox. `@run-at document-start` maps to an early injection time
  **(src)**.
- Conflict to check: ADR 0001 (2026-06-14) saw `GM_xmlhttpRequest` return
  an empty body inside PDA. PDA's docs (2026-05-06 refresh) say
  `GM_xmlhttpRequest` routes through the PDA HTTP handlers. The PDA
  changelog has "Fixed regression in GET requests from GM_xmlhttpRequest".
  FFScouter keeps using `PDA_httpGet` and `PDA_httpPost`, so this does not
  block anything **(untested)**.
- PDA has no `@grant` enforcement yet. Since v3.14.0 or earlier it shows
  a warning dialog for scripts that declare `@grant` **(src: changelog)**.
- Store data: Google Play shows 100K+ downloads. The App Store shows
  v4.0.1 (2026-11-19), 275 ratings, iOS 15.0 minimum **(store)**.

### torn.plus

All facts here come from the public bundle of `https://torn.plus`, mainly
the `/developers/userscripts` page **(src, closed source)**.

- Torn Plus is "an independent companion platform" for Torn. It has an
  Android app, a browser extension, a desktop app, and a web dashboard.
  The site uses the labels "Get it on Google Play" and "Add to Chrome".
  The exact store listings were not found.
- The developer hub says Torn Plus userscripts run "in the Torn Plus app,
  the extension, TornPDA and script managers". Scripts reach players
  through the Torn Plus userscript library. A developer publishes by
  pasting code, uploading a `.user.js`, or giving its address. Greasy Fork
  addresses are read for the licence.
- How scripts run in the app:
  - "`@match`, `@include` and `@exclude` work as in Tampermonkey.
    `@run-at document-start` runs before Torn's page is parsed."
  - Each script runs in its own function. That function gets the GM
    functions, the PDA functions and `TornPlus`.
  - "`unsafeWindow` is the page's own window."
  - At install and at each update, the phone fetches the `@require` and
    `@resource` files and keeps them. A file that does not match what
    Torn Plus checked stops the script from running.
  - The app has no background page, menu, downloads, or tab list. A
    script cannot read other sites' cookies.
  - `###PDA-APIKEY###` is replaced with the player's key, as in PDA.
  - `PDA_httpGet`, `PDA_httpPost`, `PDA_httpPut`, `PDA_httpDelete` and
    `PDA_httpPatch` "work as in TornPDA".
- The supported functions table has an app column. Most names exist in
  both the `GM_*` and the `GM.*` form.
  - "yes": `getValue`, `setValue`, `listValues`, `getValues`,
    `addValueChangeListener`, `xmlhttpRequest`, `addStyle`,
    `getResourceText`, `getResourceURL`
  - "partial": `info`, `notification`, `openInTab`
  - "no": `addElement`, `log`, `registerMenuCommand`, `download`,
    `cookie`, `webRequest`
- `GM_xmlhttpRequest` in the app: "Responses are text: responseType is
  ignored. responseHeaders is a JSON object as text, not header lines.
  onprogress and onreadystatechange fire once, at the end."
- In the app, a script's `localStorage` and `sessionStorage` "are the
  script's own". The page's own `localStorage` is off until the script
  declares `page-storage` and the player allows it. This matters for
  FFScouter, which keeps state in torn.com `localStorage` and IndexedDB
  **(untested)**.
- The review scan "refuses" obfuscated code. Minified code is fine. It
  "holds" a script that uses "`eval`, `new Function`, and `setTimeout` or
  `setInterval` given text", or that reads `document.cookie`. It flags
  `@connect *`.
- Torn Plus also publishes its own battle-stat estimates through
  `TornPlus.estimates.get`. That is the same kind of data as FFScouter.

### Small Android browsers

- **Kiwi Browser**: the `kiwibrowser/src.next` README says "Kiwi Browser is
  now archived. It will no longer be maintained after January 2025." It
  points users to Microsoft Edge and says Kiwi's extension code went into
  Edge Canary **(src)**. Torn scripts still name it **(forum)**:
  - Pickpocket J.A.R.V.I.S.: "Supported: Kiwi Browser (for mobile)"
  - torn-crime-crack-helper: names PDA, Kiwi, and Alook
  - KIRA NEXUS: Kiwi plus Tampermonkey
- **Edge for Android**: extensions reached the stable channel in March
  2025. Tampermonkey and Violentmonkey were in the first group of about 22
  extensions **(forum: news coverage)**. No 2026 primary source was found.
- **Via Browser**: issue #2 is from a player on Via. They chose Via because
  PDA was "too heavy" for a low-end phone. The settings panel did not
  appear. The owner installed Via, reproduced it, and found that removing
  the `@require` line fixes it **(repo)**. The Via site says it has "script
  support" but documents no GM APIs. A Reddit user calls Via "just a
  webview browser" **(forum)**.
- **X Browser**: its docs list these `GM_*` functions only:
  - values: `GM_setValue`, `GM_getValue`, `GM_listValues`,
    `GM_deleteValue`
  - network: `GM_xmlhttpRequest`, `GM_download`, `GM_cookie`
  - page: `GM_addStyle`, `GM_addElement`, `GM_notification`,
    `GM_setClipboard`, `GM_openInTab`, `GM_info`
  - menus: `GM_registerMenuCommand`, `GM_unregisterMenuCommand`
  - resources: `GM_getResourceText`, `GM_getResourceURL`

  It supports `@require`, `@grant`, and `@run-at document-start`
  **(doc)**. It does not mention `GM.*`,
  `unsafeWindow`, or `@connect`. No Torn player use was found.
- A Greasy Fork library ("Userscript Runtime") says data saved with GM
  storage in X Browser and Via "will actually NOT be saved" **(forum)**.

## Signs of Torn usage

Greasy Fork search through `api.greasyfork.org`, limited to scripts for
torn.com **(forum)**. The search also matches the long "additional info"
text. It stems words, so common words give false hits. Only rare words
give useful counts.

- "PDA" in the name or description: 163 of 634 unique Torn scripts seen
  across all queries. Each query returned at most 100 results, so 163 is
  a lower bound. Top examples have 2,000 to 2,900 installs each.
- "kiwi": 8 scripts. Three were checked by hand and do name Kiwi.
- "alook": 10 hits. Only torn-crime-crack-helper names Alook. Two other
  hits checked by hand do not.
- "firefox android": 10 scripts. One checked script says "Compatible with
  Firefox Android and Tampermonkey."
- "via browser", "x browser", "edge canary": no checked script names these
  browsers. The raw hit counts came from fuzzy matches on
  "browser".
- FFScouter's own issues: Via (#2), Firefox for Android with two managers
  (#23), Safari with Tampermonkey and Safari Userscripts (ADR 0007).
- Torn PDA has native FFScouter features (`ffscouter_note_text.dart`), and
  its changelog credits fixes by this repository's maintainer **(src)**.

## What this means for the React removal map

These are inferences for issue #120, not decisions **(untested)**.

- Dropping `@require` and `unsafeWindow` removes the two features that
  differ most across platforms. After that, FFScouter needs only
  `GM_xmlhttpRequest` (or the PDA handlers) and plain DOM access.
- With `@require` gone, Via can possibly work. Its GM surface is still unknown.
- Greasemonkey 4 still fails until issue #123 adds `GM.xmlHttpRequest`.
  Safari Userscripts and X Browser expose `GM_xmlhttpRequest`, so they do
  not need that change.
- No platform found here needs `eval` or `new Function`. torn.plus actively
  holds scripts that use them.
- A render approach that writes into plain DOM containers works in every
  context above: page context (PDA, torn.plus, Tampermonkey `raw`), content
  script (Userscripts, Greasemonkey), and the Chrome `USER_SCRIPT` world.

## Gaps

- The Torn forums live on torn.com and were not read. They are the best
  source for which browsers players use.
- No primary source gives Via's GM API list, sandbox, or CSP behaviour.
  Someone needs to test it on a phone.
- X Browser: `unsafeWindow`, `GM.*`, and the context a script runs in are not
  documented.
- Edge for Android: no 2026 source says that Tampermonkey and
  Violentmonkey are still in the catalog, or which context they use there.
- Tampermonkey for Safari: no primary source says which context scripts run
  in, or whether the macOS and iOS builds differ. Its Safari changelog
  was not readable.
- torn.plus: no source says whether the app runs a script from outside
  its library. No source says whether FFScouter needs the `page-storage`
  permission to keep its torn.com `localStorage` and IndexedDB. The store
  listings and user counts were not found.
- Torn PDA: whether `GM_xmlhttpRequest` now works inside PDA (ADR 0001
  said it did not).
- Violentmonkey MV3: whether FFScouter needs early `document-start`
  timing at all. If it does, whether it works without "Alternative page
  mode".
- Chrome isolated worlds: the `customElements` claim rests on an old
  Chromium test seen through a search summary.

## Sources

- FFScouter: `vite.config.ts`, ADR 0001, 0003, 0007, `CONTEXT.md`, issues
  [#2](https://github.com/xentac/FFScouter/issues/2),
  [#23](https://github.com/xentac/FFScouter/issues/23),
  [#120](https://github.com/xentac/FFScouter/issues/120),
  [#123](https://github.com/xentac/FFScouter/issues/123).
- Earlier research: `docs/research/script-metrics-cross-tab.md` on branch
  `research/script-metrics-cross-tab`.
- Chrome `userScripts` API:
  <https://developer.chrome.com/docs/extensions/reference/api/userScripts>
- Tampermonkey docs: `@sandbox`
  <https://www.tampermonkey.net/documentation.php?locale=en&q=sandbox>,
  `@grant` <https://www.tampermonkey.net/documentation.php?q=grant>,
  `GM_xmlhttpRequest`
  <https://www.tampermonkey.net/documentation.php?q=GM_xmlhttpRequest>,
  FAQ Q209 <https://www.tampermonkey.net/faq.php?q=Q209>, changelog
  <https://www.tampermonkey.net/changelog.php>
- Tampermonkey App Store listing:
  <https://apps.apple.com/us/app/tampermonkey/id6738342400>
- Violentmonkey releases:
  <https://github.com/violentmonkey/violentmonkey/releases>, issue #1934
  <https://github.com/violentmonkey/violentmonkey/issues/1934>, GM API docs
  <https://violentmonkey.github.io/api/gm/>, Chrome Web Store
  <https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag>
- Greasemonkey: `src/supported-apis.js` and `src/bg/api-provider-source.js`
  in <https://github.com/greasemonkey/greasemonkey>, Metadata Block
  <https://wiki.greasespot.net/Metadata_Block>, API
  <https://wiki.greasespot.net/Greasemonkey_Manual:API>, 2017 announcement
  <https://www.greasespot.net/2017/09/greasemonkey-4-for-script-authors.html>
- AMO API: `https://addons.mozilla.org/api/v5/addons/addon/<slug>/` for
  `tampermonkey`, `violentmonkey`, `greasemonkey`.
- Edge Add-ons API:
  `https://microsoftedge.microsoft.com/addons/getproductdetailsbycrxid/<id>`
  for Tampermonkey (`iikmkjmpaadaobahmlepeloendndfphd`) and Violentmonkey
  (`eeagobfjdenkkddmbclomhiblgggliao`).
- Safari Userscripts README (main and `release/4.x.x`):
  <https://github.com/quoid/userscripts>
- Torn PDA: `docs/userscripts/gm-compatibility.md`,
  `lib/models/userscript_model.dart`, `lib/utils/changelog.dart` in
  <https://github.com/Manuito83/torn-pda>. Google Play
  <https://play.google.com/store/apps/details?id=com.manuito.tornpda>.
  App Store lookup `https://itunes.apple.com/lookup?id=1510138514`.
- torn.plus: <https://torn.plus/developers/userscripts> (JavaScript chunk
  `assets/UserscriptsPage-*.js`) and <https://torn.plus/developers>.
- Kiwi Browser README: <https://github.com/kiwibrowser/src.next>
- X Browser docs: <https://www.xbext.com/docs/user-script-api-reference.html>,
  <https://www.xbext.com/docs/how-to-use-tampermonkey-user-script-in-xbrowser.html>
- Via Browser site: <https://viayoo.com/en/>
- Greasy Fork Torn scripts: Pickpocket J.A.R.V.I.S.
  <https://greasyfork.org/en/scripts/477842>, torn-crime-crack-helper
  <https://greasyfork.org/en/scripts/482828>, KIRA NEXUS
  <https://greasyfork.org/en/scripts/562779>, script 606126
  <https://greasyfork.org/en/scripts/606126>. Search API
  `https://api.greasyfork.org/en/scripts/by-site/torn.com.json?q=<term>`.
- Userscript Runtime library: <https://greasyfork.org/en/scripts/433348>
- Edge for Android extensions (news):
  <https://www.windowslatest.com/2025/03/14/microsoft-edge-beats-google-chrome-gets-extensions-store-web-on-android/>
- Kiwi replacement thread (Reddit mirror):
  <https://reddit.sudovanilla.org/r/kiwibrowser/comments/1itfd7o/anything_simular_to_kiwi_that_can_use>
- Firefox web components in content scripts:
  <https://bugzilla.mozilla.org/show_bug.cgi?id=1614251>,
  <https://bugzilla.mozilla.org/show_bug.cgi?id=1492002>
