// Model-based properties for the connection lifecycle of IdbDatabase. Each
// run applies a random sequence of commands to a real database and to a
// simple model, and checks after each read that the two agree. The database
// has one test store that the test's own migration makes. The model holds
// the stored rows and the idle closes that the layer scheduled.
import { fc, test } from "@fast-check/vitest";
import type { DBSchema } from "idb";
import { expect } from "vitest";
import { IdbDatabase, type Migration, type Schedule } from "./idb";

interface TestDB extends DBSchema {
  items: { key: string; value: { key: string; n: number } };
}

const MIGRATIONS: ReadonlyMap<number, Migration<TestDB>> = new Map([
  [
    1,
    (db) => {
      db.createObjectStore("items", { keyPath: "key" });
    },
  ],
]);

// The model: the rows of the test store, and the idle closes that the layer
// scheduled and did not cancel.
type Model = {
  rows: Map<string, number>;
  closes: Set<() => void>;
  // While on, a scheduled idle close runs as soon as the current task ends,
  // in place of 1 second later.
  close_at_once: { on: boolean };
};
// `ops` counts the operations between start_op and end_op, and
// `closed_during_ops` counts the closes that ran while one was open.
type Real = {
  db: IdbDatabase<TestDB>;
  watch: { ops: number; closed_during_ops: number };
};

// One operation that writes a row, as a store module on the layer does it.
async function put(db: IdbDatabase<TestDB>, key: string, n: number) {
  const conn = await db.start_op();
  try {
    await conn.put("items", { key, n });
  } finally {
    db.end_op();
  }
}

// One operation that reads a row. A missing row reads as null.
async function get(db: IdbDatabase<TestDB>, key: string) {
  const conn = await db.start_op();
  try {
    return (await conn.get("items", key))?.n ?? null;
  } finally {
    db.end_op();
  }
}

class PutCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly key: string,
    readonly n: number,
  ) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    await put(r.db, this.key, this.n);
    m.rows.set(this.key, this.n);
  }
  toString = () => `put(${this.key}, ${this.n})`;
}

class GetCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly key: string) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    expect(await get(r.db, this.key)).toEqual(m.rows.get(this.key) ?? null);
  }
  toString = () => `get(${this.key})`;
}

// Runs the idle closes that the layer scheduled and did not cancel. A close
// schedules nothing, so the set does not grow while it runs.
function run_closes(closes: Set<() => void>) {
  for (const fn of closes) {
    closes.delete(fn);
    fn();
  }
}

// Runs the pending idle closes, as if their 1 second had passed.
class FireIdleCloseCmd implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(m: Model): Promise<void> {
    run_closes(m.closes);
  }
  toString = () => "fire_idle_close()";
}

// Starts several reads at once. Each idle close that the layer schedules
// meanwhile runs at once, so a close scheduled too early lands while another
// read is still open. Rule: no close runs while an operation is open, and
// every read returns the model's row.
class OverlapCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly keys: string[]) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    m.close_at_once.on = true;
    try {
      const started = this.keys.map((key) => get(r.db, key));
      // A close that an earlier command scheduled also runs now, so one
      // that the reads did not cancel lands while they are open.
      queueMicrotask(() => run_closes(m.closes));
      const results = await Promise.all(started);
      this.keys.forEach((key, i) => {
        expect(results[i]).toEqual(m.rows.get(key) ?? null);
      });
    } finally {
      m.close_at_once.on = false;
    }
    expect(r.watch.closed_during_ops).toBe(0);
  }
  toString = () => `overlap(${this.keys.join(", ")})`;
}

// --- Arbitraries ---

// Keys from a small set, so reads often hit rows that writes made.
const key_arb = fc.constantFrom("a", "b", "c");
const put_arb = fc
  .tuple(key_arb, fc.integer())
  .map(([key, n]) => new PutCmd(key, n));
const get_arb = key_arb.map((key) => new GetCmd(key));
const fire_idle_close_arb = fc.constant(new FireIdleCloseCmd());
const overlap_arb = fc
  .array(key_arb, { minLength: 2, maxLength: 4 })
  .map((keys) => new OverlapCmd(keys));

// Pinned command sequences. Random sequences reach these shapes in only some
// runs of 25.
type Cmds = fc.AsyncCommand<Model, Real>[];
const READS_AFTER_CLOSE: Cmds = [
  new PutCmd("a", 1),
  new PutCmd("b", 2),
  new FireIdleCloseCmd(),
  new GetCmd("a"),
  new FireIdleCloseCmd(),
  new GetCmd("b"),
];
const OVERLAPPING_READS: Cmds = [
  new PutCmd("a", 1),
  new OverlapCmd(["a", "b", "c"]),
  new FireIdleCloseCmd(),
  new OverlapCmd(["c", "a"]),
];

let db_counter = 0;

// Runs the commands against a fresh database. The layer schedules its idle
// close into the model.
async function run_model(cmds: Iterable<fc.AsyncCommand<Model, Real>>) {
  const closes = new Set<() => void>();
  const close_at_once = { on: false };
  const schedule: Schedule = (fn) => {
    closes.add(fn);
    if (close_at_once.on) {
      queueMicrotask(() => {
        if (closes.delete(fn)) fn();
      });
    }
    return () => closes.delete(fn);
  };
  const db = new IdbDatabase<TestDB>(`idb-model-${db_counter++}`, {
    version: 1,
    migrations: MIGRATIONS,
    schedule,
  });
  // Watch the operation edges and the closes. Each method is an instance
  // field, and the layer calls it through `this`, so the wrappers see every
  // call.
  const watch = { ops: 0, closed_during_ops: 0 };
  const { start_op, end_op, close } = db;
  db.start_op = () => {
    watch.ops++;
    return start_op();
  };
  db.end_op = () => {
    end_op();
    watch.ops--;
  };
  db.close = () => {
    if (watch.ops > 0) watch.closed_during_ops++;
    close();
  };
  try {
    await fc.asyncModelRun(
      () => ({
        model: { rows: new Map(), closes, close_at_once },
        real: { db, watch },
      }),
      cmds,
    );
  } finally {
    await db.delete_db();
  }
}

// Rule: a read after an idle close returns the same value as before it.
// The next operation opens the database again. Source: the idle close in
// end_op, and the grilling on #54.
test.prop(
  [
    fc.commands([put_arb, get_arb, fire_idle_close_arb], {
      maxCommands: 20,
    }),
  ],
  { examples: [[READS_AFTER_CLOSE]] },
)("a read after an idle close returns the same value", run_model);

// Rule: the database never closes while an operation is running. Every
// operation cancels the pending idle close when it starts, and the last one
// to end schedules a new one. Source: start_op, end_op, and the grilling on
// #54.
test.prop(
  [
    fc.commands([put_arb, overlap_arb, fire_idle_close_arb], {
      maxCommands: 15,
    }),
  ],
  { examples: [[OVERLAPPING_READS]] },
)("the database never closes while an operation is running", run_model);
