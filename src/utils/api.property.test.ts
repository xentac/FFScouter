// Properties for the FFScouter API responses. The body comes from a server
// that the script does not control, so each call must handle any status,
// any body, and any headers.
import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
  CLAIM_CREATE_RESPONSE,
  POLICY_ACCEPT_RESPONSE,
  SELLER_BOARD_RESPONSE,
} from "./__fixtures__/bounty_board";
import { PLANS_RESPONSE } from "./__fixtures__/od_insurance";
import {
  accept_bounty_seller_policy,
  BOUNTY_REFERRER_PLAYER_ID,
  type BountyClaimCreateResponse,
  type BountyClaimTarget,
  type BountyPolicyAcceptResponse,
  type BountySellerBoardResponse,
  check_key,
  FFApiError,
  type FFApiRateLimits,
  type FFCheckSuccess,
  type gmRequest,
  is_od_insurance_plan,
  type OdInsurancePlan,
  type OdInsurancePlansResponse,
  query_bounty_seller_board,
  query_flights_batch,
  query_od_insurance_plans,
  query_stats,
  submit_bounty_seller_claim,
} from "./api";
import type { FFData, PlayerId } from "./types";

// ============================================================================
// Arbitraries
// ============================================================================

// Player IDs from a small range, so the requested IDs and the IDs in a
// response body often overlap.
const player_id_arb = fc.integer({ min: 1, max: 6 });

// The requested IDs: no repeats, as process_api sends them.
const requested_arb = fc.uniqueArray(player_id_arb, {
  minLength: 1,
  maxLength: 4,
});

// Mostly 200, the status of a success, plus any HTTP status.
const status_arb = fc.oneof(
  fc.constant(200),
  fc.integer({ min: 100, max: 599 }),
);

// One record of a valid get-stats response.
function valid_record(player_id: PlayerId): Record<string, unknown> {
  return {
    player_id,
    fair_fight: 2.5,
    bs_estimate: 1_000_000,
    bs_estimate_human: "1m",
    bss_public: 40,
    last_updated: 1_700_000_000,
    source: "bss",
    premium_insights_available: false,
    distribution: {
      last_updated: 1_700_000_000,
      distribution_human: "Balanced",
      stats_percentage: { strength: 25, speed: 25, defense: 25, dexterity: 25 },
    },
    available_estimates: { bss: null, premium: null, spies: null },
    spies: [],
  };
}

// A near-valid record: a valid record with one field replaced by any JSON
// value or removed. These pass the first shape tests, so they reach deeper
// code than pure noise does.
const near_valid_record_arb = fc
  .record({
    player_id: player_id_arb,
    change: fc.option(
      fc.record({
        field: fc.constantFrom(...Object.keys(valid_record(1))),
        value: fc.option(fc.jsonValue(), { nil: undefined }),
      }),
    ),
  })
  .map(({ player_id, change }) => {
    const record = valid_record(player_id);
    if (change) record[change.field] = change.value;
    return record;
  });

// A response body: any text, any JSON value, an API error object, or a
// near-valid array of records.
const body_arb = fc.oneof(
  fc.string(),
  fc.jsonValue().map((value) => JSON.stringify(value)),
  fc
    .record({ code: fc.integer(), error: fc.string() })
    .map((value) => JSON.stringify(value)),
  fc
    .array(near_valid_record_arb, { maxLength: 5 })
    .map((value) => JSON.stringify(value)),
);

// A requester that returns the given status and body, as gmRequest does.
function respond_with(status: number, body: string): typeof gmRequest {
  const response = { status, responseText: body, responseHeaders: "" };
  return (async () => response) as unknown as typeof gmRequest;
}

// Runs query_stats against the given response. Returns the result map, or
// the error that it threw.
async function outcome_of(
  requested: PlayerId[],
  status: number,
  body: string,
): Promise<{ result: Map<PlayerId, FFData> } | { error: unknown }> {
  try {
    const resp = await query_stats(
      "key",
      requested,
      respond_with(status, body),
    );
    return { result: resp.result };
  } catch (error) {
    return { error };
  }
}

// ============================================================================
// Properties
// ============================================================================
// The first two properties state one rule: for any status and any body,
// query_stats resolves with a map keyed by exactly the requested IDs, or
// rejects with an FFApiError. Callers branch on FFApiError and read one
// entry for each requested ID. The rule is split in two, one property for
// each part. The third property checks the entries that have data.

describe("query_stats properties", () => {
  // Rule: query_stats rejects only with an FFApiError. Source: query_stats
  // and FFApiError, which carries the rate-limit data. A 200 body of "{}"
  // once reached .forEach and threw a TypeError (#66).
  test.prop([requested_arb, status_arb, body_arb], {
    examples: [[[1], 200, "{}"]],
  })(
    "query_stats rejects only with an FFApiError",
    async (requested, status, body) => {
      const outcome = await outcome_of(requested, status, body);
      if ("error" in outcome) expect(outcome.error).toBeInstanceOf(FFApiError);
    },
  );

  // Rule: a resolved result map is keyed by exactly the requested IDs.
  // Source: query_stats, which adds a no_data entry for each requested ID
  // that the body does not name. Precondition: query_stats resolves. A
  // record for an ID that was not requested once added that ID (#69).
  test.prop([requested_arb, status_arb, body_arb], {
    examples: [
      [[1], 200, '[{"player_id":2}]'],
      [[1], 200, '[{"player_id":"1"}]'],
    ],
  })(
    "a resolved query_stats map is keyed by exactly the requested ids",
    async (requested, status, body) => {
      const outcome = await outcome_of(requested, status, body);
      if ("error" in outcome) return;
      // Map keys and requested IDs have no repeats, so sets compare them.
      expect(new Set(outcome.result.keys())).toEqual(new Set(requested));
    },
  );

  // Rule: an entry with data has its required fields, each of the right
  // type, and no 0 values. Source: query_stats, which reads any other
  // record as no data. A wrongly typed field once passed through (#66).
  test.prop([requested_arb, status_arb, body_arb], {
    examples: [
      [[1], 200, JSON.stringify([{ ...valid_record(1), fair_fight: "abc" }])],
      [[1], 200, JSON.stringify([{ ...valid_record(1), source: "future" }])],
    ],
  })("an entry with data has valid fields", async (requested, status, body) => {
    const outcome = await outcome_of(requested, status, body);
    if ("error" in outcome) return;
    for (const data of outcome.result.values()) {
      if (data.no_data) continue;
      for (const value of [
        data.fair_fight,
        data.bs_estimate,
        data.bss_public,
        data.last_updated,
      ]) {
        expect(Number.isFinite(value) && value > 0).toBe(true);
      }
      expect(typeof data.bs_estimate_human).toBe("string");
      expect(data.bs_estimate_human).not.toBe("");
      expect(["bss", "premium", "spies"]).toContain(data.source);
      expect(typeof data.premium_insights_available).toBe("boolean");
      expect(Array.isArray(data.spies)).toBe(true);
      expect(typeof data.available_estimates).toBe("object");
      expect(data.available_estimates).not.toBeNull();
    }
  });
});

// ============================================================================
// The other API calls
// ============================================================================
// check_key, query_flights_batch, the bounty seller calls, and the OD
// Insurance plans call. Each one reads a status, a body, and rate-limit headers that
// the script does not control.

type CallName =
  | "check_key"
  | "query_flights_batch"
  | "query_bounty_seller_board"
  | "accept_bounty_seller_policy"
  | "submit_bounty_seller_claim"
  | "query_od_insurance_plans";

type CallSpec = {
  run: (
    requester: typeof gmRequest,
  ) => Promise<{ blank: boolean; result?: unknown; limits?: FFApiRateLimits }>;
  // The statuses that the call reads as a success.
  ok_statuses: number[];
  // A body of the shape that the call's response type names.
  valid_body: object;
};

// A key check for a registered key, as the check-key endpoint sends it.
const CHECK_KEY_BODY: FFCheckSuccess = {
  key: "key",
  is_registered: true,
  registered_at: 1_700_000_000,
  last_used: 1_700_000_000,
  policy_version: 1,
  policy_update_required: false,
  is_premium: false,
  premium_expires_at: 0,
  faction_id: 0,
  faction_premium_expires_at: 0,
  premium_entitlement_source: "none",
  auto_od_insurance_payouts: false,
};

// The players that each query_flights_batch call asks for.
const FLIGHT_TARGETS: PlayerId[] = [1, 2];

// One player in the air and one with no trip, from the example in the spec
// of the player-flights/batch endpoint.
const FLIGHTS_BATCH_BODY = {
  flights: [
    {
      player_id: 1,
      current: {
        takeoff_time: 1_710_000_000,
        status_description: "Traveling to Japan",
        earliest_arrival_time: 1_710_007_200,
        latest_arrival_time: 1_710_010_800,
        travel_method: "Airline",
        book_likely_being_used: true,
      },
    },
    { player_id: 2, current: null },
  ],
};

const CALLS: Record<CallName, CallSpec> = {
  check_key: {
    run: (requester) => check_key("key", requester),
    ok_statuses: [200],
    valid_body: CHECK_KEY_BODY,
  },
  query_flights_batch: {
    run: (requester) => query_flights_batch("key", FLIGHT_TARGETS, requester),
    ok_statuses: [200],
    valid_body: FLIGHTS_BATCH_BODY,
  },
  query_bounty_seller_board: {
    run: (requester) => query_bounty_seller_board("key", requester),
    ok_statuses: [200],
    valid_body: SELLER_BOARD_RESPONSE,
  },
  accept_bounty_seller_policy: {
    run: (requester) => accept_bounty_seller_policy("key", true, requester),
    ok_statuses: [200],
    valid_body: POLICY_ACCEPT_RESPONSE,
  },
  submit_bounty_seller_claim: {
    run: (requester) =>
      submit_bounty_seller_claim("key", null, undefined, requester),
    // 200 = existing open claim reused, 201 = claim created.
    ok_statuses: [200, 201],
    valid_body: CLAIM_CREATE_RESPONSE,
  },
  query_od_insurance_plans: {
    run: (requester) => query_od_insurance_plans(requester),
    ok_statuses: [200],
    valid_body: PLANS_RESPONSE,
  },
};

const CALL_NAMES = Object.keys(CALLS) as CallName[];

// What one call did with one response.
type CallOutcome =
  | {
      resolved: true;
      blank: boolean;
      result: unknown;
      limits: FFApiRateLimits | undefined;
    }
  | { resolved: false; error: unknown };

// A requester that returns the given status, body, and headers, as
// gmRequest does, and records each request that it gets.
function recording_requester(
  status: number,
  body: string,
  headers: unknown,
): { requester: typeof gmRequest; requests: Tampermonkey.Request[] } {
  const requests: Tampermonkey.Request[] = [];
  const requester = (async (options: Tampermonkey.Request) => {
    requests.push(options);
    return { status, responseText: body, responseHeaders: headers };
  }) as unknown as typeof gmRequest;
  return { requester, requests };
}

async function call_outcome(
  call: CallName,
  status: number,
  body: string,
  headers: unknown,
): Promise<CallOutcome> {
  const { requester } = recording_requester(status, body, headers);
  try {
    const resp = await CALLS[call].run(requester);
    return {
      resolved: true,
      blank: resp.blank,
      result: resp.result,
      limits: resp.limits,
    };
  } catch (error) {
    return { resolved: false, error };
  }
}

// ----------------------------------------------------------------------------
// Rate-limit headers
// ----------------------------------------------------------------------------

// The limits that one response carries. The reset time is whole Unix
// seconds, as the x-ratelimit-reset-timestamp header sends it. The counts
// cover the 120 a minute of a normal key and much more.
const limits_arb = fc.record({
  reset: fc.integer({ min: 0, max: 4_000_000_000 }),
  limit: fc.integer({ min: 0, max: 100_000 }),
  remaining: fc.integer({ min: 0, max: 100_000 }),
});
type LimitsInput = { reset: number; limit: number; remaining: number };

// The limits that the script must read from limits_arb.
function limits_of({ reset, limit, remaining }: LimitsInput): FFApiRateLimits {
  return {
    reset_time: new Date(reset * 1000),
    remaining,
    rate_limit: limit,
    this_minute: limit - remaining,
  };
}

type NameCase = "lower" | "title" | "upper";

// The letter case of the rate-limit header names. GM_xmlhttpRequest gives
// lowercase names from the browser. Another transport, such as Torn PDA's
// http handler, can pass the server's case through. Mostly lowercase, as
// a browser gives.
const name_case_arb: fc.Arbitrary<NameCase> = fc.oneof(
  { weight: 12, arbitrary: fc.constant("lower" as const) },
  { weight: 1, arbitrary: fc.constant("title" as const) },
  { weight: 1, arbitrary: fc.constant("upper" as const) },
);

type HeaderStyle = {
  name_case: NameCase;
  eol: string;
  space: string;
  trailing: string;
  extra: { name: string; value: string }[];
  positions: [number, number, number];
};

// How one response writes its header block. A browser joins lines with
// CRLF, a test double often with LF. RFC 9110 allows optional white space
// around a field value. Other headers come before, between, and after the
// rate-limit headers.
const header_style_arb: fc.Arbitrary<HeaderStyle> = fc.record({
  name_case: name_case_arb,
  eol: fc.constantFrom("\n", "\r\n"),
  space: fc.constantFrom("", " ", "  ", "\t"),
  trailing: fc.constantFrom("", " ", "\t"),
  // Other headers that a response from ffscouter.com carries.
  extra: fc.array(
    fc.record({
      name: fc.constantFrom(
        "cache-control",
        "content-type",
        "date",
        "x-ratelimit-reset-until",
      ),
      value: fc.string(),
    }),
    { maxLength: 4 },
  ),
  // Where each rate-limit header goes among the other headers.
  positions: fc.tuple(fc.nat(), fc.nat(), fc.nat()),
});

const LOWERCASE_STYLE: HeaderStyle = {
  name_case: "lower",
  eol: "\n",
  space: " ",
  trailing: "",
  extra: [],
  positions: [0, 0, 0],
};

function cased(name: string, name_case: NameCase): string {
  if (name_case === "upper") return name.toUpperCase();
  if (name_case === "title") {
    return name.replace(
      /(^|-)([a-z])/g,
      (_, dash: string, c: string) => dash + c.toUpperCase(),
    );
  }
  return name;
}

// A header block with the three rate-limit headers and the given values.
function write_headers(
  values: { reset: string; limit: string; remaining: string },
  style: HeaderStyle,
): string {
  const lines = style.extra.map(({ name, value }) => `${name}: ${value}`);
  const rate_lines: [string, string][] = [
    ["x-ratelimit-reset-timestamp", values.reset],
    ["x-ratelimit-limit", values.limit],
    ["x-ratelimit-remaining", values.remaining],
  ];
  rate_lines.forEach(([name, value], i) => {
    const at = (style.positions[i] ?? 0) % (lines.length + 1);
    lines.splice(
      at,
      0,
      `${cased(name, style.name_case)}:${style.space}${value}${style.trailing}`,
    );
  });
  return lines.map((line) => line + style.eol).join("");
}

function headers_of(limits: LimitsInput, style: HeaderStyle): string {
  return write_headers(
    {
      reset: String(limits.reset),
      limit: String(limits.limit),
      remaining: String(limits.remaining),
    },
    style,
  );
}

// A rate-limit header value that is not a plain whole number: any text, or
// one of the shapes that a broken proxy or a server change could send.
const odd_value_arb = fc.oneof(
  fc.string(),
  fc.constantFrom(
    "abc",
    "NaN",
    "Infinity",
    "-",
    "1.5",
    "-3",
    "1e999",
    "12abc",
    "0x10",
    "9".repeat(20),
    "9".repeat(400),
  ),
);

type OddLimits = {
  limits: LimitsInput;
  odd: { field: "reset" | "limit" | "remaining"; value: string } | null;
};

// Valid limits with at most one header value replaced by an odd value.
// Mostly none, so most calls return limits to check.
const odd_limits_arb: fc.Arbitrary<OddLimits> = fc.record({
  limits: limits_arb,
  odd: fc.oneof(
    { weight: 7, arbitrary: fc.constant(null) },
    {
      weight: 1,
      arbitrary: fc.record({
        field: fc.constantFrom(
          "reset" as const,
          "limit" as const,
          "remaining" as const,
        ),
        value: odd_value_arb,
      }),
    },
  ),
});

function odd_headers_of({ limits, odd }: OddLimits): string {
  const values = {
    reset: String(limits.reset),
    limit: String(limits.limit),
    remaining: String(limits.remaining),
  };
  if (odd) values[odd.field] = odd.value;
  return write_headers(values, LOWERCASE_STYLE);
}

const call_name_arb = fc.constantFrom(...CALL_NAMES);

describe("rate-limit header properties", () => {
  // Rule: the limits that a call returns are the ones its rate-limit
  // headers carry, for any header order, other headers, line ending, and
  // white space around the value. Source: FFApiRateLimits and the
  // x-ratelimit-* header names in parse_limit_headers. RFC 9110 section
  // 5.1 makes header names case-insensitive, and section 5.6.3 allows
  // optional white space.
  test.prop([call_name_arb, limits_arb, header_style_arb], {
    examples: [
      // Regression for https://github.com/xentac/FFScouter/issues/90.
      [
        "check_key",
        { reset: 1_768_192_440, limit: 120, remaining: 118 },
        { ...LOWERCASE_STYLE, name_case: "title" },
      ],
    ],
  })(
    "a call returns the limits that its rate-limit headers carry",
    async (call, limits, style) => {
      const outcome = await call_outcome(
        call,
        200,
        JSON.stringify(CALLS[call].valid_body),
        headers_of(limits, style),
      );
      expect(outcome.resolved).toBe(true);
      if (!outcome.resolved) return;
      expect(outcome.limits).toEqual(limits_of(limits));
    },
  );

  // Rule: limits, when a call returns them, hold finite counts and a valid
  // reset time. Source: FFApiRateLimits, whose fields are numbers and a
  // Date, and the request engine, which computes its next delay from them.
  // Precondition: the call returns limits.
  test.prop([call_name_arb, odd_limits_arb], {
    examples: [
      // Regression for https://github.com/xentac/FFScouter/issues/91.
      [
        "check_key",
        {
          limits: { reset: 1_768_192_440, limit: 120, remaining: 118 },
          odd: { field: "remaining", value: "abc" },
        },
      ],
    ],
  })(
    "returned limits hold finite counts and a valid reset time",
    async (call, odd_limits) => {
      const outcome = await call_outcome(
        call,
        200,
        JSON.stringify(CALLS[call].valid_body),
        odd_headers_of(odd_limits),
      );
      if (!outcome.resolved || outcome.limits === undefined) return;
      const { reset_time, remaining, rate_limit, this_minute } = outcome.limits;
      expect(Number.isFinite(remaining)).toBe(true);
      expect(Number.isFinite(rate_limit)).toBe(true);
      expect(Number.isFinite(this_minute)).toBe(true);
      expect(Number.isNaN(reset_time.getTime())).toBe(false);
    },
  );
});

// ----------------------------------------------------------------------------
// Statuses and bodies
// ----------------------------------------------------------------------------

// Mostly a status that some call accepts, plus any HTTP status.
const call_status_arb = fc.oneof(
  fc.constantFrom(200, 201),
  fc.integer({ min: 100, max: 599 }),
);

type BodyChoice =
  | { kind: "text"; text: string }
  | { kind: "json"; value: unknown }
  | { kind: "valid" }
  | { kind: "near_valid"; field: number; value: unknown };

// The kind of body that a response carries: any text, any JSON value, an
// API error object, the valid body of the call, or a near-valid body (the
// valid body with one top-level field replaced by any JSON value or
// removed). A near-valid body passes the first shape tests.
const body_choice_arb: fc.Arbitrary<BodyChoice> = fc.oneof(
  fc.string().map((text): BodyChoice => ({ kind: "text", text })),
  fc.jsonValue().map((value): BodyChoice => ({ kind: "json", value })),
  fc
    .record({ code: fc.integer(), error: fc.string() })
    .map((value): BodyChoice => ({ kind: "json", value })),
  fc.constant<BodyChoice>({ kind: "valid" }),
  fc
    .record({
      field: fc.nat(),
      value: fc.option(fc.jsonValue(), { nil: undefined }),
    })
    .map(
      ({ field, value }): BodyChoice => ({ kind: "near_valid", field, value }),
    ),
);

// The headers that a response carries: valid rate-limit headers, any text,
// or none.
const headers_choice_arb: fc.Arbitrary<string | undefined> = fc.oneof(
  fc
    .tuple(limits_arb, header_style_arb)
    .map(([limits, style]) => headers_of(limits, style)),
  fc.string(),
  fc.constant(undefined),
);

function body_text(call: CallName, choice: BodyChoice): string {
  if (choice.kind === "text") return choice.text;
  if (choice.kind === "json") return JSON.stringify(choice.value);
  const body: Record<string, unknown> = { ...CALLS[call].valid_body };
  if (choice.kind === "near_valid") {
    const fields = Object.keys(body);
    const field = fields[choice.field % fields.length] as string;
    body[field] = choice.value;
  }
  return JSON.stringify(body);
}

// One response to one call. The body text is derived, so a counterexample
// prints it.
type ResponseCase = {
  call: CallName;
  status: number;
  body: string;
  headers: unknown;
};

function response_case_arb(
  calls: CallName[] = CALL_NAMES,
): fc.Arbitrary<ResponseCase> {
  return fc
    .record({
      call: fc.constantFrom(...calls),
      status: call_status_arb,
      body: body_choice_arb,
      headers: headers_choice_arb,
    })
    .map(({ call, status, body, headers }) => ({
      call,
      status,
      body: body_text(call, body),
      headers,
    }));
}

const outcome_of_case = ({ call, status, body, headers }: ResponseCase) =>
  call_outcome(call, status, body, headers);

// The calls that go through parse_ff_response, which records the HTTP
// status on each FFApiError.
const STATUS_RECORDING_CALLS: CallName[] = [
  "query_bounty_seller_board",
  "accept_bounty_seller_policy",
  "submit_bounty_seller_claim",
  "query_od_insurance_plans",
];

describe("status and body properties", () => {
  // Rule: a call rejects only with an FFApiError. Source: FFApiError,
  // which carries the API error, the HTTP status, and the rate-limit data
  // that callers branch on. The parse_ff_response comment says it surfaces
  // the API's failures as FFApiError.
  test.prop([response_case_arb()], {
    examples: [
      [
        {
          call: "query_od_insurance_plans",
          status: 200,
          body: "{}",
          headers: "",
        },
      ],
    ],
  })("a call rejects only with an FFApiError", async (response) => {
    const outcome = await outcome_of_case(response);
    if (!outcome.resolved) expect(outcome.error).toBeInstanceOf(FFApiError);
  });

  // Rule: the rate-limit data of a response reaches the caller on every
  // outcome: in the result on a success, and in ff_api_limits on an
  // FFApiError. Source: FFApiError.ff_api_limits, and the request engine,
  // which reads ff_api_limits after a failed call to pace the next one.
  // Precondition: the call resolves or rejects with an FFApiError.
  test.prop([response_case_arb(), limits_arb])(
    "a call passes on its rate limits on every outcome",
    async (response, limits) => {
      const outcome = await outcome_of_case({
        ...response,
        headers: headers_of(limits, LOWERCASE_STYLE),
      });
      if (!outcome.resolved && !(outcome.error instanceof FFApiError)) return;
      const got = outcome.resolved
        ? outcome.limits
        : (outcome.error as FFApiError).ff_api_limits;
      expect(got).toEqual(limits_of(limits));
    },
  );

  // Rule: a valid body resolves exactly when the status is one that the
  // call accepts: 200, and for a claim also 201. Source: the comment
  // "200 = existing open claim reused, 201 = claim created" in
  // submit_bounty_seller_claim, and the "unexpected HTTP status" branch of
  // each call.
  test.prop([call_name_arb, call_status_arb])(
    "a valid body resolves exactly when the call accepts the status",
    async (call, status) => {
      const outcome = await call_outcome(
        call,
        status,
        JSON.stringify(CALLS[call].valid_body),
        "",
      );
      expect(outcome.resolved).toBe(CALLS[call].ok_statuses.includes(status));
    },
  );

  // Rule: an FFApiError carries the HTTP status of the failed response.
  // Source: FFApiError.ff_http_status, "HTTP status of the failed
  // response, when known", which the bounty board cache reads to separate
  // 5xx faults from 4xx states. Only the calls that go through
  // parse_ff_response set it, so the rule covers those calls.
  // Precondition: the call rejects with an FFApiError.
  test.prop([response_case_arb(STATUS_RECORDING_CALLS)])(
    "an FFApiError carries the HTTP status of the response",
    async (response) => {
      const outcome = await outcome_of_case(response);
      if (outcome.resolved || !(outcome.error instanceof FFApiError)) return;
      expect(outcome.error.ff_http_status).toBe(response.status);
    },
  );
});

// ----------------------------------------------------------------------------
// Result shapes
// ----------------------------------------------------------------------------

// A parsed JSON object whose fields are not checked yet.
type Fields<T> = { [K in keyof T]?: unknown };

const is_record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

type ShapeCall = Exclude<
  CallName,
  "query_flights_batch" | "query_od_insurance_plans"
>;

// The top-level shape of each resolved result, from its response type.
// Callers read these fields without a check. Each entry has a 200 body that
// breaks the shape while the bug is open.
const RESULT_SHAPES: Record<
  ShapeCall,
  { body: string; check: (result: unknown) => void }
> = {
  // FFCheckSuccess. CheckKeyStatus caches the result and reads is_premium,
  // is_registered and auto_od_insurance_payouts from it.
  check_key: {
    body: "[]",
    check: (result) => {
      expect(is_record(result)).toBe(true);
      const r = result as Fields<FFCheckSuccess>;
      expect(typeof r.is_premium).toBe("boolean");
      expect(typeof r.is_registered).toBe("boolean");
      expect(typeof r.auto_od_insurance_payouts).toBe("boolean");
    },
  },
  // BountySellerBoardResponse. The board view reads board.targets.
  query_bounty_seller_board: {
    body: "{}",
    check: (result) => {
      expect(is_record(result)).toBe(true);
      const r = result as Fields<BountySellerBoardResponse>;
      expect(is_record(r.board)).toBe(true);
      const board = r.board as Fields<BountySellerBoardResponse["board"]>;
      expect(Array.isArray(board.targets)).toBe(true);
      expect(is_record(r.claims)).toBe(true);
    },
  },
  // BountyPolicyAcceptResponse.
  accept_bounty_seller_policy: {
    body: "1",
    check: (result) => {
      expect(is_record(result)).toBe(true);
      const r = result as Fields<BountyPolicyAcceptResponse>;
      expect(typeof r.ok).toBe("boolean");
    },
  },
  // BountyClaimCreateResponse. BountyBoardCache stores result.claims with
  // the cached board.
  submit_bounty_seller_claim: {
    body: "{}",
    check: (result) => {
      expect(is_record(result)).toBe(true);
      const r = result as Fields<BountyClaimCreateResponse>;
      expect(is_record(r.claim)).toBe(true);
      expect(is_record(r.claims)).toBe(true);
    },
  },
};

// One entry of a flights batch: any JSON value, or an entry whose ID and
// trip are each right, wrong, or missing.
const flights_entry_arb: fc.Arbitrary<unknown> = fc.oneof(
  fc.jsonValue(),
  fc.record(
    {
      player_id: fc.oneof(player_id_arb, fc.jsonValue()),
      current: fc.oneof(
        fc.constant(FLIGHTS_BATCH_BODY.flights[0]?.current),
        fc.jsonValue(),
      ),
    },
    { requiredKeys: [] },
  ),
);

describe("result shape properties", () => {
  // Rule: a resolved result has the top-level shape of its response type.
  // Source: the response types in api.ts, and #66, which set this rule for
  // query_stats. Precondition: the call resolves with a result.
  for (const call of Object.keys(RESULT_SHAPES) as ShapeCall[]) {
    const shape = RESULT_SHAPES[call];
    // Known bug: https://github.com/xentac/FFScouter/issues/92. These calls
    // do not check the shape of a success body, so a 200 body such as "{}"
    // resolves, and a caller that reads a field of the result throws a
    // TypeError. It is not decided how deep the check goes. Remove `.fails`
    // when it is fixed. Keep the example.
    test.fails.prop([response_case_arb([call])], {
      examples: [[{ call, status: 200, body: shape.body, headers: "" }]],
    })(
      `a resolved ${call} result has the shape of its type`,
      async (response) => {
        const outcome = await outcome_of_case(response);
        if (!outcome.resolved || outcome.blank) return;
        shape.check(outcome.result);
      },
    );
  }

  // Rule: a resolved flights batch has one entry for each requested player
  // and no others, and each entry is a trip object or null. A malformed
  // entry never rejects the batch, because the other players share it.
  // Source: FFApiFlightsBatchResponse, and #66, which set the same rule for
  // query_stats.
  test.prop([fc.array(flights_entry_arb, { maxLength: 6 })], {
    examples: [
      [[null]],
      [[{ player_id: 1, current: 5 }]],
      [[{ player_id: 99, current: {} }]],
      [[{ player_id: "1", current: {} }]],
    ],
  })(
    "a flights batch has one trip or null for each requested player",
    async (flights) => {
      const outcome = await call_outcome(
        "query_flights_batch",
        200,
        JSON.stringify({ flights }),
        "",
      );
      expect(outcome.resolved).toBe(true);
      if (!outcome.resolved) return;
      const result = outcome.result as Map<unknown, unknown>;
      expect([...result.keys()]).toEqual(FLIGHT_TARGETS);
      for (const current of result.values()) {
        expect(current === null || is_record(current)).toBe(true);
      }
    },
  );

  // Rule: a resolved plans list has a plans array of valid plans, and a
  // manager ID and name that are of their type or null. Source:
  // OdInsurancePlansResponse and is_od_insurance_plan. Precondition: the
  // call resolves with a result.
  test.prop([response_case_arb(["query_od_insurance_plans"])])(
    "a resolved plans list has valid plans and manager fields",
    async (response) => {
      const outcome = await outcome_of_case(response);
      if (!outcome.resolved || outcome.blank) return;
      const result = outcome.result as OdInsurancePlansResponse;
      expect(Array.isArray(result.plans)).toBe(true);
      for (const plan of result.plans) {
        expect(is_od_insurance_plan(plan)).toBe(true);
      }
      expect(
        result.manager_player_id === null ||
          Number.isInteger(result.manager_player_id),
      ).toBe(true);
      expect(
        result.manager_name === null || typeof result.manager_name === "string",
      ).toBe(true);
    },
  );
});

// ----------------------------------------------------------------------------
// OD Insurance plans
// ----------------------------------------------------------------------------

// A nullable field: null or a value.
const nullable = <T>(arb: fc.Arbitrary<T>) => fc.option(arb, { nil: null });

// A valid plan, from OdInsurancePlan and the OdInsurancePlanItem schema of
// the FFScouter spec: every number is an integer, the nullable fields are
// null or set, and the payment message is not empty (the UI copies it).
// Fields that a later spec adds come as extra "future_" keys.
const valid_plan_arb: fc.Arbitrary<OdInsurancePlan> = fc
  .record({
    name: fc.string(),
    plan_key: fc.string(),
    xanax_quantity: fc.integer(),
    max_multiplier: fc.integer(),
    duration_seconds: fc.integer(),
    duration_label: fc.string(),
    standard_payout_xanax: fc.integer(),
    overdose_payout_xanax: fc.integer(),
    covered_item: fc.record({
      item_id: nullable(fc.integer()),
      name: nullable(fc.string()),
    }),
    payment: fc.record({
      recipient_player_id: nullable(fc.integer({ min: 1 })),
      recipient_name: nullable(fc.string()),
      xanax_quantity: fc.integer(),
      message: fc.string({ minLength: 1 }),
    }),
    future: fc.dictionary(fc.string(), fc.jsonValue(), { maxKeys: 2 }),
  })
  .map(({ future, ...plan }) => with_future_fields(plan, future));

function with_future_fields(
  plan: OdInsurancePlan,
  future: Record<string, unknown>,
): OdInsurancePlan {
  const extra = Object.fromEntries(
    Object.entries(future).map(([k, v]) => [`future_${k}`, v]),
  );
  return { ...extra, ...plan };
}

const REMOVE = "(removed)";

// The ways to break one field of a valid plan: remove it, or set a value of
// the wrong type. A nullable field takes null as valid, so it is never set
// to null here. An empty message counts as broken: the UI copies it.
const INT_BREAKS = [REMOVE, null, "1", 1.5, true];
const NULLABLE_INT_BREAKS = [REMOVE, "1", 1.5, true];
const STR_BREAKS = [REMOVE, null, 1, true];
const NULLABLE_STR_BREAKS = [REMOVE, 1, true];
const OBJECT_BREAKS = [REMOVE, null, "x", 1];
const FIELD_BREAKS: [string, unknown[]][] = [
  ["name", STR_BREAKS],
  ["plan_key", STR_BREAKS],
  ["xanax_quantity", INT_BREAKS],
  ["max_multiplier", INT_BREAKS],
  ["duration_seconds", INT_BREAKS],
  ["duration_label", STR_BREAKS],
  ["standard_payout_xanax", INT_BREAKS],
  ["overdose_payout_xanax", INT_BREAKS],
  ["covered_item", OBJECT_BREAKS],
  ["covered_item.item_id", NULLABLE_INT_BREAKS],
  ["covered_item.name", NULLABLE_STR_BREAKS],
  ["payment", OBJECT_BREAKS],
  ["payment.recipient_player_id", NULLABLE_INT_BREAKS],
  ["payment.recipient_name", NULLABLE_STR_BREAKS],
  ["payment.xanax_quantity", INT_BREAKS],
  ["payment.message", [...STR_BREAKS, ""]],
];
type PlanBreak = { path: string; value: unknown };
const PLAN_BREAKS: PlanBreak[] = FIELD_BREAKS.flatMap(([path, values]) =>
  values.map((value) => ({ path, value })),
);

function broken_plan(
  plan: OdInsurancePlan,
  { path, value }: PlanBreak,
): Record<string, unknown> {
  const copy = structuredClone(plan) as unknown as Record<string, unknown>;
  const [first, second] = path.split(".") as [string, string | undefined];
  const parent =
    second === undefined ? copy : (copy[first] as Record<string, unknown>);
  const key = second ?? first;
  if (value === REMOVE) Reflect.deleteProperty(parent, key);
  else parent[key] = value;
  return copy;
}

// A valid plan with one field broken. The break prints with the plan.
const broken_plan_arb = fc
  .record({ plan: valid_plan_arb, change: fc.constantFrom(...PLAN_BREAKS) })
  .map(({ plan, change }) => ({ change, plan: broken_plan(plan, change) }));

describe("OD Insurance plan properties", () => {
  // Rule: every valid plan is accepted, also with fields that a later spec
  // adds. Source: OdInsurancePlan and the OdInsurancePlanItem schema of the
  // spec. The is_od_insurance_plan comment allows a null recipient. A plan
  // that it rejects is not buyable.
  test.prop([valid_plan_arb])("every valid plan is accepted", (plan) => {
    expect(is_od_insurance_plan(plan)).toBe(true);
  });

  // Rule: a plan with a required field missing or of the wrong type is
  // rejected. Source: the is_od_insurance_plan comment, "The UI prints
  // every one of these fields, so a plan missing one would show
  // 'undefined Xanax' or copy an empty message".
  test.prop([broken_plan_arb])(
    "a plan with a broken field is rejected",
    ({ plan }) => {
      expect(is_od_insurance_plan(plan)).toBe(false);
    },
  );

  // Rule: a malformed plan drops only itself. The result keeps every valid
  // plan, in order. Source: the comment "One malformed plan drops only
  // itself, so the rest stay buyable" in query_od_insurance_plans.
  test.prop([
    fc.array(
      fc.oneof(
        valid_plan_arb.map((plan) => ({ valid: true, plan })),
        broken_plan_arb.map(({ plan }) => ({ valid: false, plan })),
      ),
      { maxLength: 6 },
    ),
  ])("a malformed plan drops only itself", async (entries) => {
    const body = JSON.stringify({
      manager_player_id: 700001,
      manager_name: "InsuranceManager",
      plans: entries.map(({ plan }) => plan),
    });
    const outcome = await call_outcome(
      "query_od_insurance_plans",
      200,
      body,
      "",
    );
    expect(outcome.resolved).toBe(true);
    if (!outcome.resolved) return;
    // The plans as the body carries them, so fields that JSON drops are gone.
    const sent: unknown[] = JSON.parse(body).plans;
    const want = sent.filter((_, i) => entries[i]?.valid);
    expect((outcome.result as OdInsurancePlansResponse).plans).toEqual(want);
  });
});

// ----------------------------------------------------------------------------
// Bounty POST requests
// ----------------------------------------------------------------------------

// A Torn ID: a player or a faction.
const torn_id_arb = fc.integer({ min: 1, max: 4_000_000 });

// A claim target as callers pass it: none, null, one hint, or both hints.
// Both hints is a caller bug that the types should prevent, and a hint can
// be null or absent.
const claim_target_arb = fc.oneof(
  fc.constant(undefined),
  fc.constant(null),
  fc.record(
    {
      target_player_id: nullable(torn_id_arb),
      target_faction_id: nullable(torn_id_arb),
    },
    { requiredKeys: [] },
  ),
);

// An API key: any text that is not empty.
const key_arb = fc.string({ minLength: 1 });

async function sent_request(
  send: (requester: typeof gmRequest) => Promise<unknown>,
): Promise<Tampermonkey.Request> {
  // The response does not matter here, so a rejection is ignored.
  const { requester, requests } = recording_requester(201, "{}", "");
  await send(requester).catch(() => undefined);
  expect(requests).toHaveLength(1);
  return requests[0] as Tampermonkey.Request;
}

describe("bounty POST request properties", () => {
  // Rule: a claim body carries the key and referrer_player_id, never
  // monitoring_started_at, and at most one target hint. A single hint is
  // sent as given. Both hints are dropped, and the claim goes through with
  // no hint. Source: the comments on BountyClaimTarget and in
  // submit_bounty_seller_claim.
  test.prop([
    key_arb,
    claim_target_arb,
    fc.option(torn_id_arb, { nil: undefined }),
  ])(
    "a claim body carries the key, the referrer, and at most one hint",
    async (key, target, referrer) => {
      const request = await sent_request((requester) =>
        submit_bounty_seller_claim(
          key,
          target as BountyClaimTarget | null | undefined,
          referrer,
          requester,
        ),
      );
      const player = target?.target_player_id ?? null;
      const faction = target?.target_faction_id ?? null;
      let hint = {};
      if (player !== null && faction === null) {
        hint = { target_player_id: player };
      } else if (faction !== null && player === null) {
        hint = { target_faction_id: faction };
      }
      expect(request.method).toBe("POST");
      expect(JSON.parse(request.data as string)).toEqual({
        key,
        ...hint,
        referrer_player_id: referrer ?? BOUNTY_REFERRER_PLAYER_ID,
      });
    },
  );

  // Rule: the bounty POSTs send JSON, and the key travels in the JSON body,
  // not in the URL. Source: the comment on post_bounty_json, "The key
  // travels in the JSON body per the spec, not as a query param like the
  // GET endpoints".
  test.prop([key_arb, fc.boolean(), fc.boolean()])(
    "a bounty POST sends the key in a JSON body and not in the URL",
    async (key, accepted, is_claim) => {
      const request = await sent_request((requester) =>
        is_claim
          ? submit_bounty_seller_claim(key, null, undefined, requester)
          : accept_bounty_seller_policy(key, accepted, requester),
      );
      expect(request.method).toBe("POST");
      const headers = request.headers as Record<string, string>;
      expect(headers["Content-Type"]).toBe("application/json");
      expect(new URL(request.url as string).search).toBe("");
      const body = JSON.parse(request.data as string);
      expect(body.key).toBe(key);
      if (!is_claim) {
        expect(body).toEqual({
          key,
          i_have_read_rules_and_data_policy: accepted,
        });
      }
    },
  );
});
