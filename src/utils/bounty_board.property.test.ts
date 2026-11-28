// @vitest-environment jsdom
// Properties for the Bounty Board Cache. The model-based properties apply a
// random sequence of board consults and clock steps to the real cache and to
// a model. The injected query records each request, and the model says when
// a request is allowed.
import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import {
  AdvanceCmd,
  advance_to_deadline_arb,
  type Clock,
  make_clock,
} from "../tests/clock";
import { prop_with_known_bugs } from "../tests/known-bugs";
import {
  CLAIM_CREATE_RESPONSE,
  SELLER_BOARD_RESPONSE,
} from "./__fixtures__/bounty_board";
import {
  type BountySellerBoardResponse,
  FFApiError,
  type query_bounty_seller_board,
  type submit_bounty_seller_claim,
} from "./api";
import {
  BOUNTY_BOARD_FRESHNESS_FLOOR_MS,
  BountyBoardCache,
} from "./bounty_board";
import { FFCache } from "./ffcache";
import { FFConfig } from "./ffconfig";
import type { Timestamp } from "./types";

const SEC = 1000;
const MINUTE = 60 * SEC;
const TEST_PREFIX = "ffscouter-bounty-property.";

// The retry rules from the comments in bounty_board.ts: transient faults
// back off from 30 s, doubling to a cap of 8 min. A coded 4xx waits the
// flat floor. A rate limit waits the floor or retry_after, whichever is
// longer. A failure record lingers 1 hour past its retry time, so the next
// transient failure can escalate from its count.
const TRANSIENT_BASE_MS = 30 * SEC;
const TRANSIENT_CAP_MS = 8 * MINUTE;
const FAILURE_LINGER_MS = 60 * MINUTE;

// What the server does with one request.
type Outcome =
  | { kind: "success" }
  | { kind: "blank" }
  | { kind: "transient"; status: number }
  | { kind: "network" }
  | { kind: "unparseable" }
  | { kind: "coded_5xx" }
  | { kind: "coded_4xx" }
  | { kind: "rate_limited"; retry_after_seconds: number | null };

type Failure = {
  transient: boolean;
  fail_count: number;
  next_retry_at: Timestamp;
};

// The next request: its outcome, and how many macrotasks it takes before it
// answers. A consult command sets both.
type NextRequest = { outcome: Outcome; ticks: number; board: unknown };

type Model = {
  clock: Clock;
  next: NextRequest;
  fetched_at: Timestamp | null;
  failure: Failure | null;
  requests: number;
};
type Real = {
  // A new cache instance, as a new page load makes it.
  new_page_cache: () => BountyBoardCache;
  requests: () => number;
  // Extra waits for the next operations of the in-memory store, in order.
  slow: number[];
};

// Waits for n macrotasks. The fake IndexedDB answers on macrotasks, so a
// wait of a few ticks lets a caller start in the middle of another caller's
// storage reads, request, or writes.
async function macrotasks(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

// The query that the real cache calls. It records each request and acts out
// the outcome that the test chose.
function make_query(
  next: NextRequest,
  log: { requests: number },
): typeof query_bounty_seller_board {
  return async () => {
    log.requests++;
    const outcome = next.outcome;
    const board = next.board as BountySellerBoardResponse;
    await macrotasks(next.ticks);
    switch (outcome.kind) {
      case "success":
        return { result: board, blank: false };
      case "blank":
        return { blank: true };
      case "transient":
        throw new FFApiError(`HTTP status code: ${outcome.status}`, {
          ff_http_status: outcome.status,
        });
      case "network":
        throw new TypeError("Failed to fetch");
      case "unparseable":
        // api.ts throws this with no status and no code.
        throw new FFApiError(
          "API request failed. Couldn't parse response. HTTP status code: 200",
        );
      case "coded_5xx":
        throw new FFApiError("Code: 88", {
          ff_api_error: { code: 88, error: "Try again shortly" },
          ff_http_status: 503,
        });
      case "coded_4xx":
        throw new FFApiError("Code: 86", {
          ff_api_error: { code: 86, error: "Consent required" },
          ff_http_status: 403,
        });
      default:
        // The rate limit: the one kind left.
        throw new FFApiError("Code: 21", {
          ff_api_error: {
            code: 21,
            error: "Rate limit exceeded",
            retry_after_seconds: outcome.retry_after_seconds,
          },
          ff_http_status: 429,
        });
    }
  };
}

// The retry delay and backoff count after a failed request, by the rules
// above.
function failure_after(m: Model, outcome: Outcome): Failure {
  const now = m.clock.now();
  if (outcome.kind === "rate_limited") {
    const delay = Math.max(
      BOUNTY_BOARD_FRESHNESS_FLOOR_MS,
      (outcome.retry_after_seconds ?? 0) * SEC,
    );
    return { transient: false, fail_count: 0, next_retry_at: now + delay };
  }
  if (outcome.kind === "coded_4xx") {
    return {
      transient: false,
      fail_count: 0,
      next_retry_at: now + BOUNTY_BOARD_FRESHNESS_FLOOR_MS,
    };
  }
  const prev = m.failure;
  const prev_count =
    prev?.transient && now < prev.next_retry_at + FAILURE_LINGER_MS
      ? prev.fail_count
      : 0;
  const fail_count = prev_count + 1;
  const delay = Math.min(
    TRANSIENT_BASE_MS * 2 ** (fail_count - 1),
    TRANSIENT_CAP_MS,
  );
  return { transient: true, fail_count, next_retry_at: now + delay };
}

// What the model expects of one board lookup at the current time.
function expected_lookup(m: Model): { fresh: boolean; want_request: boolean } {
  const now = m.clock.now();
  const fresh =
    m.fetched_at !== null &&
    now - m.fetched_at < BOUNTY_BOARD_FRESHNESS_FLOOR_MS;
  const waiting = m.failure !== null && now < m.failure.next_retry_at;
  // Rule: no request inside the freshness floor after a success, and no
  // request before next_retry_at after a failure. Otherwise a lookup makes
  // exactly one request.
  return { fresh, want_request: !fresh && !waiting };
}

// Moves the model on after a lookup that made the request it wanted.
function after_lookup(m: Model, want_request: boolean, outcome: Outcome) {
  if (!want_request) return;
  m.requests++;
  if (outcome.kind === "success") {
    m.fetched_at = m.clock.now();
    m.failure = null;
  } else {
    m.failure = failure_after(m, outcome);
  }
}

type LookupResult =
  | { board: unknown }
  | { error: string; code: number | undefined };

const lookup = (cache: BountyBoardCache): Promise<LookupResult> =>
  cache.get_board().then(
    (board) => ({ board }),
    // The cache rebuilds a remembered error from plain data, so its class
    // can differ. Callers branch on the message and the API error code.
    (error: unknown) => ({
      error: error instanceof Error ? error.message : String(error),
      code: error instanceof FFApiError ? error.ff_api_error?.code : undefined,
    }),
  );

function expect_result(
  result: LookupResult,
  fresh: boolean,
  want_request: boolean,
  outcome: Outcome,
) {
  const succeeded = fresh || (want_request && outcome.kind === "success");
  if (succeeded) {
    expect(result).toEqual({ board: SELLER_BOARD_RESPONSE });
  } else {
    expect(result).toHaveProperty("error");
  }
}

// One consult from a new page load. A new instance has no in-flight lookup,
// so each consult reads the stored board and failure.
class ConsultCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly outcome: Outcome) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    m.next.outcome = this.outcome;
    m.next.ticks = 0;
    const { fresh, want_request } = expected_lookup(m);
    const result = await lookup(r.new_page_cache());
    after_lookup(m, want_request, this.outcome);
    expect(r.requests()).toBe(m.requests);
    expect_result(result, fresh, want_request, this.outcome);
  }
  toString = () => `consult(${Object.values(this.outcome).join(":")})`;
}

// One caller in a burst: get_board or refresh, started after a wait of a few
// macrotasks.
type Caller = { kind: "get" | "refresh"; ticks: number };

// Several callers on one page at the same time, for example the modal mount
// and an attack-page refresh. The clock does not move during the burst.
class BurstCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly outcome: Outcome,
    readonly query_ticks: number,
    readonly callers: Caller[],
    readonly slow: number[],
  ) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    m.next.outcome = this.outcome;
    m.next.ticks = this.query_ticks;
    const { fresh, want_request } = expected_lookup(m);
    const page = r.new_page_cache();
    const slow = r.slow;
    slow.splice(0, slow.length, ...this.slow);
    const results = await Promise.all(
      this.callers.map(async (caller) => {
        await macrotasks(caller.ticks);
        if (caller.kind === "get") return lookup(page);
        await page.refresh();
        return null;
      }),
    );
    slow.length = 0;
    // Rule: the whole burst makes the one request that a single lookup
    // would make, or none.
    after_lookup(m, want_request, this.outcome);
    expect(r.requests()).toBe(m.requests);
    // Every caller that waits for the board sees the same answer.
    for (const result of results) {
      if (result === null) continue;
      expect_result(result, fresh, want_request, this.outcome);
      if ("error" in result) {
        expect(result).toEqual(results.find((x) => x !== null));
      }
    }
  }
  toString = () =>
    `burst(${Object.values(this.outcome).join(":")}, query_ticks=${this.query_ticks}, ${this.callers
      .map((c) => `${c.kind}@${c.ticks}`)
      .join(" ")}, slow=${this.slow.join(",")})`;
}

// The outcomes a real request can have, with success the most common. The
// transient kinds are the ones that the retry comment lists: 5xx, an
// unparseable body, a PDA blank response, and a network throw.
const transient_arb: fc.Arbitrary<Outcome> = fc.oneof(
  fc.constant<Outcome>({ kind: "blank" }),
  fc
    .constantFrom(500, 502, 503)
    .map((status): Outcome => ({ kind: "transient", status })),
  fc.constant<Outcome>({ kind: "network" }),
  fc.constant<Outcome>({ kind: "unparseable" }),
  fc.constant<Outcome>({ kind: "coded_5xx" }),
);
const outcome_arb: fc.Arbitrary<Outcome> = fc.oneof(
  { weight: 3, arbitrary: fc.constant<Outcome>({ kind: "success" }) },
  { weight: 2, arbitrary: transient_arb },
  fc.constant<Outcome>({ kind: "coded_4xx" }),
  fc.constantFrom(null, 0, 30, 120, 600).map(
    (retry_after_seconds): Outcome => ({
      kind: "rate_limited",
      retry_after_seconds,
    }),
  ),
);

// A burst of 2 to 5 callers. Most start at once, as one page's surfaces do
// on load. Some start a few macrotasks later, inside the first caller's
// storage reads or request.
const caller_arb: fc.Arbitrary<Caller> = fc.record({
  kind: fc.constantFrom<Caller["kind"]>("get", "get", "refresh"),
  ticks: fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 8 })),
});
const burst_arb = fc
  .record({
    outcome: outcome_arb,
    query_ticks: fc.integer({ min: 0, max: 4 }),
    callers: fc.array(caller_arb, { minLength: 2, maxLength: 5 }),
    // Storage reads and writes that take longer than usual, as a busy
    // IndexedDB does: one caller's read can then end after another
    // caller's whole lookup.
    slow: fc.array(fc.integer({ min: 0, max: 6 }), { maxLength: 12 }),
  })
  .map(
    ({ outcome, query_ticks, callers, slow }) =>
      new BurstCmd(outcome, query_ticks, callers, slow),
  );

// Time moves forward only. A random step rarely lands on a deadline, so a
// second command moves the clock to 1 ms before, on, or after one: the end
// of the freshness floor, the retry time, or the end of the failure linger.
const advance_arb = fc.oneof(
  fc.integer({ min: 1, max: 15 * MINUTE }),
  fc.integer({ min: 1, max: 2 * FAILURE_LINGER_MS }),
);
const deadlines = (m: Readonly<Model>): Timestamp[] => [
  ...(m.fetched_at === null
    ? []
    : [m.fetched_at + BOUNTY_BOARD_FRESHNESS_FLOOR_MS]),
  ...(m.failure === null
    ? []
    : [m.failure.next_retry_at, m.failure.next_retry_at + FAILURE_LINGER_MS]),
];
const clock_commands = [
  advance_arb.map((ms) => new AdvanceCmd<Model, Real>(ms)),
  advance_to_deadline_arb<Model, Real>(deadlines),
];

// A player's visits: consults from new page loads with the clock moving
// between them.
const commands = fc.commands(
  [outcome_arb.map((outcome) => new ConsultCmd(outcome)), ...clock_commands],
  { maxCommands: 25 },
);

// The same visits, where some page loads consult the board from several
// surfaces at once.
const burst_commands = fc.commands(
  [
    outcome_arb.map((outcome) => new ConsultCmd(outcome)),
    burst_arb,
    ...clock_commands,
  ],
  { maxCommands: 20 },
);

let db_counter = 0;

// A fresh store, key, clock, and query for one run. Each run builds its own,
// because a property's predicate runs many times inside one test.
// A store with the bounty board methods of FFCache, kept in memory. Each
// operation takes one macrotask, plus the next extra wait in `slow` if a
// test has queued one. So a race between callers depends only on the
// generated waits. The fake IndexedDB takes a varying number of macrotasks,
// so the same waits do not always give the same order on it.
function memory_store(now: () => Timestamp, slow: number[]) {
  const op = () => macrotasks(1 + (slow.shift() ?? 0));
  const rows = new Map<string, { value: unknown; expiry: Timestamp }>();
  const store = {
    get_bounty_board: async <T>(key: string) => {
      await op();
      const row = rows.get(key);
      if (row === undefined || row.expiry <= now()) return null;
      return {
        key,
        value: structuredClone(row.value) as T,
        expiry: row.expiry,
      };
    },
    put_bounty_board: async <T>(key: string, value: T, expiry: Timestamp) => {
      await op();
      rows.set(key, { value: structuredClone(value), expiry });
    },
    delete_bounty_board: async (key: string) => {
      await op();
      rows.delete(key);
    },
    delete_db: async () => {
      rows.clear();
    },
  };
  // BountyBoardCache calls only these methods of its FFCache.
  return store as unknown as FFCache;
}

function make_env(kind: "indexeddb" | "memory" = "indexeddb") {
  localStorage.clear();
  new FFConfig(TEST_PREFIX).key = "test-key";
  const clock = make_clock(Date.UTC(2026, 1, 2));
  const now = clock.now;
  const next: NextRequest = {
    outcome: { kind: "success" },
    ticks: 0,
    board: SELLER_BOARD_RESPONSE,
  };
  const log = { requests: 0 };
  const slow: number[] = [];
  const query = make_query(next, log);
  const submit: typeof submit_bounty_seller_claim = async () => {
    await macrotasks(next.ticks);
    return { result: CLAIM_CREATE_RESPONSE, blank: false };
  };
  // The idle close never runs, so the database stays open until delete_db.
  // The stored board and failure live in it, so one FFCache serves every
  // page load.
  const store =
    kind === "memory"
      ? memory_store(now, slow)
      : new FFCache(`bounty-board-model-${db_counter++}`, {
          now,
          schedule: () => () => {},
        });
  const new_page_cache = () =>
    new BountyBoardCache(new FFConfig(TEST_PREFIX), {
      cache: store,
      query,
      submit,
      now,
    });
  return { clock, next, log, slow, store, new_page_cache };
}

async function run_model(
  cmds: Iterable<fc.AsyncCommand<Model, Real>>,
  kind: "indexeddb" | "memory" = "indexeddb",
) {
  const { clock, next, log, slow, store, new_page_cache } = make_env(kind);
  try {
    await fc.asyncModelRun(
      () => ({
        model: { clock, next, fetched_at: null, failure: null, requests: 0 },
        real: { new_page_cache, requests: () => log.requests, slow },
      }),
      cmds,
    );
  } finally {
    await store.delete_db();
  }
}

// Rule: after a success, the cache makes no request inside the freshness
// floor. After a failure, it makes no request before next_retry_at. Source:
// BOUNTY_BOARD_FRESHNESS_FLOOR_MS and the retry comments in bounty_board.ts.
// The model also checks that a consult outside both windows makes exactly
// one request.
test.prop([commands])(
  "BountyBoardCache makes no request inside its freshness or retry window",
  (cmds) => run_model(cmds),
);

// Rule: callers that wait for the board at the same time share one request.
// Source: the comment on get_board ("the whole lookup is shared in-flight,
// not just the fetch"), and the Bounty Board Cache in CONTEXT.md (every
// surface reads through one cache and only a stale board triggers a fetch).
// A burst is several get_board and refresh callers on one page, started a
// few macrotasks apart, with the clock still. It makes the one request that
// a single consult would make, or none, and every get_board caller sees the
// same board or the same error message.
// Two callers at once, where the second caller's failure read is slow: it
// ends after the first caller's whole lookup. Sharing only the fetch, not the
// whole lookup, makes a second request here.
const SLOW_SECOND_READ = [
  new BurstCmd(
    { kind: "success" },
    0,
    [
      { kind: "get", ticks: 0 },
      { kind: "get", ticks: 0 },
    ],
    [0, 0, 3],
  ),
];

test.prop([burst_commands], { examples: [[SLOW_SECOND_READ]] })(
  "BountyBoardCache callers that wait at the same time share one request",
  (cmds) => run_model(cmds, "memory"),
);

// A run of consecutive transient failures, as a player sees during an
// outage. Each next consult comes on the retry time or later, but before the
// failure record expires, so the backoff count carries over.
const streak_arb = fc.array(
  fc.record({
    fault: transient_arb,
    // How long after the retry time the next consult comes.
    gap: fc.oneof(
      fc.constant(0),
      fc.constant(FAILURE_LINGER_MS - 1),
      fc.integer({ min: 0, max: FAILURE_LINGER_MS - 1 }),
    ),
  }),
  { minLength: 1, maxLength: 8 },
);
type Streak = { fault: Outcome; gap: number }[];

// A streak long enough to reach the cap, with each gap on the linger edge.
const LONG_STREAK_AT_LINGER_EDGE: Streak = Array.from({ length: 6 }, () => ({
  fault: { kind: "network" } as Outcome,
  gap: FAILURE_LINGER_MS - 1,
}));

// Rule: across consecutive transient failures, the retry delay never
// shrinks until it reaches its cap. It starts at 30 s, never passes 8 min,
// and reaches 8 min by the fifth failure. Source: the transient retry
// comment in bounty_board.ts ("30s, 1m, 2m, 4m, capped at 8m"), the
// FAILURE_RECORD_LINGER_MS comment (the record must survive gaps between
// consults), and the resolution of #54 ("the retry delay never shrinks until
// it reaches its cap"). Each delay is read from the stored failure record and
// checked against behavior: a consult 1 ms before the retry time makes no
// request, and the next consult on or after it makes one.
test.prop([streak_arb], {
  examples: [[LONG_STREAK_AT_LINGER_EDGE]],
})(
  "BountyBoardCache never shrinks the transient retry delay until its cap",
  async (streak) => {
    const { clock, next, log, store, new_page_cache } = make_env();
    try {
      let retry_at = clock.now();
      let prev_delay = 0;
      for (const [i, step] of streak.entries()) {
        clock.set(retry_at + (i === 0 ? 0 : step.gap));
        next.outcome = step.fault;
        const requests = log.requests;
        expect(await lookup(new_page_cache())).toHaveProperty("error");
        expect(log.requests).toBe(requests + 1);

        const failed_at = clock.now();
        const record = await store.get_bounty_board<{
          next_retry_at: Timestamp;
        }>("failure");
        expect(record).not.toBeNull();
        const delay = (record?.value.next_retry_at ?? failed_at) - failed_at;
        clock.set(failed_at + delay - 1);
        expect(await lookup(new_page_cache())).toHaveProperty("error");
        expect(log.requests).toBe(requests + 1);

        expect(delay).toBeGreaterThanOrEqual(prev_delay);
        expect(delay).toBeLessThanOrEqual(TRANSIENT_CAP_MS);
        if (i === 0) expect(delay).toBe(TRANSIENT_BASE_MS);
        if (i >= 4) expect(delay).toBe(TRANSIENT_CAP_MS);
        prev_delay = delay;
        retry_at = failed_at + delay;
      }
      // The last retry time also lets a request through.
      clock.set(retry_at);
      next.outcome = { kind: "success" };
      await lookup(new_page_cache());
      expect(log.requests).toBe(streak.length + 1);
    } finally {
      await store.delete_db();
    }
  },
);

// A board fetched later than the stale one: the same targets, a newer
// generated_at. The claim race property tells the two boards apart by it.
const NEWER_BOARD: BountySellerBoardResponse = {
  ...SELLER_BOARD_RESPONSE,
  board: { ...SELLER_BOARD_RESPONSE.board, generated_at: 1770009999 },
};

// A claim and a board lookup on one page at the same time, as when the
// player claims from the modal while a refresh runs. The stored board is
// stale, so the lookup fetches. Each side starts after a few macrotasks, and
// the board request and the claim POST each take a few macrotasks. The
// store is the in-memory one, so each input gives one order of events.
const claim_race_arb = fc.record({
  lookup_ticks: fc.integer({ min: 0, max: 6 }),
  claim_ticks: fc.integer({ min: 0, max: 6 }),
  request_ticks: fc.integer({ min: 0, max: 4 }),
});
type ClaimRace = {
  lookup_ticks: number;
  claim_ticks: number;
  request_ticks: number;
};

// Rule: a claim never changes the board's freshness, so a board fetched
// while a claim is in flight is stored with its own fetch time, and a
// consult inside the floor after it makes no request and serves that board.
// Source: the comment in submit_claim ("fetched_at and the expiry are
// deliberately kept ... the claim must not extend the board's freshness
// window"), the CachedBoard.fetched_at comment ("when the response was
// fetched"), and BOUNTY_BOARD_FRESHNESS_FLOOR_MS.
async function claim_race_keeps_board_fresh({
  lookup_ticks,
  claim_ticks,
  request_ticks,
}: ClaimRace) {
  const { clock, next, log, store, new_page_cache } = make_env("memory");
  try {
    // A stored board, now stale.
    await new_page_cache().get_board();
    clock.advance(BOUNTY_BOARD_FRESHNESS_FLOOR_MS);
    next.board = NEWER_BOARD;
    next.ticks = request_ticks;

    const page = new_page_cache();
    await Promise.all([
      macrotasks(lookup_ticks).then(() => page.get_board()),
      macrotasks(claim_ticks).then(() => page.submit_claim()),
    ]);
    expect(log.requests).toBe(2);

    const served = await new_page_cache().get_board();
    expect(log.requests).toBe(2);
    expect(served.board).toEqual(NEWER_BOARD.board);
  } finally {
    await store.delete_db();
  }
}

// Known bug #108 owns the inputs where the claim starts one macrotask after
// the lookup (the lookup counts as starting at 1 at the earliest). The
// claim's POST then answers just before the lookup writes the new board: the
// claim reads the stale board, the lookup writes the new one, and the claim
// writes the stale board back. The in-memory store makes this order exact.
prop_with_known_bugs(
  [claim_race_arb],
  [
    {
      issue: "https://github.com/xentac/FFScouter/issues/108",
      example: [{ lookup_ticks: 0, claim_ticks: 2, request_ticks: 0 }],
      applies: ({ lookup_ticks, claim_ticks }) =>
        claim_ticks === Math.max(lookup_ticks, 1) + 1,
    },
  ],
)(
  "BountyBoardCache keeps a board fetched during a claim fresh",
  claim_race_keeps_board_fresh,
);
