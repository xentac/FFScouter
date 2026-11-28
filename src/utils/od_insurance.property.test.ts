// @vitest-environment jsdom
// Properties for the OD Insurance plan helpers, and a model-based property
// for the OD Insurance plans cache. Each model run applies a random sequence
// of consults and clock steps to the real cache and to a model, and checks
// that every served list is one the model allows.
import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import {
  AdvanceCmd,
  advance_to_deadline_arb,
  type Clock,
  make_clock,
} from "../tests/clock";
import { ECSTASY_PLAN, PLANS_RESPONSE } from "./__fixtures__/od_insurance";
import type {
  OdInsurancePlan,
  OdInsurancePlansResponse,
  query_od_insurance_plans,
} from "./api";
import {
  covered_item_ids,
  OD_PLANS_FRESH_MS,
  OD_PLANS_STALE_LIMIT_HOURS,
  OdInsurancePlansCache,
  type PlansState,
  payable_plans,
} from "./od_insurance";
import { Storage } from "./storage";
import type { Timestamp } from "./types";

const HOUR = 60 * 60 * 1000;
const STALE_LIMIT_MS = OD_PLANS_STALE_LIMIT_HOURS * HOUR;

// ---------------------------------------------------------------------------
// The plan helpers
// ---------------------------------------------------------------------------

// The fields of a plan that the helpers read. The API allows a null
// recipient (no manager set) and a null covered item ID (1.21.0 sent nulls
// until the service backfilled each plan). The item IDs come from a pool of
// 6, so two plans often cover the same item, and an unpayable plan often
// covers an item that no payable plan covers. Real plans today cover only
// Xanax (206) and Ecstasy (197), so a small pool matches real input.
const plan_arb: fc.Arbitrary<OdInsurancePlan> = fc
  .record({
    recipient: fc.option(fc.integer({ min: 1, max: 4_000_000 })),
    item_id: fc.option(fc.integer({ min: 1, max: 6 })),
  })
  .map(({ recipient, item_id }) => plan_of(recipient, item_id));

function plan_of(
  recipient: number | null,
  item_id: number | null,
): OdInsurancePlan {
  return {
    ...ECSTASY_PLAN,
    covered_item: {
      item_id,
      name: item_id === null ? null : `item-${item_id}`,
    },
    payment: {
      ...ECSTASY_PLAN.payment,
      recipient_player_id: recipient,
      recipient_name: recipient === null ? null : `manager-${recipient}`,
    },
  };
}

// A plans list as the API returns it. The service lists a few plans; up to
// 8 covers every mix of payable, unpayable, and unset items.
const response_arb: fc.Arbitrary<OdInsurancePlansResponse> = fc
  .array(plan_arb, { maxLength: 8 })
  .map(response_of);

function response_of(plans: OdInsurancePlan[]): OdInsurancePlansResponse {
  return { ...PLANS_RESPONSE, plans };
}

// Two payable plans that cover the same item: the ID must show once.
const SHARED_ITEM: OdInsurancePlansResponse = {
  ...PLANS_RESPONSE,
  plans: [plan_of(700001, 3), plan_of(700001, 3)],
};
// An unpayable plan covers an item that no payable plan covers: its row
// gets no button.
const UNPAYABLE_ONLY_ITEM: OdInsurancePlansResponse = {
  ...PLANS_RESPONSE,
  plans: [plan_of(700001, 1), plan_of(null, 2)],
};

// Rule: a plan is payable exactly when it names a recipient. No plan with a
// null recipient is payable, and no plan that names one is dropped. Source:
// the PayablePlan comment and the OD Insurance Plan term in CONTEXT.md ("A
// plan whose recipient is null cannot be paid for"). The helper picks a
// subset, so the plans keep the order that the service gave.
test.prop([response_arb], { examples: [[UNPAYABLE_ONLY_ITEM]] })(
  "payable_plans keeps exactly the plans that name a recipient",
  (response) => {
    const got = payable_plans(response);
    for (const plan of got) {
      expect(plan.payment.recipient_player_id).not.toBeNull();
    }
    expect(got).toEqual(
      response.plans.filter((p) => p.payment.recipient_player_id !== null),
    );
  },
);

// Rule: the covered item IDs are the items that the payable plans cover,
// each once. A plan whose covered item is not set adds nothing, and an
// unpayable plan adds nothing. Source: the covered_item_ids comment, and
// the OD Insurance term in CONTEXT.md ("each item that a payable OD
// Insurance Plan covers"). No order is stated, so the IDs are compared
// sorted.
test.prop([response_arb], {
  examples: [[SHARED_ITEM], [UNPAYABLE_ONLY_ITEM]],
})("covered_item_ids lists each item of a payable plan once", (response) => {
  const got = covered_item_ids(response);
  expect(new Set(got).size).toBe(got.length);
  const want = new Set<number>();
  for (const plan of response.plans) {
    const id = plan.covered_item.item_id;
    if (plan.payment.recipient_player_id !== null && id !== null) {
      want.add(id);
    }
  }
  const by_number = (a: number, b: number) => a - b;
  expect([...got].sort(by_number)).toEqual([...want].sort(by_number));
});

// ---------------------------------------------------------------------------
// The plans cache
// ---------------------------------------------------------------------------

// What the server does with one request.
type Outcome = "success" | "blank" | "error";

// The request that the next consult meets: its outcome, and how long the
// request takes on the clock.
type NextRequest = { outcome: Outcome; latency: number };

type Model = {
  clock: Clock;
  // The request that the next consult meets, set by each consult command.
  next: NextRequest;
  // The list that the last success stored, and when it arrived.
  stored: { response: OdInsurancePlansResponse; fetched_at: Timestamp } | null;
  // A count of successes, so each success returns a list that differs from
  // the ones before it. A served old list is then visible.
  version: number;
  // The number of requests that the cache should have made.
  requests: number;
};
type Real = {
  cache: OdInsurancePlansCache;
  // The number of requests that the cache made.
  calls: { requests: number };
};

// The list of the n-th success: the fixture with a marked manager name.
function plans_version(version: number): OdInsurancePlansResponse {
  return { ...PLANS_RESPONSE, manager_name: `manager-v${version}` };
}

// The query that the real cache calls. It counts the request, moves the
// clock by the latency, and then acts out the outcome that the model chose.
function make_query(
  clock: Clock,
  next: NextRequest,
  calls: { requests: number },
  versions: { version: number },
): typeof query_od_insurance_plans {
  return async () => {
    calls.requests++;
    // The response arrives later, after every concurrent caller has asked.
    await Promise.resolve();
    clock.advance(next.latency);
    if (next.outcome === "blank") return { blank: true };
    if (next.outcome === "error") throw new Error("offline");
    versions.version++;
    return { result: plans_version(versions.version), blank: false };
  };
}

// The state that one consult must give, by the cache's contract. It updates
// the model's request count and stored list. The model and the real cache
// share the clock, and only the real query moves it, so the model computes
// the time after the request from the latency.
function consult_model(m: Model): PlansState {
  const before = m.clock.now();
  // A list younger than 10 minutes is served without a request.
  if (m.stored !== null && before - m.stored.fetched_at < OD_PLANS_FRESH_MS) {
    return { status: "fresh", response: m.stored.response };
  }
  m.requests++;
  const after = before + m.next.latency;
  if (m.next.outcome === "success") {
    m.version++;
    // fetched_at is the clock when the response arrived.
    m.stored = { response: plans_version(m.version), fetched_at: after };
    return { status: "fresh", response: m.stored.response };
  }
  // A failed refresh serves a stored list of 24 hours or less.
  if (m.stored !== null && after - m.stored.fetched_at <= STALE_LIMIT_MS) {
    return { status: "stale", ...m.stored };
  }
  return { status: "failed" };
}

function check_state(got: PlansState, want: PlansState, now: Timestamp): void {
  // Rule: a list older than 24 hours is never served.
  if (got.status === "stale") {
    expect(now - got.fetched_at).toBeLessThanOrEqual(STALE_LIMIT_MS);
  }
  expect(got).toEqual(want);
}

class ConsultCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly outcome: Outcome,
    readonly latency: number,
  ) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    m.next.outcome = this.outcome;
    m.next.latency = this.latency;
    const want = consult_model(m);
    const got = await r.cache.get();
    check_state(got, want, m.clock.now());
    // Rule: a fresh list returns without a request, and any other consult
    // makes exactly one.
    expect(r.calls.requests).toBe(m.requests);
  }
  toString = () => `consult(${this.outcome}, latency=${this.latency})`;
}

// Callers that consult the cache at the same moment, before any of them
// has its answer, as the row buttons and the modal do on one page load.
class ConcurrentConsultCmd implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly outcome: Outcome,
    readonly latency: number,
    readonly callers: number,
  ) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    m.next.outcome = this.outcome;
    m.next.latency = this.latency;
    const want = consult_model(m);
    const pending: Promise<PlansState>[] = [];
    for (let i = 0; i < this.callers; i++) pending.push(r.cache.get());
    const got = await Promise.all(pending);
    for (const state of got) check_state(state, want, m.clock.now());
    // Rule: every caller that waits meanwhile shares one request.
    expect(r.calls.requests).toBe(m.requests);
  }
  toString = () =>
    `concurrent_consult(${this.outcome}, latency=${this.latency}, callers=${this.callers})`;
}

// The outcomes a real request can have: a list, a PDA blank response, or a
// network or HTTP error.
const outcome_arb = fc.constantFrom<Outcome>("success", "blank", "error");

// How long a request takes. Half of the requests take no time, so a consult
// right after a deadline command meets the deadline exactly. The others take
// up to a minute, a slow mobile request.
const latency_arb = fc.oneof(
  fc.constant(0),
  fc.integer({ min: 1, max: 60 * 1000 }),
);

// Time moves forward only. A random step rarely lands on a deadline, so a
// second command moves the clock to 1 ms before, on, or after one: the end
// of the 10-minute freshness or of the 24-hour stale limit of the stored
// list.
const advance_arb = fc.oneof(
  fc.integer({ min: 1, max: 30 * 60 * 1000 }),
  fc.integer({ min: 1, max: 2 * STALE_LIMIT_MS }),
);
const deadlines = (m: Readonly<Model>): Timestamp[] =>
  m.stored === null
    ? []
    : [
        m.stored.fetched_at + OD_PLANS_FRESH_MS,
        m.stored.fetched_at + STALE_LIMIT_MS,
      ];

// A page session: consults, some of them at the same moment, with the clock
// moving between them.
const commands = fc.commands(
  [
    fc
      .record({ outcome: outcome_arb, latency: latency_arb })
      .map(({ outcome, latency }) => new ConsultCmd(outcome, latency)),
    fc
      .record({
        outcome: outcome_arb,
        latency: latency_arb,
        callers: fc.integer({ min: 2, max: 4 }),
      })
      .map(
        ({ outcome, latency, callers }) =>
          new ConcurrentConsultCmd(outcome, latency, callers),
      ),
    advance_arb.map((ms) => new AdvanceCmd<Model, Real>(ms)),
    advance_to_deadline_arb<Model, Real>(deadlines),
  ],
  { maxCommands: 20 },
);

// Pinned sessions. 25 random runs seldom reach an exact deadline or a
// given failure kind after a given step, so these sequences pin the edges.
// A list exactly 10 minutes old is no longer fresh, and a blank response
// then falls back to it.
const AT_FRESH_EDGE = [
  new ConsultCmd("success", 0),
  new AdvanceCmd<Model, Real>(OD_PLANS_FRESH_MS),
  new ConsultCmd("blank", 0),
];
// A list exactly 24 hours old is still served when the refresh fails.
const AT_STALE_EDGE = [
  new ConsultCmd("success", 0),
  new AdvanceCmd<Model, Real>(STALE_LIMIT_MS),
  new ConsultCmd("error", 0),
];
// A slow request: fetched_at is when the response arrived, not when the
// request left.
const SLOW_SUCCESS = [
  new ConsultCmd("success", 60 * 1000),
  new AdvanceCmd<Model, Real>(OD_PLANS_FRESH_MS),
  new ConsultCmd("error", 0),
];

// Rule: a list older than 24 hours is never served. Source:
// OD_PLANS_STALE_LIMIT_HOURS. The model also checks the rest of the
// contract, from the OdInsurancePlansCache comments and the OD Insurance
// Plan term in CONTEXT.md: a list younger than 10 minutes is served without
// a request, every other consult makes one request that all waiting callers
// share, fetched_at is the clock when the response arrived, and a failed
// refresh falls back to a stored list of 24 hours or less.
test.prop([commands], {
  examples: [[AT_FRESH_EDGE], [AT_STALE_EDGE], [SLOW_SUCCESS]],
})(
  "OdInsurancePlansCache never serves a list older than 24 hours",
  async (cmds) => {
    // The predicate resets the storage itself: beforeEach runs once per
    // test, not once per generated input.
    localStorage.clear();
    const clock = make_clock(Date.UTC(2026, 10, 12));
    const next: NextRequest = { outcome: "success", latency: 0 };
    const calls = { requests: 0 };
    const versions = { version: 0 };
    const cache = new OdInsurancePlansCache({
      storage: new Storage("od-insurance-property."),
      query: make_query(clock, next, calls, versions),
      now: clock.now,
    });
    await fc.asyncModelRun(
      () => ({
        model: { clock, next, stored: null, version: 0, requests: 0 },
        real: { cache, calls },
      }),
      cmds,
    );
  },
);
