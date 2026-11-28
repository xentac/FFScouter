// Properties for the FFScouter request engine: the batching of estimate
// requests, the cache lookup before the API, the API batches, and the pacing
// of the API calls from the rate limits.
//
// The model-based property runs random sequences of get, complete, timer,
// and API-response commands against a real FFScouter and a simple model. The
// test owns every timer (it replaces `schedule` and `clear`), the clock (the
// `now` option), and every API answer (the `query` option), so a command
// can, for example, answer an API batch while a second batch is in flight.
import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import { type Clock, make_clock } from "../tests/clock";
import { prop_with_known_bugs } from "../tests/known-bugs";
import type { FFApiQueryResponse, FFApiRateLimits } from "./api";
import type { FFCache } from "./ffcache";
import type { FFConfig } from "./ffconfig";
import { FFScouter } from "./ffscouter";
import logger, { LogLevel } from "./logger";
import type { CachedFFData, FFData, PlayerId, Timestamp } from "./types";
import { estimate_with_ff } from "./types.arbitraries";

const SECOND = 1000;
const HOUR = 60 * 60 * SECOND;
const START: Timestamp = Date.UTC(2026, 0, 1);

// The engine's limits. They are private fields of FFScouter.
const API_MAX_BATCH_SIZE = 200;
const API_ATTEMPTS = 5;

// The engine logs every error answer. The commands make many of them.
logger.setLevel(LogLevel.NONE);

// A config with an API key. Without a key, get answers no_data at once.
const config = { key: "a" } as unknown as FFConfig;

// ---------------------------------------------------------------------------
// The environment: cache, timers, and API.

type Row = { data: FFData; expiry: Timestamp };

// An in-memory stand-in for FFCache with the same contract: a row lives for
// 1 hour after its update, and get gives null for an expired or missing row.
// While `broken` is true, every call rejects, as IndexedDB can in a private
// window.
class StubCache {
  rows = new Map<PlayerId, Row>();
  broken = false;
  constructor(readonly clock: Clock) {}
  get = async (ids: PlayerId[]) => {
    if (this.broken) throw new Error("cache unavailable");
    const now = this.clock.now();
    const result = new Map<PlayerId, CachedFFData | null>();
    for (const id of ids) {
      const row = this.rows.get(id);
      result.set(
        id,
        row === undefined || row.expiry <= now
          ? null
          : { ...row.data, expiry: row.expiry },
      );
    }
    return result;
  };
  update = async (values: FFData[]) => {
    if (this.broken) throw new Error("cache unavailable");
    for (const data of values) {
      this.rows.set(data.player_id, {
        data,
        expiry: this.clock.now() + HOUR,
      });
    }
  };
  clean_expired = async () => {};
  live = (id: PlayerId): Row | undefined => {
    const row = this.rows.get(id);
    return row !== undefined && row.expiry > this.clock.now() ? row : undefined;
  };
}

type Timer = { id: number; fn: () => void | Promise<void>; due: Timestamp };

// One call of the injected query. A Respond command settles it.
type Call = {
  ids: PlayerId[];
  at: Timestamp;
  resolve: (r: FFApiQueryResponse) => void;
  reject: (e: unknown) => void;
  // The process_api run that made the call. It ends after the answer.
  run?: Promise<void>;
  answered: boolean;
};

type Observed = {
  promise: Promise<FFData>;
  state: "pending" | "resolved" | "rejected";
  value?: FFData;
  error?: unknown;
};

function observe(promise: Promise<FFData>): Observed {
  const o: Observed = { promise, state: "pending" };
  // The rejection handler also keeps a rejected get from failing the run as
  // an unhandled rejection.
  promise.then(
    (value) => {
      o.state = "resolved";
      o.value = value;
    },
    (error) => {
      o.state = "rejected";
      o.error = error;
    },
  );
  return o;
}

type Real = {
  scouter: FFScouter;
  cache: StubCache;
  timers: Timer[];
  calls: Call[];
  // The id of the latest timer. Ids grow, so a larger id is a later timer.
  last_timer: number;
};

function make_real(clock: Clock): Real {
  const cache = new StubCache(clock);
  const calls: Call[] = [];
  const query = (_key: string, ids: PlayerId[]) =>
    new Promise<FFApiQueryResponse>((resolve, reject) => {
      calls.push({
        ids: [...ids],
        at: clock.now(),
        resolve,
        reject,
        answered: false,
      });
    });
  const scouter = new FFScouter(config, cache as unknown as FFCache, {
    now: clock.now,
    query,
  });
  const real: Real = { scouter, cache, timers: [], calls, last_timer: 0 };
  // setTimeout runs a negative or NaN delay at once.
  scouter.schedule = (fn, delay) => {
    const id = ++real.last_timer;
    const wait = Number.isFinite(delay) && delay > 0 ? delay : 0;
    real.timers.push({ id, fn, due: clock.now() + wait });
    return id as unknown as ReturnType<typeof setTimeout>;
  };
  scouter.clear = (timer) => {
    real.timers = real.timers.filter((t) => t.id !== (timer as unknown));
  };
  return real;
}

// Every promise in the engine and the stub cache settles in microtasks, so a
// few rounds of them run every follow-on step.
async function flush(): Promise<void> {
  for (let i = 0; i < 50; i++) await Promise.resolve();
}

// ---------------------------------------------------------------------------
// The model.

// Where a request is: waiting for the cache lookup, waiting for an API
// batch, or in an API batch that has no answer yet.
type Stage = "cache" | "api" | "flight";

type Request = {
  id: PlayerId;
  obs: Observed;
  stage: Stage;
  // Blank API answers so far.
  attempts: number;
  // What the request must settle with, once the model knows.
  expect?:
    | { state: "resolved"; value: FFData }
    | { state: "rejected"; error?: unknown };
};

type Model = {
  clock: Clock;
  // The open requests in the order they entered their stage.
  open: Request[];
  // Every request, for the final check.
  all: Request[];
  // The rate limits of the latest answer that carried limits, and the id of
  // the latest timer at that time.
  limits?: FFApiRateLimits;
  limits_mark: number;
  // Whether the pacing rule also covers a timer that was set before the
  // limits arrived (known bug, see the strict property).
  strict: boolean;
  // The next ID for a GetMany command. It never repeats.
  next_fresh: PlayerId;
};

const open_request = (m: Model, id: PlayerId) =>
  m.open.find((r) => r.id === id);

function settle(m: Model, req: Request, expect: Request["expect"]): void {
  req.expect = expect;
  m.open = m.open.filter((r) => r !== req);
}

// Rule: every settled request settled as the model expects, and every open
// request is still pending.
function check_settled(m: Model): void {
  for (const req of m.all) {
    if (req.expect === undefined) {
      expect(req.obs.state, `request for ${req.id}`).toBe("pending");
    } else if (req.expect.state === "resolved") {
      expect(req.obs.state, `request for ${req.id}`).toBe("resolved");
      expect(req.obs.value).toEqual(req.expect.value);
    } else {
      expect(req.obs.state, `request for ${req.id}`).toBe("rejected");
      if (req.expect.error !== undefined) {
        expect(req.obs.error).toBe(req.expect.error);
      }
    }
  }
}

// Rule: the engine does not call the API while the latest limits say that
// no request is left before the reset time. Source: calculate_next_api_run,
// "If we have no more requests, wait till the limit resets".
// Precondition, unless the model is strict: no API timer that was set
// before the limits arrived has run in the wait (see owned_by_103).
function check_pacing(m: Model, call: Call): void {
  const limits = m.limits;
  if (limits === undefined) return;
  const blocked = is_blocked(limits, call.at);
  expect(
    blocked,
    `API call at ${call.at - START} with remaining=${limits.remaining} until ${limits.reset_time.getTime() - START}`,
  ).toBe(false);
}

const is_blocked = (limits: FFApiRateLimits, at: Timestamp) =>
  limits.remaining <= 0 && limits.reset_time.getTime() > at;

// Known bug #103: an answer that starts a wait does not push back an API
// timer that was set before it. When such a timer runs in the wait, the
// wait is lost: the timer sends a batch early, or it uses up the engine's
// one API timer slot, so the next cache miss sets a short timer. Unless the
// model is strict, #103 owns the rest of that wait, and the model forgets
// the limits.
function owned_by_103(m: Model, timer: Timer): void {
  if (m.strict || m.limits === undefined) return;
  if (timer.id <= m.limits_mark && is_blocked(m.limits, m.clock.now())) {
    m.limits = undefined;
  }
}

// Moves the request the API answered to its outcome. Source: the comments
// in process_api and requeue_api: a blank answer requeues its ids, up to
// api_attempts times; an error rejects them; a missing id resolves no_data.
function apply_answer(m: Model, call: Call, answer: Answer): void {
  const reqs = m.open.filter(
    (r) => r.stage === "flight" && call.ids.includes(r.id),
  );
  for (const req of reqs) {
    if (answer.kind === "error") {
      settle(m, req, { state: "rejected", error: answer.error });
    } else if (answer.kind === "blank") {
      req.attempts++;
      if (req.attempts > API_ATTEMPTS) {
        settle(m, req, { state: "rejected" });
      } else {
        // Back to the end of the API queue.
        m.open = m.open.filter((r) => r !== req);
        req.stage = "api";
        m.open.push(req);
      }
    } else {
      const value = answer.result.get(req.id) ?? {
        player_id: req.id,
        no_data: true,
      };
      settle(m, req, { state: "resolved", value });
    }
  }
}

// ---------------------------------------------------------------------------
// API answers.

// The limits of an answer. The reset time is up to 10 s in the past (the
// browser clock can run ahead of the server's) to 70 s ahead, about one
// minute window. Remaining is often 0, to reach the wait for the reset.
const limits_arb = fc.record({
  remaining: fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 100 })),
  rate_limit: fc.integer({ min: 1, max: 100 }),
  reset_offset: fc.integer({ min: -10 * SECOND, max: 70 * SECOND }),
});
type LimitsSpec = {
  remaining: number;
  rate_limit: number;
  reset_offset: number;
};

const limits_of = (spec: LimitsSpec, now: Timestamp): FFApiRateLimits => ({
  remaining: spec.remaining,
  rate_limit: spec.rate_limit,
  this_minute: spec.rate_limit - spec.remaining,
  reset_time: new Date(now + spec.reset_offset),
});

// What the API gives one id of a batch: nothing (the engine still handles a
// missing id), no data, or an estimate.
type Entry = "omit" | "no_data" | number;

// The answer to one batch: an estimate list, a blank answer (Torn PDA gives
// one when requests come too close together), or an error. The ids are not
// known when the command is generated, so entry i applies to the batch ids
// i, i + n, i + 2n, and so on.
const recipe_arb = fc.oneof(
  fc.record({
    kind: fc.constant("ok" as const),
    entries: fc.array(
      fc.oneof(
        fc.constant<Entry>("omit"),
        fc.constant<Entry>("no_data"),
        fc.double({ min: 1, max: 10, noNaN: true }),
      ),
      { minLength: 1, maxLength: 4 },
    ),
    limits: fc.option(limits_arb, { nil: undefined }),
  }),
  fc.record({ kind: fc.constant("blank" as const) }),
  fc.record({
    kind: fc.constant("error" as const),
    limits: fc.option(limits_arb, { nil: undefined }),
  }),
);
type Recipe = typeof recipe_arb extends fc.Arbitrary<infer R> ? R : never;

type Answer =
  | { kind: "ok"; result: Map<PlayerId, FFData>; limits?: FFApiRateLimits }
  | { kind: "blank" }
  | { kind: "error"; error: Error & { ff_api_limits?: FFApiRateLimits } };

function answer_of(recipe: Recipe, ids: PlayerId[], now: Timestamp): Answer {
  if (recipe.kind === "blank") return { kind: "blank" };
  const limits =
    recipe.limits === undefined ? undefined : limits_of(recipe.limits, now);
  if (recipe.kind === "error") {
    const error: Error & { ff_api_limits?: FFApiRateLimits } = new Error(
      "API request failed",
    );
    error.ff_api_limits = limits;
    return { kind: "error", error };
  }
  const result = new Map<PlayerId, FFData>();
  ids.forEach((id, i) => {
    const entry = recipe.entries[i % recipe.entries.length];
    if (entry === "no_data") result.set(id, { player_id: id, no_data: true });
    else if (typeof entry === "number")
      result.set(id, estimate_with_ff(entry, id));
  });
  return { kind: "ok", result, limits };
}

// ---------------------------------------------------------------------------
// Commands.

// Requests the estimate of one player from a small range, so requests often
// meet an open request, a cache row, or a batch in flight for the same id.
class GetCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly id: PlayerId) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    get_one(m, r, this.id);
    await flush();
    check_settled(m);
  }
  toString = () => `get(${this.id})`;
}

// Requests many new players at once, as a long faction list does, so that
// the API queue can hold more than one batch.
class GetManyCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly count: number) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    for (let i = 0; i < this.count; i++) get_one(m, r, m.next_fresh++);
    await flush();
    check_settled(m);
  }
  toString = () => `get_many(${this.count})`;
}

function get_one(m: Model, r: Real, id: PlayerId): void {
  const promise = r.scouter.get(id);
  const open = open_request(m, id);
  if (open) {
    // Rule: a request for an id that is already open gives the same
    // promise. Source: the comment in get, "If a request is already in the
    // queue, return the Promise".
    expect(promise).toBe(open.obs.promise);
    return;
  }
  const req: Request = {
    id,
    obs: observe(promise),
    stage: "cache",
    attempts: 0,
  };
  m.open.push(req);
  m.all.push(req);
}

// Writes a row to the cache, as another tab or an earlier page does.
class SeedCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly id: PlayerId,
    readonly ff: number,
  ) {}
  check = () => true;
  async run(_m: Model, r: Real): Promise<void> {
    r.cache.rows.set(this.id, {
      data: estimate_with_ff(this.ff, this.id),
      expiry: r.cache.clock.now() + HOUR,
    });
  }
  toString = () => `seed(${this.id})`;
}

class BreakCacheCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly broken: boolean) {}
  check = () => true;
  async run(_m: Model, r: Real): Promise<void> {
    r.cache.broken = this.broken;
  }
  toString = () => `cache_broken(${this.broken})`;
}

class AdvanceCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly ms: number) {}
  check = () => true;
  async run(m: Model): Promise<void> {
    m.clock.advance(this.ms);
  }
  toString = () => `advance(${this.ms})`;
}

// The cache lookup of every request that waits for it. Rule: a request that
// the cache holds resolves with the cached estimate and never goes to the
// API; any other request waits for the API. Source: process_cache, "found in
// cache. Resolving value" and "not found in cache. Scheduling api call", and
// "Cache failure is usually non-fatal; fall through to API".
function expect_cache_lookup(m: Model, r: Real): void {
  // The loop reads the array that m.open holds now. settle and the move
  // below put a new array in m.open, so they do not change this one.
  for (const req of m.open) {
    if (req.stage !== "cache") continue;
    const row = r.cache.broken ? undefined : r.cache.live(req.id);
    if (row) {
      const value: CachedFFData = { ...row.data, expiry: row.expiry };
      settle(m, req, { state: "resolved", value });
    } else {
      m.open = m.open.filter((q) => q !== req);
      req.stage = "api";
      m.open.push(req);
    }
  }
}

// Rule: complete starts the cache lookup at once. Source: the comment on
// complete, "the list of requests is complete for now so start processing".
class CompleteCmd implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    expect_cache_lookup(m, r);
    r.scouter.complete();
    await flush();
    check_settled(m);
  }
  toString = () => "complete()";
}

// Runs the timer that is due first, after the clock reaches its due time.
class FireTimerCmd implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    await fire_next_timer(m, r);
    check_settled(m);
  }
  toString = () => "fire_timer()";
}

async function fire_next_timer(m: Model, r: Real): Promise<boolean> {
  const timer = [...r.timers].sort((a, b) => a.due - b.due || a.id - b.id)[0];
  if (timer === undefined) return false;
  r.timers = r.timers.filter((t) => t !== timer);
  if (timer.due > m.clock.now()) m.clock.set(timer.due);

  if (timer.fn === r.scouter.process_cache) {
    expect_cache_lookup(m, r);
    await timer.fn();
    await flush();
    return true;
  }

  expect(timer.fn).toBe(r.scouter.process_api);
  owned_by_103(m, timer);
  const waiting = m.open.filter((q) => q.stage === "api");
  const before = r.calls.length;
  const run = timer.fn();
  const call = r.calls[before];
  if (call === undefined) {
    // Rule: an API timer sends a batch when requests wait for one.
    expect(waiting.map((q) => q.id)).toEqual([]);
    await run;
    await flush();
    return true;
  }
  call.run = Promise.resolve(run);
  check_pacing(m, call);
  // Rule: a batch holds at most api_max_batch_size ids, and as many of the
  // waiting ids as fit. Source: api_max_batch_size, and get, "batching both
  // types of requests".
  expect(call.ids.length).toBe(Math.min(API_MAX_BATCH_SIZE, waiting.length));
  // Rule: a batch holds only ids that wait for the API, each once. So a
  // cached id and an id already in flight are never sent. Source: as for
  // expect_cache_lookup.
  expect(new Set(call.ids).size).toBe(call.ids.length);
  const waiting_ids = new Set(waiting.map((q) => q.id));
  for (const id of call.ids) expect(waiting_ids.has(id), `id ${id}`).toBe(true);
  for (const req of waiting) {
    if (call.ids.includes(req.id)) req.stage = "flight";
  }
  await flush();
  return true;
}

// Gives blank answers in a row, as Torn PDA does while requests come too
// close together: answer the oldest batch blank, then run timers until the
// requeued ids go out again. One blank answer at a time almost never gives
// the same id the api_attempts + 1 blank answers that reject it.
class BlankRunCmd implements fc.AsyncCommand<Model, Real> {
  constructor(readonly count: number) {}
  check = (m: Readonly<Model>) => m.open.some((q) => q.stage === "flight");
  async run(m: Model, r: Real): Promise<void> {
    for (let i = 0; i < this.count; i++) {
      const call = r.calls.find((c) => !c.answered);
      if (call === undefined) break;
      await respond(m, r, call, { kind: "blank" });
      check_settled(m);
      const sent = r.calls.length;
      while (r.calls.length === sent && (await fire_next_timer(m, r))) {
        check_settled(m);
      }
    }
  }
  toString = () => `blank_run(${this.count})`;
}

// Answers one API batch that has no answer yet.
class RespondCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly pick: number,
    readonly recipe: Recipe,
  ) {}
  check = (m: Readonly<Model>) => m.open.some((q) => q.stage === "flight");
  async run(m: Model, r: Real): Promise<void> {
    const waiting = r.calls.filter((c) => !c.answered);
    const call = waiting[this.pick % waiting.length];
    if (call === undefined) return;
    await respond(m, r, call, answer_of(this.recipe, call.ids, m.clock.now()));
    check_settled(m);
  }
  toString = () => `respond(pick=${this.pick}, ${JSON.stringify(this.recipe)})`;
}

function limits_of_answer(answer: Answer): FFApiRateLimits | undefined {
  if (answer.kind === "error") return answer.error.ff_api_limits;
  if (answer.kind === "ok") return answer.limits;
  return undefined;
}

async function respond(
  m: Model,
  r: Real,
  call: Call,
  answer: Answer,
): Promise<void> {
  call.answered = true;
  apply_answer(m, call, answer);
  const limits = limits_of_answer(answer);
  if (limits) {
    m.limits = limits;
    m.limits_mark = r.last_timer;
  }
  if (answer.kind === "error") {
    call.reject(answer.error);
  } else if (answer.kind === "blank") {
    call.resolve({ result: new Map(), blank: true });
  } else {
    call.resolve({
      result: answer.result,
      blank: false,
      limits: answer.limits,
    });
  }
  await call.run;
  await flush();
}

// After the commands: answer every batch with estimates and run every timer
// until nothing is left. The loop is bounded, so a timer that reschedules
// itself forever fails the run instead of hanging it.
async function drain(m: Model, r: Real): Promise<void> {
  for (let step = 0; step < 1000; step++) {
    const call = r.calls.find((c) => !c.answered);
    if (call) {
      await respond(m, r, call, answer_of(OK_RECIPE, call.ids, m.clock.now()));
      continue;
    }
    if (!(await fire_next_timer(m, r))) return;
  }
  throw new Error("the engine never went idle");
}

const OK_RECIPE: Recipe = { kind: "ok", entries: [2], limits: undefined };

const player_id_arb = fc.integer({ min: 1, max: 6 });

// Each command once, with more of the commands that move the engine on. A
// fire or a response is useless before a get, so they come often. A page
// asks for many estimates in one visit, and most rules need a get, a cache
// lookup, a batch, and an answer in a row, so the size is "max": about 20
// commands on average. The default size gives about 5.
const commands = fc.commands(
  [
    player_id_arb.map((id) => new GetCmd(id)),
    player_id_arb.map((id) => new GetCmd(id)),
    fc.integer({ min: 150, max: 260 }).map((n) => new GetManyCmd(n)),
    fc
      .record({
        id: player_id_arb,
        ff: fc.double({ min: 1, max: 10, noNaN: true }),
      })
      .map(({ id, ff }) => new SeedCmd(id, ff)),
    fc.boolean().map((b) => new BreakCacheCmd(b)),
    fc.integer({ min: 1, max: 2 * HOUR }).map((ms) => new AdvanceCmd(ms)),
    fc.constant(new CompleteCmd()),
    fc.constant(new FireTimerCmd()),
    fc.constant(new FireTimerCmd()),
    fc.constant(new FireTimerCmd()),
    fc
      .record({ pick: fc.nat({ max: 3 }), recipe: recipe_arb })
      .map(({ pick, recipe }) => new RespondCmd(pick, recipe)),
    fc
      .record({ pick: fc.nat({ max: 3 }), recipe: recipe_arb })
      .map(({ pick, recipe }) => new RespondCmd(pick, recipe)),
    fc
      .integer({ min: 1, max: API_ATTEMPTS + 2 })
      .map((n) => new BlankRunCmd(n)),
  ],
  { maxCommands: 40, size: "max" },
);

async function run_model(
  cmds: Iterable<fc.AsyncCommand<Model, Real>>,
  strict: boolean,
): Promise<void> {
  const clock = make_clock(START);
  const real = make_real(clock);
  const model: Model = {
    clock,
    open: [],
    all: [],
    limits_mark: 0,
    strict,
    next_fresh: 1000,
  };
  await fc.asyncModelRun(() => ({ model, real }), cmds);
  real.cache.broken = false;
  await drain(model, real);
  check_settled(model);
  expect(model.open.map((q) => q.id)).toEqual([]);
}

// Rules: see get_one, expect_cache_lookup, CompleteCmd, fire_next_timer,
// apply_answer, check_settled, and check_pacing. At the end, every request
// settles once the API answers and the timers run. Source: get, "Queue
// request to get estimate from cache or api". Precondition: the pacing rule
// skips an API call from a timer that was set before the limits arrived.
test.prop([commands])(
  "every estimate request settles as the cache, the API, and the rate limits say",
  (cmds) => run_model(cmds, false),
);

// The shrunk counterexample of #103. A second batch is waiting when the
// first batch's answer says that no request is left for 101 ms. The second
// batch's timer was set before the answer, so it still fires after 100 ms.
const SECOND_BATCH_IGNORES_LIMITS = [
  new GetCmd(1),
  new FireTimerCmd(),
  new FireTimerCmd(),
  new GetManyCmd(150),
  new FireTimerCmd(),
  new RespondCmd(0, {
    kind: "error",
    limits: { remaining: 0, rate_limit: 1, reset_offset: 101 },
  }),
];

// Rule: as the property above, with no precondition on the pacing rule: no
// API call while the latest limits say that no request is left before the
// reset time, whenever its timer was set. Source: calculate_next_api_run,
// "If we have no more requests, wait till the limit resets".
// Known bug: #103. The fix is not decided (push the waiting timer back,
// or send no second batch while one is in flight), so applies() cannot be
// written. Remove `.fails` when it is fixed. Keep the example.
test.fails.prop([commands], { examples: [[SECOND_BATCH_IGNORES_LIMITS]] })(
  "strict: no API call before the reset time once no request is left",
  (cmds) => run_model(cmds, true),
);

// ---------------------------------------------------------------------------
// The delay before the next API batch.

// Rate limits as parse_limit_headers gives them: mostly whole numbers and a
// reset time within about a minute of now, in the past when the browser
// clock runs ahead. A bad header can give NaN, Infinity, or an invalid date
// (#91), so those come too, at a low rate.
const delay_case_arb = fc.record({
  now: fc.integer({ min: START, max: START + 365 * 24 * HOUR }),
  remaining: fc.oneof(
    { weight: 10, arbitrary: fc.integer({ min: -2, max: 200 }) },
    {
      weight: 1,
      arbitrary: fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY),
    },
  ),
  rate_limit: fc.oneof(
    { weight: 10, arbitrary: fc.integer({ min: 0, max: 200 }) },
    {
      weight: 1,
      arbitrary: fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY),
    },
  ),
  reset_offset: fc.oneof(
    {
      weight: 10,
      arbitrary: fc.integer({ min: -2 * 60 * SECOND, max: 2 * 60 * SECOND }),
    },
    { weight: 1, arbitrary: fc.constant(Number.NaN) },
  ),
});
type DelayCase =
  typeof delay_case_arb extends fc.Arbitrary<infer C> ? C : never;

const limits_of_case = (c: DelayCase): FFApiRateLimits => ({
  remaining: c.remaining,
  rate_limit: c.rate_limit,
  this_minute: 0,
  reset_time: new Date(c.now + c.reset_offset),
});

const delay_of = (c: DelayCase): number => {
  const scouter = new FFScouter(config, undefined, { now: () => c.now });
  return scouter.calculate_next_api_run(limits_of_case(c));
};

// Rule: the delay before the next batch is a finite number of ms, not
// negative, and with no request left it lasts until the reset time.
// Source: calculate_next_api_run, "If we have no more requests, wait till
// the limit resets" and "If we've passed the reset time" (which gives the
// short initial delay), and setTimeout, which runs a NaN or negative delay
// at once (#55).
prop_with_known_bugs(
  [delay_case_arb],
  [
    {
      // Owns the inputs with a NaN remaining count or an invalid reset time,
      // which a bad rate-limit header gives.
      issue: "https://github.com/xentac/FFScouter/issues/91",
      example: [
        { now: START, remaining: Number.NaN, rate_limit: 1, reset_offset: 1 },
      ],
      applies: (c) => Number.isNaN(c.remaining) || Number.isNaN(c.reset_offset),
    },
    {
      // Owns the inputs with no request left and a reset time in the past.
      issue: "https://github.com/xentac/FFScouter/issues/102",
      example: [{ now: START, remaining: 0, rate_limit: 0, reset_offset: -1 }],
      applies: (c) => c.remaining <= 0 && c.reset_offset < 0,
    },
  ],
)(
  "the next API delay is finite, not negative, and waits for the reset",
  (c) => {
    const delay = delay_of(c);
    expect(Number.isFinite(delay)).toBe(true);
    expect(delay).toBeGreaterThanOrEqual(0);
    if (c.remaining <= 0 && c.reset_offset > 0) {
      expect(c.now + delay).toBeGreaterThanOrEqual(c.now + c.reset_offset);
    }
  },
);
