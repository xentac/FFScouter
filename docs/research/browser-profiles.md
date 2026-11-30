# Research: per-pair browser profiles for manual testing

Research for [issue #116](https://github.com/xentac/FFScouter/issues/116)
(child of wayfinder map [issue #113](https://github.com/xentac/FFScouter/issues/113)).

Question: on Linux, how can the maintainer open one browser profile for
each pair of browser and userscript manager? Each profile holds the
FFScouter dev build from `bun run dev:tm`, for manual testing. Can the same
profiles drive automated smoke tests against a local page? What is the
cheapest way to cover Safari, Torn PDA, and mobile browsers?

The profiles never automate torn.com. The maintainer drives Torn by hand.

Machine checked: NixOS 26.05, Chromium 158.0.8127.88,
Google Chrome 158.0.8127.88, Firefox 161.0. Claims marked
"tested here" were run on this machine on 2026-11-30 in headless mode
against `about:blank`. No test loaded the FFScouter script, so no test
touched torn.com.

## Summary

- Use **Chromium**, not Google Chrome, for the Chrome pairs. On Linux,
  branded Chrome ignores the per-profile extension files and the
  `--load-extension` flag. Chromium honors both.
- One directory per pair is the whole profile. Chromium takes
  `--user-data-dir=DIR`. Firefox takes `-profile DIR -no-remote`.
- Extensions can be preinstalled by script, per profile, with no store
  clicks. Chromium reads `DIR/External Extensions/<id>.json`. In
  Firefox, set `extensions.autoDisableScopes` to `0` in `user.js`, and
  Firefox then loads `DIR/extensions/<id>.xpi`.
- Some steps stay manual, once per profile: the Chrome "Allow User
  Scripts" toggle, and installing the dev script into the manager.
- Only Violentmonkey picks up watch rebuilds live. Tampermonkey and
  Greasemonkey update by `@version`, and the dev `@version` does not
  change between rebuilds.
- The dev build cannot run on a local page. It matches only
  `https://www.torn.com/*` and `@require`s a file from torn.com. Smoke
  tests need a separate test build.
- Safari and iOS need a volunteer with Apple hardware. Torn PDA and
  Firefox for Android can run in the Android emulator.

## The pair matrix

The matrix is not a full cross product.

| Browser  | Manager       | Works with the dev build?                          |
| -------- | ------------- | -------------------------------------------------- |
| Chromium | Tampermonkey  | Yes. Needs "Allow User Scripts".                    |
| Chromium | Violentmonkey | Yes. Needs "Allow User Scripts".                    |
| Firefox  | Tampermonkey  | Yes.                                               |
| Firefox  | Violentmonkey | Yes.                                               |
| Firefox  | Greasemonkey  | Loads, but network calls fail (no `GM_xmlhttpRequest`). |
| Chromium | Greasemonkey  | Does not exist. Greasemonkey is Firefox only.      |

Greasemonkey 4 lists only `GM.xmlHttpRequest` in its API, not
`GM_xmlhttpRequest`
([Greasemonkey Manual: API](https://wiki.greasespot.net/Greasemonkey_Manual:API)).
The dev header grants `GM_xmlhttpRequest` (see `dist/base-dev.user.js`).
Support is tracked in
[issue #123](https://github.com/xentac/FFScouter/issues/123).

Add an Adblocker Ultimate profile for the ADR 0003 case. ADR 0003 names
Firefox with Tampermonkey, so the pair is Firefox, Tampermonkey, and
Adblocker Ultimate.

### Extension IDs

Checked against the store pages and the AMO API on 2026-11-30.

| Extension          | Chrome Web Store ID                | Firefox add-on ID                          |
| ------------------ | ---------------------------------- | ------------------------------------------ |
| Tampermonkey       | `dhdgffkkebhmkfjojejmpbldmpobfkfo` | `firefox@tampermonkey.net`                 |
| Violentmonkey      | `jinjaccalgkegednnccohejagnlnfdag` | `{aecec67f-0d10-4fa7-b7c7-609a2db280cf}`   |
| Greasemonkey       | none                               | `{e4a8a97b-f2ed-450b-b12d-ee082ba24781}`   |
| Adblocker Ultimate | `ohahllgiabjaoigichmmfljhkcfikeof` | `adblockultimate@adblockultimate.net`      |

The Firefox IDs come from
`https://addons.mozilla.org/api/v5/addons/addon/<slug>/` (field `guid`).

## Chromium profiles

### Create and launch

Chromium keeps all state for a profile in its user data directory. Pass
`--user-data-dir` to get a fresh, isolated one. Two instances cannot
share one directory
([Playwright `launchPersistentContext`](https://playwright.dev/docs/api/class-browsertype#browser-type-launch-persistent-context)).

```sh
chromium --user-data-dir="$HOME/.local/share/ffs-profiles/chromium-tm" \
  --no-first-run http://localhost:5174/base-dev.user.js
```

A custom directory also keeps remote debugging available. Since
Chrome 136, `--remote-debugging-port` is ignored for the default data
directory and needs `--user-data-dir`
([Chrome blog](https://developer.chrome.com/blog/remote-debugging-port)).

### Why Chromium and not Google Chrome

- Chrome 137 removed `--load-extension` from Chrome branded builds. It
  still works in Chromium and Chrome for Testing
  ([chromium-extensions PSA](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/1-g8EFx2BBY/m/S0ET5wPjCAAJ)).
- On Linux, Chrome documents external extension files only in the
  system directories `/opt/google/chrome/extensions/` and
  `/usr/share/google-chrome/extensions/`
  ([Chrome docs: alternative installation methods](https://developer.chrome.com/docs/extensions/how-to/distribute/install-extensions)).
- Home Manager refuses `programs.chromium.extensions` for Google Chrome
  on Linux. Its assertion says: "Google Chrome only loads external
  extensions from system-managed directories, which Home Manager does
  not manage"
  ([home-manager `modules/programs/chromium.nix`](https://github.com/nix-community/home-manager/blob/master/modules/programs/chromium.nix)).
- Tested here: the same `External Extensions` files installed all three
  extensions in Chromium 158 and none in Google Chrome 158.

On this machine, Chromium and Chrome have the same engine version (158).
For script tests, Chromium is a fair stand-in for Chrome.

### Preinstall extensions per profile

Write one JSON file per extension into the profile before first launch.
Chromium downloads the extension from the Web Store and enables it.
Chromium does not ask Linux users to accept it
([Chrome docs](https://developer.chrome.com/docs/extensions/how-to/distribute/install-extensions)).
Home Manager uses the same file layout under `~/.config/chromium`
(source above). The directory sits inside the user data directory, so
it works for any `--user-data-dir`.

```sh
dir="$HOME/.local/share/ffs-profiles/chromium-vm"
mkdir -p "$dir/External Extensions"
echo '{"external_update_url":"https://clients2.google.com/service/update2/crx"}' \
  > "$dir/External Extensions/jinjaccalgkegednnccohejagnlnfdag.json"
```

Tested here: Chromium 158 installed Tampermonkey 5.5.1, Violentmonkey
2.50.0, and Adblocker Ultimate 4.4.7 this way into a new directory. The
`Preferences` file showed Violentmonkey with `from_webstore: true` and
no disable reasons.

The NixOS option `programs.chromium.extensions` is not a fit. It sets
the `ExtensionInstallForcelist` policy, which applies to every profile
on the machine.

### Allow User Scripts (manual, once per profile)

Both Chrome managers are Manifest V3 and request the `userScripts`
permission (tested here, from their `manifest.json`). In Chrome 138 and
later, the user must open the extension's details page and turn on
**Allow User Scripts**. Before 138, the Developer mode switch did this job
([Chrome `userScripts` API][cr-us]).
Tampermonkey 5.3 and later documents the same step
([Tampermonkey FAQ Q209][tm-q209]).
No source found a way to preset this toggle, so treat it as a manual
first-run step.

## Firefox profiles

### Create and launch

```sh
firefox -no-remote -profile "$HOME/.local/share/ffs-profiles/firefox-tm" \
  http://localhost:5174/base-dev.user.js
```

`-profile` starts Firefox with the profile at a path. `-no-remote`
implies `-new-instance`, so a second Firefox with another profile can
run beside the daily one. `-CreateProfile` also exists. It puts the
new profile in the default directory
([Firefox command line options][ff-cli]).
A plain empty directory passed to `-profile` works, so a launcher does
not need `-CreateProfile` or `profiles.ini`.

### Preinstall extensions per profile

Copy the signed `.xpi` from AMO to `DIR/extensions/<add-on id>.xpi`,
and write a `user.js` that enables sideloaded add-ons.

```sh
dir="$HOME/.local/share/ffs-profiles/firefox-tm-abu"
mkdir -p "$dir/extensions"
curl -sL -o "$dir/extensions/firefox@tampermonkey.net.xpi" \
  https://addons.mozilla.org/firefox/downloads/latest/tampermonkey/latest.xpi
curl -sL -o "$dir/extensions/adblockultimate@adblockultimate.net.xpi" \
  https://addons.mozilla.org/firefox/downloads/latest/adblocker-ultimate/latest.xpi
echo 'user_pref("extensions.autoDisableScopes", 0);' > "$dir/user.js"
```

Firefox ships `extensions.autoDisableScopes` set to `15`. The source
comment says this disables add-ons "not installed by the user in all
scopes"
([`browser/app/profile/firefox.js`][ff-js]).
Setting it to `0` turns that off for the profile. Mozilla's 2019
sideloading change did not affect add-ons in the profile folder
([Mozilla Add-ons blog][amo-blog]).

Tested here: Firefox 161 loaded Tampermonkey 5.5.0, Violentmonkey
2.50.0, Greasemonkey 4.14, and Adblocker Ultimate 4.4.7 this way.
`extensions.json` showed each one with `location: app-profile`,
`active: true`, and `userDisabled: false`.

Firefox does not need an "Allow User Scripts" step.

### Nix options

- Home Manager `programs.firefox.profiles.<name>.extensions.packages`
  installs add-ons per profile, from NUR `rycee.firefox-addons`. After
  the first install, the user must enable them in Firefox
  ([Home Manager Firefox options](https://nix-community.github.io/home-manager/options/home-manager/programs/firefox.html)).
- Firefox policies (`policies.json`) live in the installation's
  `distribution` directory or in `/etc/firefox/policies`
  ([Firefox policy templates](https://mozilla.github.io/policy-templates/)).
  They follow the installation, not the profile. On this machine the
  Nix-wrapped Firefox already has a `distribution/policies.json`.

The plain `extensions/` copy is simpler than either option. It needs no
rebuild and keeps each profile self-contained.

## Installing the dev script

The dev server is `bun run dev:tm`. It runs the watch build
(`scripts/watch.ts`, which calls `vite build --mode dev`) and
`serve dist -l 5174 --cors`. The script URL is
`http://localhost:5174/base-dev.user.js`. Tested here: `serve` returns
an `ETag` and no `Cache-Control` header.

Open that URL in the profile. Each manager catches `.user.js` URLs and
shows its install page. Installing is a manual click in every manager.

### How each manager picks up rebuilds

The dev `@version` comes from `git describe --tags --always`
(`getFallbackVersion` in `vite.config.ts`). A new git commit under the
working copy is the only thing that changes it. Edits in the jj working copy
rebuild the file but keep the same `@version`.

- **Violentmonkey** is the only live option. Its install page has a
  **Track external edits** button. The installer tab must stay open.
  Then Violentmonkey reinstalls the script on each file change. The
  server URL must use the host name `localhost` and end in `.user.js`.
  Firefox can slow down the checks
  ([Violentmonkey: edit scripts with your favorite editor](https://violentmonkey.github.io/posts/how-to-edit-scripts-with-your-favorite-editor/)).
- **Greasemonkey** re-downloads from the install location. It installs
  the download only for a higher `@version`
  ([Greasespot wiki: Metadata Block](https://wiki.greasespot.net/Metadata_Block)).
  Watch rebuilds do not update it. Reinstall by opening the URL again.
- **Tampermonkey** needs `@version` for update checks.
  `@downloadURL none` turns checks off
  ([Tampermonkey docs](https://www.tampermonkey.net/documentation.php?q=update_url)).
  The docs do not say what happens with no `@updateURL` and an
  unchanged version. Reinstall by opening the URL again.
- **Tampermonkey on Chromium** has one more option. The FAQ describes a
  script that holds only a header and `@require file:///path/to/file`.
  It also needs file URL access
  ([Tampermonkey FAQ Q402][tm-q402]).
  That stub needs the full FFScouter header (`@grant`, `@connect`,
  `@match`, `@run-at`, and the React `@require`).

## Automated smoke tests

### The blocker: the dev build cannot run on a local page

The dev header has `@match https://www.torn.com/*` and
`@require https://www.torn.com/builds/react-umd/react-dom...js`
(`vite.config.ts`, ADR 0007). So:

- The script never runs on `http://localhost`.
- At install time, every manager fetches the `@require` file from
  torn.com. An automated install of the dev build is
  automated torn.com access.

A smoke test needs its own build edition. It needs a local `@match`,
for example `http://localhost:5175/*`. It also needs a local copy of the
React file in `@require`, from the same local server. That edition is the first
piece of work before any automation. Later, the React migration in #113
removes the `@require` entirely.

Do not reuse the manual profiles for automation. The manual profiles
hold the real dev build, so any automated launch of them can reach
torn.com through the manager. Build automation profiles from the same
recipe, in a separate directory, with only the test edition installed.

### Chromium with Playwright

Playwright loads extensions only in Chromium, only with
`launchPersistentContext`, and recommends its bundled `chromium`
channel, which also runs headless. Branded Chrome and Edge removed the
side-load flags
([Playwright: Chrome extensions](https://playwright.dev/docs/chrome-extensions)).
`playwright-core` is already in `node_modules` as a transitive
dependency, and nixpkgs has `playwright` 1.58.2.

Unverified parts:

- Tampermonkey and Violentmonkey come from the Web Store as packed
  `.crx` files. `--load-extension` needs an unpacked directory. The
  `External Extensions` route is a candidate for a Playwright persistent
  context, but this was not tested.
- The "Allow User Scripts" toggle needs a click on
  `chrome://extensions` inside the test. Another option is a profile
  prepared by hand once and copied for each run.
- Driving the manager's install page with Playwright clicks is likely
  possible but was not tested.

Playwright warns against automating the default Chrome profile. It
recommends a separate, empty directory
([Playwright `launchPersistentContext`](https://playwright.dev/docs/api/class-browsertype#browser-type-launch-persistent-context)).

### Firefox with web-ext

`web-ext run` targets `firefox-desktop`, `firefox-android`, and
`chromium`. It copies `--firefox-profile` to a temporary profile unless
`--keep-profile-changes` is set. That flag makes the profile "insecure
for daily use"
([web-ext command reference](https://extensionworkshop.com/documentation/develop/web-ext-command-reference/)).
web-ext loads one extension from its source directory. It is built for
developing an extension, not a userscript. It fits only as a launcher
for a prepared profile. nixpkgs has `web-ext` 8.10.0.

Playwright does not support extensions in Firefox (see the Playwright
page above). Firefox WebDriver BiDi has `webExtension.install`. A Firefox-only
`moz:permanent` flag installs signed add-ons for good
([Firefox WebDriver BiDi extensions][ff-bidi]).
A profile with sideloaded `.xpi` files (tested above) is the simpler
route. Whether Playwright's patched Firefox loads profile add-ons was not
tested.

### Recommendation for automation

Start with Chromium, Violentmonkey, and Playwright against a local
fixture page and a test edition of the script. If the Chromium smoke
test proves useful, add Firefox next. Keep a network guard in the test, for
example a Playwright route that aborts every request to `torn.com`.

## What Linux cannot cover

| Target                       | Cheapest route                                                     |
| ---------------------------- | ------------------------------------------------------------------ |
| Safari (macOS) and iOS Safari | A volunteer with a Mac or iPhone                                  |
| Torn PDA (Android)           | Android emulator from Android Studio, PDA from Google Play         |
| Torn PDA (iOS)               | A volunteer with an iPhone                                         |
| Firefox for Android          | Android emulator, with Tampermonkey or Violentmonkey from AMO      |

### Safari and iOS

Safari runs only on Apple systems. CONTEXT.md ("Page React") records
two Safari setups that behave differently. In Tampermonkey,
`unsafeWindow` is a separate JavaScript context. The Userscripts
extension has no `unsafeWindow` at all. A volunteer who already plays Torn on Safari
covers both with no cost and no account risk. A remote device service
needs a Torn login on a shared device. This research did not check
whether those services allow Safari extensions.

### Torn PDA

- Torn PDA is a Flutter app (ADR 0001). Its GitHub releases carry no
  APK files (checked `v4.0.1` to `v3.17.0` with `gh api`). Use Google
  Play inside an emulator image that includes Play.
- Its "Remote URL" field rejects any value that does not contain
  `https`
  ([`userscripts_add_dialog.dart`](https://github.com/Manuito83/torn-pda/blob/master/lib/widgets/settings/userscripts_add_dialog.dart)).
  So `http://localhost:5174` does not work there. Paste the script
  source into the app, or serve it over HTTPS.
- Its update check installs only a newer `@version`
  (`checkForUpdates` in
  [`userscripts_provider.dart`](https://github.com/Manuito83/torn-pda/blob/master/lib/providers/userscripts_provider.dart)).
- nixpkgs has `android-studio` (unfree), which includes the emulator.

### Mobile browsers

Firefox for Android supports add-ons, and `web-ext run` can target
`firefox-android` (web-ext reference above). In an emulator, reach the
host dev server through the emulator's host alias or an `adb reverse`
port mapping. Violentmonkey tracking needs the host name `localhost`,
so `adb reverse tcp:5174 tcp:5174` fits better. This was not tested.

## Suggested profile set

| Profile directory  | Browser  | Extensions                          | Manual steps                        |
| ------------------ | -------- | ----------------------------------- | ----------------------------------- |
| `chromium-tm`      | Chromium | Tampermonkey                        | Allow User Scripts, install script  |
| `chromium-vm`      | Chromium | Violentmonkey                       | Allow User Scripts, install script  |
| `firefox-tm`       | Firefox  | Tampermonkey                        | Install script                      |
| `firefox-vm`       | Firefox  | Violentmonkey                       | Install script, track edits         |
| `firefox-gm`       | Firefox  | Greasemonkey                        | Install script                      |
| `firefox-tm-abu`   | Firefox  | Tampermonkey, Adblocker Ultimate    | Install script                      |

A future launcher can be a `just` recipe per profile. The repo
`justfile` today holds only devcontainer recipes. On first run, the
recipe creates the directory and extension files. Then it starts the
browser on the dev script URL. Building it is out of scope for #113.

## Open gaps

- Tampermonkey update behavior with no `@updateURL` and an unchanged
  `@version` is not documented. Test by hand.
- No source shows how to preset the Chrome "Allow User Scripts" toggle.
- Not tested: `External Extensions` inside a Playwright persistent
  context, Playwright clicks on a manager install page, and add-ons in
  Playwright's patched Firefox.
- The smoke-test build edition (local `@match`, local React `@require`)
  does not exist yet.
- Whether remote device services allow Safari extensions or Torn PDA
  was not checked.
- The Android emulator path for Torn PDA and Firefox for Android was not
  run on this machine.

[cr-us]: https://developer.chrome.com/docs/extensions/reference/api/userScripts
[tm-q209]: https://www.tampermonkey.net/faq.php?q=Q209
[tm-q402]: https://www.tampermonkey.net/faq.php?q=Q402
[ff-cli]: https://wiki.mozilla.org/Firefox/CommandLineOptions
[ff-js]: https://github.com/mozilla-firefox/firefox/blob/main/browser/app/profile/firefox.js
[amo-blog]: https://blog.mozilla.org/addons/2019/10/31/firefox-to-discontinue-sideloaded-extensions/
[ff-bidi]: https://firefox-source-docs.mozilla.org/remote/webdriver-bidi/Extensions.html
