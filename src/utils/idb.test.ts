import type { DBSchema } from "idb";
import { afterEach, expect, test, vi } from "vitest";
import { IdbDatabase, type Migration } from "./idb";

// A test schema. Version 1 has the store `a`, and version 2 adds `b`.
interface TestDB extends DBSchema {
  a: { key: string; value: { key: string; n: number } };
  b: { key: string; value: { key: string; n: number } };
}

const MIGRATIONS = new Map<number, Migration<TestDB>>([
  [
    1,
    (db) => {
      db.createObjectStore("a", { keyPath: "key" });
    },
  ],
  [
    2,
    (db) => {
      db.createObjectStore("b", { keyPath: "key" });
    },
  ],
  [
    3,
    () => {
      // Version 3 changes nothing. It exists so a newer build can open.
    },
  ],
]);

let counter = 0;
const fresh_name = () => `idb-test-${counter++}`;

// A database layer as a build with schema `version` makes it. The idle close
// never runs, so a test closes the connection itself.
const make_db = (name: string, version: number) =>
  new IdbDatabase<TestDB>(name, {
    version,
    migrations: MIGRATIONS,
    schedule: () => () => {},
  });

const opened: IdbDatabase<TestDB>[] = [];
const track = (db: IdbDatabase<TestDB>) => {
  opened.push(db);
  return db;
};

afterEach(async () => {
  vi.restoreAllMocks();
  for (const db of opened.splice(0)) {
    await db.delete_db();
  }
});

// Fails if the promise does not settle within 2 seconds.
const within = <T>(p: Promise<T>, what: string) =>
  Promise.race([
    p,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${what} hung`)), 2000),
    ),
  ]);

test("an upgrade from version 1 keeps the data and runs the next step", async () => {
  const name = fresh_name();
  const v1 = make_db(name, 1);
  const conn1 = await v1.open();
  await conn1.put("a", { key: "x", n: 1 });
  v1.close();

  const v2 = track(make_db(name, 2));
  const conn2 = await v2.open();
  expect(conn2.version).toBe(2);
  expect([...conn2.objectStoreNames]).toEqual(["a", "b"]);
  expect(await conn2.get("a", "x")).toEqual({ key: "x", n: 1 });
});

test("a build that meets a newer database opens it at its own version", async () => {
  const name = fresh_name();
  const newer = make_db(name, 2);
  const conn = await newer.open();
  await conn.put("a", { key: "x", n: 1 });
  newer.close();

  const older = track(make_db(name, 1));
  const old_conn = await older.open();
  expect(old_conn.version).toBe(2);
  expect(await old_conn.get("a", "x")).toEqual({ key: "x", n: 1 });
});

test("a connection from the fallback open does not block a newer upgrade", async () => {
  const name = fresh_name();
  const v2 = make_db(name, 2);
  await v2.open();
  v2.close();

  // The old build stays open at version 2 through the fallback.
  const older = make_db(name, 1);
  await older.open();

  const v3 = track(make_db(name, 3));
  const conn = await within(v3.open(), "the version 3 open");
  expect(conn.version).toBe(3);
});

test("if the database goes away between the two opens, the versioned open runs again", async () => {
  const name = fresh_name();
  const v2 = make_db(name, 2);
  await v2.open();
  v2.close();

  // Another tab deletes the database after the versioned open fails and
  // before the open at the existing version starts.
  const open = indexedDB.open.bind(indexedDB);
  let deleted = false;
  vi.spyOn(indexedDB, "open").mockImplementation((db_name, version) => {
    if (version === undefined && !deleted) {
      deleted = true;
      indexedDB.deleteDatabase(db_name);
    }
    return open(db_name, version);
  });

  const v1 = track(make_db(name, 1));
  const conn = await v1.open();
  expect(deleted).toBe(true);
  // The database was made again through migration 1, not left empty.
  expect(conn.version).toBe(1);
  expect([...conn.objectStoreNames]).toEqual(["a"]);
});

test("a failed open does not leave an operation open, so delete_db ends", async () => {
  const name = fresh_name();
  const broken = new IdbDatabase<TestDB>(name, {
    version: 1,
    migrations: new Map([
      [
        1,
        (_db, transaction) => {
          // The throw aborts the upgrade, and idb then rejects `done`.
          transaction.done.catch(() => {});
          throw new Error("migration failed");
        },
      ],
    ]),
    schedule: () => () => {},
  });

  await expect(broken.start_op()).rejects.toThrow();
  await within(broken.delete_db(), "delete_db");
});
