# Settings move to their own IndexedDB database

Until December 2026, `FFConfig` kept every [Setting](../../CONTEXT.md) in `localStorage` under the `ffsv3-config` prefix. `localStorage` on torn.com is contended: Torn and other scripts write there too, and the project already moved most of its data out. The goal is to stop using `localStorage` completely.

Settings move to their own IndexedDB database, `ffscouter-config`. It is separate from the `ffscouter-cache` database, which holds [Cached Data](../../CONTEXT.md). The rule for new data is its lifetime. Data that "Clear Cache" can remove goes in `ffscouter-cache`. Data that the user chose or arranged goes in `ffscouter-config`.

## Considered Options

- **Settings as a store in `ffscouter-cache`**: rejected. "Clear Cache" calls `FFCache.delete_db()`, which deletes the whole database, and Settings must survive it.
- **Tampermonkey `GM.setValue` and PDA storage, with IndexedDB as a fallback**: rejected. GM storage is outside the page origin, so Torn's page code cannot clear it or read the API key from it. But GM storage belongs to one script, and main, beta and dev are three scripts. With GM storage, editions stop sharing Settings. Some platforms (Via, Safari Userscripts) offer no GM storage, so an IndexedDB fallback is necessary in any case. Users on those platforms still share Settings between editions, so editions then behave differently on each platform.
- **Keep `localStorage`**: rejected, for the contention above.

## Decision

- One database, `ffscouter-config`, on the torn.com origin. All editions read and write the same Settings.
- Store `settings` holds one record for each Setting (`{key, value}`). Store `layout` holds one record for each floating widget (`{id, anchor}`). A record is the unit of a cross-tab conflict, so two tabs that change different Settings or move different widgets do not overwrite each other.
- At startup, `main()` awaits one load of both stores into an in-memory snapshot. Reads come from the snapshot. A write changes the snapshot, commits in one transaction, and then broadcasts the change to the other tabs. A tab that becomes visible again reloads the snapshot. If a commit fails, the write reverts each key that still holds the value that it set.
- The API is async first and typed by a schema on the `CONFIG` enum: `get`, `get_many`, `get_all`, `update(partial)` (a shallow patch, where `null` is a value), and `reset(keys?)`. The synchronous property getters and setters stay as deprecated wrappers on the snapshot until the call sites move.
- A one-time migration copies `localStorage` Settings into IndexedDB behind a marker record. The old keys stay for a few releases, so that a downgrade still finds them. After that, nothing writes them.
- Store `migrations` holds the marker records, one `{id}` record for each one-time copy, for example `localstorage-settings`. The copy, its marker, and the check for the marker run in one transaction, so two tabs never both copy. Version 1 of `ffscouter-config` creates `settings` and `migrations`.
- The copy keeps each value as stored, without the type check. The type check runs on each read, and a value that fails it reads as the default. So a value that only a newer build knows survives the copy. The copy never overwrites a record that IndexedDB already holds.
- Both databases use one shared `IdbDatabase` layer for open, upgrades, idle-close, `onversionchange`, and cross-tab broadcast. ADR 0017 gives the rules for changing their schemas.

## Consequences

- Page code on torn.com can still read the API key from IndexedDB. If that becomes a real problem, a key-only change can move the key to GM storage where it exists.
- A Setting change in one tab reaches the other tabs, and `ff-config-updated` fires in each of them. Before this change, the event fired only in the tab that saved.
- Startup waits for one IndexedDB open before the document-start features run. The project accepted that delay.
