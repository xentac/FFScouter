// Model-based properties for FFCache. Each run applies a random sequence of
// commands to the real cache and to a simple model, and checks after each
// read that the two agree. The model holds the time, the rows of the
// estimates, flights, and bounty board stores, and the idle closes that the
// cache scheduled. A last property checks the 30-day analytics rule directly.
import { fc, test } from "@fast-check/vitest";
import { openDB } from "idb";
import { expect } from "vitest";
import {
  AdvanceCmd,
  advance_to_deadline_arb,
  type Clock,
  make_clock,
} from "../tests/clock";
import { FFCache, type Schedule, STORES } from "./ffcache";
import type {
  AnalyticsEntry,
  FFData,
  Flight,
  PlayerFlightsResponse,
  PlayerId,
  Timestamp,
} from "./types";
import { estimate_with_ff, ff_data_arb } from "./types.arbitraries";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Row<T> = { data: T; expiry: Timestamp };

// The model: the time, the rows that each store holds, and the idle closes
// that the cache scheduled and did not cancel.
type Model = {
  clock: Clock;
  rows: Map<PlayerId, Row<FFData>>;
  flights: Map<PlayerId, Row<PlayerFlightsResponse>>;
  board: Map<string, Row<BoardValue>>;
  closes: Set<() => void>;
  // While on, a scheduled idle close runs as soon as the current task ends,
  // in place of 1 second later.
  close_at_once: { on: boolean };
};
// `ops` counts the operations between start_op and end_op, and
// `closed_during_ops` counts the closes that ran while one was open.
type Real = {
  cache: FFCache;
  db_name: string;
  watch: { ops: number; closed_during_ops: number };
};

// A row is live while its expiry is still ahead. Source: FFCache.get,
// get_flight, and get_bounty_board.
const is_live = (m: Readonly<Model>, row: { expiry: Timestamp }) =>
  row.expiry > m.clock.now();

// Each store's value as a getter returns it: the written value plus expiry.
const want_row = <T>(m: Readonly<Model>, row: Row<T> | undefined) =>
  row === undefined || !is_live(m, row)
    ? null
    : { ...row.data, expiry: row.expiry };

const want_board = (m: Readonly<Model>, key: string) => {
  const row = m.board.get(key);
  return row === undefined || !is_live(m, row)
    ? null
    : { key, value: row.data, expiry: row.expiry };
};

// --- Estimates store ---

class UpdateCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly values: FFData[]) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    await r.cache.update(this.values);
    // Every row of one update gets the same 1-hour expiry.
    for (const data of this.values) {
      m.rows.set(data.player_id, { data, expiry: m.clock.now() + HOUR });
    }
  }
  toString = () => `update(${this.values.map((v) => v.player_id).join(",")})`;
}

class GetCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly ids: PlayerId[]) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    const got = await r.cache.get(this.ids);
    for (const id of this.ids) {
      // Rule: an expired entry is never returned.
      expect(got.get(id)).toEqual(want_row(m, m.rows.get(id)));
    }
  }
  toString = () => `get(${this.ids.join(",")})`;
}

// --- Flights store ---

class UpdateFlightCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly value: PlayerFlightsResponse,
    readonly ttl: number | undefined,
  ) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    await r.cache.update_flight(this.value, this.ttl);
    // The default flight lifetime is 1 minute. Source: update_flight.
    m.flights.set(this.value.player_id, {
      data: this.value,
      expiry: m.clock.now() + (this.ttl ?? MINUTE),
    });
  }
  toString = () =>
    `update_flight(${this.value.player_id}, ttl=${this.ttl ?? "default"})`;
}

class GetFlightCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly id: PlayerId) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    const got = await r.cache.get_flight(this.id);
    expect(got).toEqual(want_row(m, m.flights.get(this.id)));
  }
  toString = () => `get_flight(${this.id})`;
}

class DeleteFlightCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly id: PlayerId) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    await r.cache.delete_flight(this.id);
    m.flights.delete(this.id);
  }
  toString = () => `delete_flight(${this.id})`;
}

// --- Bounty board store ---

type BoardValue = { n: number; s: string };

class PutBoardCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly key: string,
    readonly value: BoardValue,
    readonly offset: number,
  ) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    // The caller gives the expiry as a time, not as a lifetime.
    const expiry = m.clock.now() + this.offset;
    await r.cache.put_bounty_board(this.key, this.value, expiry);
    m.board.set(this.key, { data: this.value, expiry });
  }
  toString = () => `put_bounty_board(${this.key}, now${this.offset})`;
}

class GetBoardCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly key: string) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    const got = await r.cache.get_bounty_board<BoardValue>(this.key);
    expect(got).toEqual(want_board(m, this.key));
  }
  toString = () => `get_bounty_board(${this.key})`;
}

class DeleteBoardCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly key: string) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    await r.cache.delete_bounty_board(this.key);
    m.board.delete(this.key);
  }
  toString = () => `delete_bounty_board(${this.key})`;
}

// --- clean_expired ---

// Every row of the bounty board store, read through a second connection,
// because FFCache has no dump for that store.
async function raw_board(db_name: string) {
  const db = await openDB(db_name);
  try {
    return (await db.getAll(STORES.BOUNTY_BOARD)) as {
      key: string;
      value: BoardValue;
      expiry: Timestamp;
    }[];
  } finally {
    db.close();
  }
}

// Checks one store after a clean and returns the keys that the clean
// removed. Every live row is still there as written. Every stored row is one
// that the model holds. After a forced clean, no expired row is left.
function check_cleaned<K, T>(
  m: Readonly<Model>,
  model_rows: Map<K, Row<T>>,
  stored: { key: K; row: unknown }[],
  as_stored: (key: K, row: Row<T>) => unknown,
  force: boolean,
): K[] {
  const stored_keys = new Set(stored.map((s) => s.key));
  for (const [key, row] of model_rows) {
    if (is_live(m, row)) expect(stored_keys.has(key)).toBe(true);
  }
  for (const { key, row } of stored) {
    const model_row = model_rows.get(key);
    expect(model_row).toBeDefined();
    if (model_row === undefined) continue;
    expect(row).toEqual(as_stored(key, model_row));
    if (force) expect(is_live(m, model_row)).toBe(true);
  }
  return [...model_rows.keys()].filter((key) => !stored_keys.has(key));
}

class CleanCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly force: boolean) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    await r.cache.clean_expired(this.force);
    const as_cached = <T>(_: unknown, row: Row<T>) => ({
      ...row.data,
      expiry: row.expiry,
    });
    const gone_rows = check_cleaned(
      m,
      m.rows,
      (await r.cache.dump()).map((row) => ({ key: row.player_id, row })),
      as_cached,
      this.force,
    );
    const gone_flights = check_cleaned(
      m,
      m.flights,
      (await r.cache.dump_flights()).map((row) => ({
        key: row.player_id,
        row,
      })),
      as_cached,
      this.force,
    );
    const gone_board = check_cleaned(
      m,
      m.board,
      (await raw_board(r.db_name)).map((row) => ({ key: row.key, row })),
      (key, row) => ({ key, value: row.data, expiry: row.expiry }),
      this.force,
    );
    // A clean without force can skip its work, so the model follows the
    // real stores. check_cleaned has checked that only expired rows went.
    for (const id of gone_rows) m.rows.delete(id);
    for (const id of gone_flights) m.flights.delete(id);
    for (const key of gone_board) m.board.delete(key);
  }
  toString = () => `clean_expired(force=${this.force})`;
}

// --- Idle close ---

// Runs the idle closes that the cache scheduled and did not cancel. A close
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

// One read, started without waiting for it. `check` compares its result
// with the model.
type Read = {
  name: string;
  start: (r: Real) => Promise<unknown>;
  check: (m: Readonly<Model>, got: unknown) => void;
};

const read_get = (ids: PlayerId[]): Read => ({
  name: `get(${ids.join(",")})`,
  start: (r) => r.cache.get(ids),
  check: (m, got) => {
    for (const id of ids) {
      expect((got as Map<PlayerId, unknown>).get(id)).toEqual(
        want_row(m, m.rows.get(id)),
      );
    }
  },
});
const read_flight = (id: PlayerId): Read => ({
  name: `get_flight(${id})`,
  start: (r) => r.cache.get_flight(id),
  check: (m, got) => expect(got).toEqual(want_row(m, m.flights.get(id))),
});
const read_board = (key: string): Read => ({
  name: `get_bounty_board(${key})`,
  start: (r) => r.cache.get_bounty_board(key),
  check: (m, got) => expect(got).toEqual(want_board(m, key)),
});

// Starts several reads at once. Each idle close that the cache schedules
// meanwhile runs at once, so a close scheduled too early lands while another
// read is still open. Rule: no close runs while an operation is open, and
// every read returns the model's row.
class OverlapCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly reads: Read[]) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    m.close_at_once.on = true;
    try {
      const started = this.reads.map((read) => read.start(r));
      // A close that an earlier command scheduled also runs now, so one
      // that the reads did not cancel lands while they are open.
      queueMicrotask(() => run_closes(m.closes));
      const results = await Promise.all(started);
      this.reads.forEach((read, i) => {
        read.check(m, results[i]);
      });
    } finally {
      m.close_at_once.on = false;
    }
    expect(r.watch.closed_during_ops).toBe(0);
  }
  toString = () => `overlap(${this.reads.map((r) => r.name).join(", ")})`;
}

// --- Arbitraries ---

// Player IDs from a small range, so reads often hit rows that writes made.
const player_id_arb = fc.integer({ min: 1, max: 5 });

// The two keys that BountyBoardCache writes.
const board_key_arb = fc.constantFrom("board", "failure");

// A board value. BountyBoardCache stores an API response or a failure
// record. The shape is opaque to FFCache, so a small record is enough.
const board_value_arb = fc.record({
  n: fc.integer(),
  s: fc.string({ maxLength: 4 }),
});

// A board expiry relative to now. BountyBoardCache writes about 10 minutes
// ahead. The range also holds an expiry in the past and one exactly now.
const board_offset_arb = fc.oneof(
  fc.constant(0),
  fc.integer({ min: -MINUTE, max: 15 * MINUTE }),
);

// A flight as the API gives it. Times are Torn seconds.
const flight_arb: fc.Arbitrary<Flight> = fc.record({
  takeoff_time: fc.integer({ min: 1_600_000_000, max: 1_900_000_000 }),
  status_description: fc.string({ maxLength: 8 }),
  earliest_arrival_time: fc.integer({ min: 1_600_000_000, max: 1_900_000_000 }),
  latest_arrival_time: fc.integer({ min: 1_600_000_000, max: 1_900_000_000 }),
  travel_method: fc.constantFrom(
    "PI",
    "Airline",
    "WLT",
    "BCT",
    "Unknown",
    null,
  ),
  book_likely_being_used: fc.boolean(),
});

// A flights response: a current flight or none, recent flights, and the
// optional recheck fields that FFScouter.get_flights writes.
const flights_response_arb: fc.Arbitrary<PlayerFlightsResponse> = fc.record(
  {
    player_id: player_id_arb,
    current: fc.option(flight_arb, { nil: null }),
    recent_flights: fc.array(flight_arb, { maxLength: 2 }),
    rechecking: fc.boolean(),
    next_retry_at: fc.integer({ min: 0, max: 2 ** 41 }),
    recheck_until: fc.integer({ min: 0, max: 2 ** 41 }),
  },
  { requiredKeys: ["player_id", "current", "recent_flights"] },
);

// A flight lifetime. FFScouter passes a computed lifetime that can be 0
// (Math.max(0, ...)), or leaves the 1-minute default.
const flight_ttl_arb = fc.oneof(
  fc.constant(undefined),
  fc.constant(0),
  fc.integer({ min: 1, max: 2 * HOUR }),
);

// Time moves forward only. A random step rarely lands on an expiry, so a
// second command moves the clock to 1 ms before, on, or after the expiry of
// a row that the model holds.
const advance_arb = fc.integer({ min: 1, max: 2 * HOUR });
const row_expiries = (m: Readonly<Model>) =>
  [...m.rows.values(), ...m.flights.values(), ...m.board.values()].map(
    (row) => row.expiry,
  );
const clock_cmds = [
  advance_arb.map((ms) => new AdvanceCmd<Model, Real>(ms)),
  advance_to_deadline_arb<Model, Real>(row_expiries),
];

// One update writes the rows of one API batch, so each player at most once.
const update_arb = fc
  .uniqueArray(ff_data_arb({ player_id: player_id_arb }), {
    minLength: 1,
    maxLength: 3,
    selector: (d) => d.player_id,
  })
  .map((values) => new UpdateCmd(values));
const get_ids_arb = fc.uniqueArray(player_id_arb, {
  minLength: 1,
  maxLength: 3,
});
const get_arb = get_ids_arb.map((ids) => new GetCmd(ids));
const update_flight_arb = fc
  .tuple(flights_response_arb, flight_ttl_arb)
  .map(([value, ttl]) => new UpdateFlightCmd(value, ttl));
const get_flight_arb = player_id_arb.map((id) => new GetFlightCmd(id));
const delete_flight_arb = player_id_arb.map((id) => new DeleteFlightCmd(id));
const put_board_arb = fc
  .tuple(board_key_arb, board_value_arb, board_offset_arb)
  .map(([key, value, offset]) => new PutBoardCmd(key, value, offset));
const get_board_arb = board_key_arb.map((key) => new GetBoardCmd(key));
const delete_board_arb = board_key_arb.map((key) => new DeleteBoardCmd(key));
const clean_arb = fc.boolean().map((force) => new CleanCmd(force));
const fire_idle_close_arb = fc.constant(new FireIdleCloseCmd());
const read_arb: fc.Arbitrary<Read> = fc.oneof(
  get_ids_arb.map(read_get),
  player_id_arb.map(read_flight),
  board_key_arb.map(read_board),
);
const overlap_arb = fc
  .array(read_arb, { minLength: 2, maxLength: 4 })
  .map((reads) => new OverlapCmd(reads));

let db_counter = 0;

// Pinned command sequences. Each one reads 1 ms before, on, or after an
// expiry, where a wrong comparison shows. Random sequences reach those edges
// in only some runs of 25.
type Cmds = fc.AsyncCommand<Model, Real>[];
const FLIGHT: PlayerFlightsResponse = {
  player_id: 1,
  current: null,
  recent_flights: [],
};
const BOARD: BoardValue = { n: 0, s: "" };
const advance = (ms: number) => new AdvanceCmd<Model, Real>(ms);

const ESTIMATE_EDGE: Cmds = [
  new UpdateCmd([estimate_with_ff(1, 1)]),
  advance(HOUR - 1),
  new GetCmd([1]),
  advance(1),
  new GetCmd([1]),
];
const FLIGHT_AND_BOARD_EDGES: Cmds = [
  new UpdateFlightCmd(FLIGHT, undefined),
  advance(MINUTE - 1),
  new GetFlightCmd(1),
  advance(1),
  new GetFlightCmd(1),
  new UpdateFlightCmd(FLIGHT, 0),
  new GetFlightCmd(1),
  new UpdateFlightCmd(FLIGHT, 5 * MINUTE),
  advance(5 * MINUTE - 1),
  new GetFlightCmd(1),
  new PutBoardCmd("board", BOARD, 10 * MINUTE),
  advance(10 * MINUTE - 1),
  new GetBoardCmd("board"),
  advance(1),
  new GetBoardCmd("board"),
];
const CLEAN_EDGES: Cmds = [
  new UpdateCmd([estimate_with_ff(1, 1)]),
  new UpdateFlightCmd(FLIGHT, HOUR),
  new PutBoardCmd("board", BOARD, HOUR),
  advance(HOUR - 1),
  new CleanCmd(true),
  advance(1),
  new CleanCmd(true),
];
const READS_AFTER_CLOSE: Cmds = [
  new UpdateCmd([estimate_with_ff(1, 1)]),
  new UpdateFlightCmd(FLIGHT, HOUR),
  new PutBoardCmd("board", BOARD, HOUR),
  new FireIdleCloseCmd(),
  new GetCmd([1]),
  new FireIdleCloseCmd(),
  new GetFlightCmd(1),
  new FireIdleCloseCmd(),
  new GetBoardCmd("board"),
];
const OVERLAPPING_READS: Cmds = [
  new UpdateCmd([estimate_with_ff(1, 1)]),
  new OverlapCmd([read_get([1]), read_flight(1), read_board("board")]),
  new FireIdleCloseCmd(),
  new OverlapCmd([read_board("board"), read_get([1, 2])]),
];

// Runs the commands against a fresh cache. The cache reads the model's clock
// and schedules its idle close into the model.
async function run_model(cmds: Iterable<fc.AsyncCommand<Model, Real>>) {
  const clock = make_clock(Date.UTC(2026, 0, 1));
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
  const db_name = `ffcache-model-${db_counter++}`;
  const cache = new FFCache(db_name, { now: clock.now, schedule });
  // Watch the operation edges and the closes. Each method is an instance
  // field, and the cache calls it through `this`, so the wrappers see every
  // call.
  const watch = { ops: 0, closed_during_ops: 0 };
  const { start_op, end_op, close } = cache;
  cache.start_op = () => {
    watch.ops++;
    return start_op();
  };
  cache.end_op = () => {
    end_op();
    watch.ops--;
  };
  cache.close = () => {
    if (watch.ops > 0) watch.closed_during_ops++;
    close();
  };
  try {
    await fc.asyncModelRun(
      () => ({
        model: {
          clock,
          rows: new Map(),
          flights: new Map(),
          board: new Map(),
          closes,
          close_at_once,
        },
        real: { cache, db_name, watch },
      }),
      cmds,
    );
  } finally {
    await cache.delete_db();
  }
}

// Rule: an expired entry is never returned, and an entry that has not
// expired is returned as it was written. Source: FFCache.get and the 1-hour
// cache_interval of FFCache.update. No idle close fires, so the database
// stays open until delete_db.
test.prop(
  [fc.commands([update_arb, get_arb, ...clock_cmds], { maxCommands: 20 })],
  { examples: [[ESTIMATE_EDGE]] },
)(
  "FFCache never returns an expired entry, and returns a live one as written",
  run_model,
);

// Rule: the flights and bounty board stores follow the same expiry rules as
// the estimates store. A flight lives for its ttl (1 minute by default), and
// a board row until the expiry that its caller gave. A delete removes the
// row. Source: get_flight, update_flight, get_bounty_board, and
// put_bounty_board, and the grilling on #54.
test.prop(
  [
    fc.commands(
      [
        update_flight_arb,
        get_flight_arb,
        delete_flight_arb,
        put_board_arb,
        get_board_arb,
        delete_board_arb,
        ...clock_cmds,
      ],
      { maxCommands: 20 },
    ),
  ],
  { examples: [[FLIGHT_AND_BOARD_EDGES]] },
)(
  "the flights and bounty board stores never return an expired entry, and return a live one as written",
  run_model,
);

// Rule: clean_expired never deletes an entry that has not expired, in any
// store, and a forced clean leaves no expired entry. Source: the function
// name, the "Clean CACHE/FLIGHTS/BOUNTY_BOARD" blocks of clean_expired, and
// the grilling on #54. A clean without force may skip its work within an
// hour of the last one, so only a forced clean must remove expired rows.
test.prop(
  [
    fc.commands(
      [
        update_arb,
        update_flight_arb,
        delete_flight_arb,
        put_board_arb,
        clean_arb,
        get_arb,
        get_flight_arb,
        get_board_arb,
        ...clock_cmds,
      ],
      { maxCommands: 20 },
    ),
  ],
  { examples: [[CLEAN_EDGES]] },
)(
  "clean_expired never deletes a live entry, and a forced clean leaves no expired one",
  run_model,
);

// Rule: a read after an idle close returns the same value as before it.
// The next operation opens the database again. Source: the idle close in
// end_op, and the grilling on #54.
test.prop(
  [
    fc.commands(
      [
        update_arb,
        get_arb,
        update_flight_arb,
        get_flight_arb,
        put_board_arb,
        get_board_arb,
        fire_idle_close_arb,
        ...clock_cmds,
      ],
      { maxCommands: 20 },
    ),
  ],
  { examples: [[READS_AFTER_CLOSE]] },
)("a read after an idle close returns the same value", run_model);

// Rule: the database never closes while an operation is running. Every
// operation cancels the pending idle close when it starts, and the last one
// to end schedules a new one. Source: start_op, end_op, and the grilling on
// #54.
test.prop(
  [
    fc.commands(
      [
        update_arb,
        update_flight_arb,
        put_board_arb,
        overlap_arb,
        fire_idle_close_arb,
        ...clock_cmds,
      ],
      { maxCommands: 15 },
    ),
  ],
  { examples: [[OVERLAPPING_READS]] },
)("the database never closes while an operation is running", run_model);

// --- Analytics ---

// An analytics entry as dom.ts writes it. `hash` names the entry, so the
// check can tell the entries apart.
const analytics_fields = (
  hash: string,
): Omit<AnalyticsEntry, "id" | "timestamp"> => ({
  feature: "faction-filter",
  player_id: 1,
  status: "applied",
  url: "/factions.php",
  params: "",
  hash,
});

// The age of an entry at the time of the clean. The range spans 60 days,
// and half of the ages sit within 1 ms of the 30-day edge.
const analytics_age_arb = fc.oneof(
  fc.integer({ min: 0, max: 60 * DAY }),
  fc.constantFrom(30 * DAY - 1, 30 * DAY, 30 * DAY + 1),
);

let analytics_counter = 0;

// Rule: analytics entries younger than 30 days survive a clean, and a forced
// clean removes the entries older than 30 days. An entry exactly 30 days old
// may go either way. Source: the "Clean ANALYTICS" block of clean_expired,
// and the grilling on #54.
test.prop([fc.array(analytics_age_arb, { maxLength: 6 })], {
  examples: [[[30 * DAY - 1, 30 * DAY + 1]]],
})(
  "analytics entries younger than 30 days survive a clean, and older ones go",
  async (ages) => {
    const clean_at = Date.UTC(2026, 6, 1);
    const clock = make_clock(clean_at);
    const cache = new FFCache(`ffcache-analytics-${analytics_counter++}`, {
      now: clock.now,
      schedule: () => () => {},
    });
    try {
      // Time moves forward only, so the oldest entry is written first.
      const entries = ages
        .map((age, i) => ({ age, hash: `e${i}` }))
        .sort((a, b) => b.age - a.age);
      for (const { age, hash } of entries) {
        clock.set(clean_at - age);
        await cache.add_analytics(analytics_fields(hash));
      }
      clock.set(clean_at);
      await cache.clean_expired(true);
      const kept = new Set(
        (await cache.get_analytics()).map((entry) => entry.hash),
      );
      for (const { age, hash } of entries) {
        if (age < 30 * DAY) expect(kept.has(hash)).toBe(true);
        if (age > 30 * DAY) expect(kept.has(hash)).toBe(false);
      }
    } finally {
      await cache.delete_db();
    }
  },
);
