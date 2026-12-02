# Rules for changing an IndexedDB schema

FFScouter keeps two IndexedDB databases on the torn.com origin: `ffscouter-config` for Settings and Widget Layout, and `ffscouter-cache` for Cached Data (see ADR 0016 and `CONTEXT.md`). Every edition (main, beta, dev) opens the same databases. A user can run a beta build in one tab and a stable build in another. So a schema change made by one build must not break a different build that is open at the same time.

When a build opens the database at a higher version, IndexedDB runs an upgrade. Only an upgrade can change stores and indexes. A build that asks for a lower version than the one that exists gets a `VersionError`.

## Decision

When you change the schema of either database, obey these rules:

1. The change must work in every build that a user can still run. That window is the current and the previous release of each edition, stable and beta.
2. Prefer additive changes: a new store, a new index, or a new field that old code ignores.
3. Remove or rename a store or an index only after two stable releases ship without any reader for it.
4. Give each kind of record its own store. A store can hold one record. Do not make a generic key/value store for unrelated data.
5. Persistent data in `ffscouter-config` always migrates automatically in the upgrade. Cached data in `ffscouter-cache` can be dropped and fetched again.
6. If an open gets a `VersionError`, the shared `IdbDatabase` layer opens the database again at the existing version. It then uses the stores that it knows. Code must cope with a store that is missing. If the open fails completely, that tab runs on defaults and logs an error.
7. Each upgrade step is an entry in the version-migration map of the database. Each step has a test that opens the previous version with data in it.

## Considered Options

- **Freeze the settings schema at one store**: rejected. It makes every later change a special case, and rule 6 already covers an old build that meets a newer schema.
- **One database for each feature**: rejected. It multiplies the upgrade and cross-tab work, and the code of each feature can stay in its own module on top of the shared layer.

## Consequences

- An old build that opens a newer database can lose a feature that depends on a removed store. Rule 3 makes that rare.
- The fold of the `bounty_board` store into another store, or any other cleanup removal, waits for rule 3.
