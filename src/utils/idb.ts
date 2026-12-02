// The shared IndexedDB layer under ffscouter-cache and ffscouter-config. It
// opens a database and runs its version-migration map, counts the open
// operations, closes the connection when it is idle, closes it when another
// tab needs a newer version, and tells the other tabs when it deletes the
// database. The rules for a schema change are in ADR 0017.
import {
  type DBSchema,
  deleteDB,
  type IDBPDatabase,
  type IDBPTransaction,
  openDB,
  type StoreNames,
} from "idb";
import logger from "./logger";

const log = logger.child("storage");

// Runs fn after delay ms and returns a function that cancels it.
export type Schedule = (fn: () => void, delay: number) => () => void;

export const schedule_timeout: Schedule = (fn, delay) => {
  const timer = setTimeout(fn, delay);
  return () => clearTimeout(timer);
};

// One upgrade step. The step for version N runs when the database goes from
// version N - 1 to N.
export type Migration<S extends DBSchema> = (
  db: IDBPDatabase<S>,
  transaction: IDBPTransaction<S, StoreNames<S>[], "versionchange">,
) => void;

export type IdbDatabaseOptions<S extends DBSchema> = {
  // The schema version that this build knows.
  version: number;
  // The upgrade step for each version from 1 to `version`.
  migrations: ReadonlyMap<number, Migration<S>>;
  // Schedules the idle close in end_op. The 10 ms polling waits stay on
  // setTimeout.
  schedule?: Schedule;
};

// The connection closes this long after the last operation ends.
const IDLE_CLOSE_MS = 1000;

const is_named = (err: unknown, name: string) =>
  typeof err === "object" &&
  err !== null &&
  (err as { name?: unknown }).name === name;

export class IdbDatabase<S extends DBSchema> {
  readonly name: string;
  private version: number;
  private migrations: ReadonlyMap<number, Migration<S>>;
  private schedule: Schedule;
  private db: IDBPDatabase<S> | null = null;

  private active_operations = 0;
  private cancel_close: (() => void) | null = null;
  private open_promise: Promise<IDBPDatabase<S>> | null = null;
  private channel: BroadcastChannel | null = null;
  private state: "CLOSED" | "OPEN" | "DELETING_LOCAL" | "DELETING_REMOTE" =
    "CLOSED";
  private deletion_promise: Promise<void> | null = null;
  private resolve_deletion: (() => void) | null = null;

  constructor(name: string, options: IdbDatabaseOptions<S>) {
    this.name = name;
    this.version = options.version;
    this.migrations = options.migrations;
    this.schedule = options.schedule ?? schedule_timeout;
    this.listen();
  }

  // Every build since the cross-tab deletion uses this channel name and the
  // "deleting" and "deleted" messages. Older builds in other tabs listen for
  // them, so neither may change (ADR 0017 rule 1).
  private listen = () => {
    if (typeof BroadcastChannel === "undefined" || this.channel) {
      return;
    }
    this.channel = new BroadcastChannel(`ffcache-channel-${this.name}`);
    this.channel.onmessage = (event) => {
      this.handle_broadcast(event.data);
    };
    if (typeof (this.channel as any).unref === "function") {
      (this.channel as any).unref();
    }
  };

  // Closes this connection when another tab opens the database at a newer
  // version or deletes it, so that tab does not wait.
  private blocking = (
    currentVersion: number,
    blockedVersion: number | null,
    event: IDBVersionChangeEvent,
  ) => {
    log.debug(
      `Can't open ${blockedVersion} because ${currentVersion} is open. Closing.`,
    );
    this.close();
    if (event?.target && typeof (event.target as any).close === "function") {
      (event.target as any).close();
    }
  };

  private open_versioned = () => {
    const migrations = this.migrations;
    const version = this.version;
    return openDB<S>(this.name, version, {
      upgrade(db, oldVersion, newVersion, transaction) {
        log.info("Need to upgrade from", oldVersion, "to", newVersion);
        for (let i = (oldVersion ?? 0) + 1; i <= version; i++) {
          log.debug(`Migration: ${i}`);
          const m = migrations.get(i);
          if (m) {
            m(db, transaction);
          } else {
            log.debug(`Migration not found: ${i}`);
          }
          log.debug(`Migration complete: ${i}`);
        }
      },
      blocking: this.blocking,
    });
  };

  // Opens the database at the version that exists, without an upgrade. If
  // the database does not exist, the upgrade aborts, so this open never
  // makes an empty database that a later versioned open would not migrate.
  private open_existing = () =>
    openDB<S>(this.name, undefined, {
      upgrade(_db, _oldVersion, _newVersion, transaction) {
        // The abort rejects `done`. The open rejects too, and open_db
        // handles that.
        transaction.done.catch(() => {});
        transaction.abort();
      },
      blocking: this.blocking,
    });

  // A newer build can open the database at a higher version. This build then
  // gets a VersionError, and it uses the database at that version with the
  // stores that it knows (ADR 0017 rule 6). If another tab deletes the
  // database between the two opens, the versioned open runs again.
  private open_db = async (): Promise<IDBPDatabase<S>> => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.open_versioned();
      } catch (err) {
        if (!is_named(err, "VersionError")) {
          throw err;
        }
        log.info(
          `${this.name} is newer than version ${this.version}. Opening it at its own version.`,
        );
      }
      try {
        return await this.open_existing();
      } catch (err) {
        if (!is_named(err, "AbortError") || attempt > 0) {
          throw err;
        }
        log.debug(`${this.name} went away before the second open. Retrying.`);
      }
    }
  };

  open = async (): Promise<IDBPDatabase<S>> => {
    if (this.db) {
      return this.db;
    }
    if (this.open_promise !== null) {
      return this.open_promise;
    }
    this.listen();
    this.open_promise = (async () => {
      try {
        const db = await this.open_db();
        this.db = db;
        this.state = "OPEN";
        return db;
      } catch (err) {
        log.error(`Could not open ${this.name}:`, err);
        throw err;
      } finally {
        this.open_promise = null;
      }
    })();

    return this.open_promise;
  };

  close = () => {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.state = "CLOSED";
  };

  start_op = async (): Promise<IDBPDatabase<S>> => {
    if (this.state === "DELETING_LOCAL" || this.state === "DELETING_REMOTE") {
      await this.wait_for_deletion_complete();
    }
    this.active_operations++;
    if (this.cancel_close) {
      this.cancel_close();
      this.cancel_close = null;
    }
    try {
      return await this.open();
    } catch (err) {
      // The operation never started, so it must not hold the count. A count
      // left above 0 makes delete_db wait forever.
      this.end_op();
      throw err;
    }
  };

  end_op = () => {
    this.active_operations = Math.max(0, this.active_operations - 1);
    if (this.active_operations === 0) {
      if (this.cancel_close) {
        this.cancel_close();
      }
      this.cancel_close = this.schedule(() => {
        this.close();
        this.cancel_close = null;
      }, IDLE_CLOSE_MS);
    }
  };

  delete_db = async () => {
    if (this.cancel_close) {
      this.cancel_close();
      this.cancel_close = null;
    }

    this.state = "DELETING_LOCAL";
    this.channel?.postMessage({ type: "deleting" });

    await this.wait_for_active_ops();
    this.close();

    try {
      await deleteDB(this.name, {
        blocked: () => {
          log.debug("deleteDB blocked callback called!");
        },
      });
      log.info(`Successfully deleted ${this.name} IndexedDB.`);
    } finally {
      this.channel?.postMessage({ type: "deleted" });
      this.state = "CLOSED";
      if (this.resolve_deletion) {
        this.resolve_deletion();
        this.resolve_deletion = null;
        this.deletion_promise = null;
      }
      if (this.channel) {
        this.channel.close();
        this.channel = null;
      }
    }
  };

  private handle_broadcast = (data: any) => {
    if (data && typeof data === "object") {
      if (data.type === "deleting") {
        this.state = "DELETING_REMOTE";
        if (!this.deletion_promise) {
          this.deletion_promise = new Promise<void>((resolve) => {
            this.resolve_deletion = resolve;
          });
        }
        this.close();
      } else if (data.type === "deleted") {
        this.state = "CLOSED";
        if (this.resolve_deletion) {
          this.resolve_deletion();
          this.resolve_deletion = null;
          this.deletion_promise = null;
        }
      }
    }
  };

  private wait_for_deletion_complete = async () => {
    while (
      this.state === "DELETING_LOCAL" ||
      this.state === "DELETING_REMOTE"
    ) {
      if (this.deletion_promise !== null) {
        await this.deletion_promise;
      } else {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }
  };

  private wait_for_active_ops = async () => {
    if (this.open_promise !== null) {
      try {
        await this.open_promise;
      } catch {
        // ignore
      }
    }
    while (this.active_operations > 0) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  };
}
