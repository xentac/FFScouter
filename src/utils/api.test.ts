import { expect, test, vi } from "vitest";
import {
  CLAIM_CREATE_RESPONSE,
  ERROR_CONSENT_REQUIRED,
  ERROR_INVALID_KEY,
  ERROR_NO_OPEN_BOUNTIES,
  ERROR_RATE_LIMITED,
  ERROR_TORN_REJECTED_KEY,
  FACTION_CLAIM_CREATE_RESPONSE,
  POLICY_ACCEPT_RESPONSE,
  SELLER_BOARD_RESPONSE,
} from "./__fixtures__/bounty_board";
import {
  ECSTASY_PLAN,
  PLANS_RESPONSE,
  UNPAYABLE_PLAN,
} from "./__fixtures__/od_insurance";
import {
  accept_bounty_seller_policy,
  BOUNTY_REFERRER_PLAYER_ID,
  type BountyClaimTarget,
  check_key,
  FFApiError,
  type gmRequest,
  make_flights_batch_url,
  make_od_insurance_plans_url,
  make_stats_url,
  query_bounty_seller_board,
  query_flights_batch,
  query_od_insurance_plans,
  query_stats,
  query_targets,
  submit_bounty_seller_claim,
} from "./api";
import { generate_test_ff_data } from "./test";

// gmRequest-shaped mock response for the bounty endpoint tests
const bounty_mock_response = (
  status: number,
  body: unknown,
  responseHeaders = "",
) => ({
  responseHeaders,
  readyState: 4,
  response: "",
  responseText: JSON.stringify(body),
  responseXML: null,
  status,
  statusText: "",
  finalUrl: "",
  context: {},
});

const RATE_LIMIT_HEADERS =
  "x-ratelimit-reset-timestamp: 1768192440\n\
x-ratelimit-limit: 120\n\
x-ratelimit-remaining: 118\n";

const PARSED_RATE_LIMITS = {
  rate_limit: 120,
  remaining: 118,
  reset_time: new Date("2026-01-12T04:34:00.000Z"),
  this_minute: 2,
};

test("make_stats_url generates proper url", () => {
  expect(make_stats_url("a", [1])).toEqual(
    "https://ffscouter.com/api/v1/get-stats?key=a&targets=1",
  );
  expect(make_stats_url("a", [1, 4, 3, 2])).toEqual(
    "https://ffscouter.com/api/v1/get-stats?key=a&targets=1%2C4%2C3%2C2",
  );
});

test("handle errors", async () => {
  const error400: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: "error",
    responseXML: null,
    status: 400,
    statusText: "status error",
    finalUrl: "",
    context: {},
  });

  await expect(query_stats("a", [], error400)).rejects.toThrow(
    new FFApiError(
      "API request failed. Couldn't parse response. HTTP status code: 400",
    ),
  );
  const error400_but_json: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: "{}",
    responseXML: null,
    status: 400,
    statusText: "status error",
    finalUrl: "",
    context: {},
  });

  await expect(query_stats("a", [], error400_but_json)).rejects.toThrow(
    new FFApiError("API request failed. HTTP status code: 400"),
  );

  const error_with_code_1: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: JSON.stringify({
      code: 1,
      error: "API key is required",
    }),
    responseXML: null,
    status: 400,
    statusText: "status error",
    finalUrl: "",
    context: {},
  });

  await expect(query_stats("a", [], error_with_code_1)).rejects.toThrow(
    new FFApiError("API request failed. Error: API key is required; Code: 1", {
      ff_api_error: {
        code: 1,
        error: "API key is required",
      },
    }),
  );

  const error_with_code_4: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: JSON.stringify({
      code: 4,
      error: "At least one target ID is required and no more than 205",
    }),
    responseXML: null,
    status: 200,
    statusText: "status error",
    finalUrl: "",
    context: {},
  });

  await expect(query_stats("a", [], error_with_code_4)).rejects.toThrow(
    new FFApiError(
      "API request failed. Error: At least one target ID is required and no more than 205; Code: 4",
      {
        ff_api_error: {
          code: 4,
          error: "At least one target ID is required and no more than 205",
        },
      },
    ),
  );
});

test("success", async () => {
  const success: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders:
      "cache-control: no-cache, private\n\
      x-ratelimit-reset-until: 55\n\
x-ratelimit-reset-timestamp: 1768192440\n\
x-ratelimit-limit: 120\n\
x-ratelimit-remaining: 118\n",
    readyState: 4,
    response: "",
    responseText: JSON.stringify([
      generate_test_ff_data(234),
      generate_test_ff_data(567),
      generate_test_ff_data(20),
    ]),
    responseXML: null,
    status: 200,
    statusText: "",
    finalUrl: "",
    context: {},
  });

  expect(await query_stats("a", [234, 567, 20], success)).toEqual({
    result: new Map([
      [234, generate_test_ff_data(234)],
      [567, generate_test_ff_data(567)],
      [20, generate_test_ff_data(20)],
    ]),
    blank: false,
    limits: {
      rate_limit: 120,
      remaining: 118,
      reset_time: new Date("2026-01-12T04:34:00.000Z"),
      this_minute: 2,
    },
  });
});

test("success but missing results", async () => {
  const success: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders:
      "cache-control: no-cache, private\n\
      x-ratelimit-reset-until: 55\n\
x-ratelimit-reset-timestamp: 1768192440\n\
x-ratelimit-limit: 120\n\
x-ratelimit-remaining: 118\n",
    readyState: 4,
    response: "",
    responseText: JSON.stringify([]),
    responseXML: null,
    status: 200,
    statusText: "",
    finalUrl: "",
    context: {},
  });

  expect(await query_stats("a", [234, 567, 1], success)).toEqual({
    result: new Map([
      [
        234,
        {
          player_id: 234,
          no_data: true,
        },
      ],
      [
        567,
        {
          player_id: 567,
          no_data: true,
        },
      ],
      [
        1,
        {
          player_id: 1,
          no_data: true,
        },
      ],
    ]),
    blank: false,
    limits: {
      rate_limit: 120,
      remaining: 118,
      reset_time: new Date("2026-01-12T04:34:00.000Z"),
      this_minute: 2,
    },
  });
});

test("empty response", async () => {
  // This is a weird scenario that Torn PDA will do if you make requests too quickly
  const empty: typeof gmRequest = vi.fn().mockResolvedValue(null);

  expect(await query_stats("a", [234, 567], empty)).toEqual({
    result: new Map(),
    blank: true,
  });
});

test("check_key success", async () => {
  const mockCheckSuccess = {
    key: "valid-key",
    is_registered: true,
    registered_at: 1768192400,
    last_used: 1768192410,
    policy_version: 1,
    policy_update_required: false,
    is_premium: true,
    premium_expires_at: 1768192500,
    faction_id: 12345,
    faction_premium_expires_at: 1768192500,
    premium_entitlement_source: "patreon",
    auto_od_insurance_payouts: false,
  };

  const success: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders:
      "cache-control: no-cache, private\n\
x-ratelimit-reset-until: 55\n\
x-ratelimit-reset-timestamp: 1768192440\n\
x-ratelimit-limit: 120\n\
x-ratelimit-remaining: 118\n",
    readyState: 4,
    response: "",
    responseText: JSON.stringify(mockCheckSuccess),
    responseXML: null,
    status: 200,
    statusText: "",
    finalUrl: "",
    context: {},
  });

  expect(await check_key("valid-key", success)).toEqual({
    result: mockCheckSuccess,
    blank: false,
    limits: {
      rate_limit: 120,
      remaining: 118,
      reset_time: new Date("2026-01-12T04:34:00.000Z"),
      this_minute: 2,
    },
  });
});

test.each([
  "X-Ratelimit-Reset-Timestamp: 1768192440\n\
X-Ratelimit-Limit: 120\n\
X-Ratelimit-Remaining: 118\n",
  "X-RATELIMIT-RESET-TIMESTAMP: 1768192440\r\n\
 X-RATELIMIT-LIMIT : 120\r\n\
X-RateLimit-Remaining\t: 118\r\n",
])(
  "check_key reads rate-limit header names in any case: %j",
  async (headers) => {
    const requester: typeof gmRequest = vi
      .fn()
      .mockResolvedValue(bounty_mock_response(200, { key: "k" }, headers));
    const resp = await check_key("k", requester);
    expect("limits" in resp && resp.limits).toEqual(PARSED_RATE_LIMITS);
  },
);

test.each([
  ["remaining", "1768192440", "120", "abc"],
  ["limit", "1768192440", "NaN", "118"],
  ["remaining", "1768192440", "120", "9".repeat(400)],
  ["reset", "9".repeat(20), "120", "118"],
])(
  "check_key returns no limits when the %s header is not a number",
  async (_field, reset, limit, remaining) => {
    const headers = `x-ratelimit-reset-timestamp: ${reset}\n\
x-ratelimit-limit: ${limit}\n\
x-ratelimit-remaining: ${remaining}\n`;
    const requester: typeof gmRequest = vi
      .fn()
      .mockResolvedValue(bounty_mock_response(200, { key: "k" }, headers));
    const resp = await check_key("k", requester);
    expect(resp).toEqual({
      result: { key: "k" },
      blank: false,
      limits: undefined,
    });
  },
);

test("check_key empty response", async () => {
  const empty: typeof gmRequest = vi.fn().mockResolvedValue(null);
  expect(await check_key("some-key", empty)).toEqual({
    blank: true,
  });
});

test("check_key error response", async () => {
  const error_with_code_2: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: JSON.stringify({
      code: 2,
      error: "Incorrect key format",
    }),
    responseXML: null,
    status: 400,
    statusText: "status error",
    finalUrl: "",
    context: {},
  });

  await expect(check_key("bad-key", error_with_code_2)).rejects.toThrow(
    new FFApiError("API request failed. Error: Incorrect key format; Code: 2", {
      ff_api_error: {
        code: 2,
        error: "Incorrect key format",
      },
    }),
  );
});

test("success with premium insights and distribution data", async () => {
  const success: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders:
      "cache-control: no-cache, private\n\
      x-ratelimit-reset-until: 55\n\
x-ratelimit-reset-timestamp: 1768192440\n\
x-ratelimit-limit: 120\n\
x-ratelimit-remaining: 118\n",
    readyState: 4,
    response: "",
    responseText: JSON.stringify([
      {
        player_id: 234,
        fair_fight: 6.4,
        last_updated: 1328080860,
        bs_estimate: 234000,
        bs_estimate_human: "234k",
        bss_public: 2340,
        source: "bss",
        premium_insights_available: true,
        distribution: {
          last_updated: 1328080800,
          distribution_human: "STR: 30%, DEF: 40%",
          stats_percentage: {
            strength: 30,
            defense: 40,
          },
        },
      },
    ]),
    responseXML: null,
    status: 200,
    statusText: "",
    finalUrl: "",
    context: {},
  });

  expect(await query_stats("a", [234], success)).toEqual({
    result: new Map([
      [
        234,
        {
          no_data: false,
          player_id: 234,
          fair_fight: 6.4,
          last_updated: 1328080860,
          bs_estimate: 234000,
          bs_estimate_human: "234k",
          bss_public: 2340,
          source: "bss",
          premium_insights_available: true,
          distribution: {
            last_updated: 1328080800,
            distribution_human: "STR: 30%, DEF: 40%",
            stats_percentage: {
              strength: 30,
              speed: undefined,
              defense: 40,
              dexterity: undefined,
            },
          },
          available_estimates: { bss: null, premium: null, spies: null },
          spies: [],
        },
      ],
    ]),
    blank: false,
    limits: {
      rate_limit: 120,
      remaining: 118,
      reset_time: new Date("2026-01-12T04:34:00.000Z"),
      this_minute: 2,
    },
  });
});

test("success carries available_estimates and spies through to FFDataComplete", async () => {
  const success: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: JSON.stringify([
      {
        player_id: 234,
        fair_fight: 6.4,
        last_updated: 1328080860,
        bs_estimate: 234000,
        bs_estimate_human: "234k",
        bss_public: 2340,
        source: "spies",
        premium_insights_available: true,
        distribution: null,
        available_estimates: {
          bss: {
            bss_public: 2340,
            bs_estimate: 200000,
            bs_estimate_human: "200k",
            last_updated: 1328000000,
            fair_fight: 5.0,
          },
          premium: null,
          spies: {
            bs_estimate: 234000,
            bs_estimate_human: "234k",
            last_updated: 1328080860,
            source: "tornstats",
            fair_fight: 6.4,
          },
        },
        spies: [
          {
            strength: 100,
            speed: 200,
            defense: 300,
            dexterity: 400,
            total: 1000,
            last_updated: 1328080860,
            source: "tornstats",
            source_faction_id: 999,
          },
        ],
      },
    ]),
    responseXML: null,
    status: 200,
    statusText: "",
    finalUrl: "",
    context: {},
  });

  const { result } = await query_stats("a", [234], success);
  const data = result.get(234);
  expect(data?.no_data).toBe(false);
  if (data?.no_data === false) {
    expect(data.available_estimates.spies).toEqual({
      bs_estimate: 234000,
      bs_estimate_human: "234k",
      last_updated: 1328080860,
      source: "tornstats",
      fair_fight: 6.4,
    });
    expect(data.available_estimates.premium).toBeNull();
    expect(data.spies).toEqual([
      {
        strength: 100,
        speed: 200,
        defense: 300,
        dexterity: 400,
        total: 1000,
        last_updated: 1328080860,
        source: "tornstats",
        source_faction_id: 999,
      },
    ]);
  }
});

test("make_flights_batch_url generates proper url", () => {
  expect(make_flights_batch_url("test-key", [12345, 67890])).toEqual(
    "https://ffscouter.com/api/v1/player-flights/batch?key=test-key&targets=12345%2C67890",
  );
});

test("query_flights_batch success maps each player to its current trip", async () => {
  const japan = {
    takeoff_time: 1710000000,
    status_description: "Traveling to Japan",
    earliest_arrival_time: 1710007200,
    latest_arrival_time: 1710010800,
    travel_method: "Airline",
    book_likely_being_used: true,
  };
  const mockResponse = {
    flights: [
      { player_id: 12345, current: japan },
      { player_id: 67890, current: null },
    ],
  };

  const success: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders:
      "x-ratelimit-reset-timestamp: 1768192440\n\
x-ratelimit-limit: 100\n\
x-ratelimit-remaining: 99\n",
    readyState: 4,
    response: "",
    responseText: JSON.stringify(mockResponse),
    responseXML: null,
    status: 200,
    statusText: "",
    finalUrl: "",
    context: {},
  });

  expect(
    await query_flights_batch("test-key", [12345, 67890], success),
  ).toEqual({
    result: new Map([
      [12345, japan],
      [67890, null],
    ]),
    blank: false,
    limits: {
      rate_limit: 100,
      remaining: 99,
      reset_time: new Date("2026-01-12T04:34:00.000Z"),
      this_minute: 1,
    },
  });
  expect(success).toHaveBeenCalledWith({
    method: "GET",
    url: make_flights_batch_url("test-key", [12345, 67890]),
  });
});

test("query_flights_batch empty response", async () => {
  const empty: typeof gmRequest = vi.fn().mockResolvedValue(null);
  expect(await query_flights_batch("test-key", [12345], empty)).toEqual({
    blank: true,
  });
});

test("query_flights_batch handle errors", async () => {
  const error400: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: "error",
    responseXML: null,
    status: 400,
    statusText: "status error",
    finalUrl: "",
    context: {},
  });

  await expect(
    query_flights_batch("test-key", [12345], error400),
  ).rejects.toThrow(
    new FFApiError(
      "API request failed. Couldn't parse response. HTTP status code: 400",
    ),
  );

  const error_rate_limit: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: JSON.stringify({
      code: 20,
      error:
        "Rate limit exceeded. Maximum 100 requests per minute per account.",
      retry_after_seconds: 45,
    }),
    responseXML: null,
    status: 429,
    statusText: "Too Many Requests",
    finalUrl: "",
    context: {},
  });

  await expect(
    query_flights_batch("test-key", [12345], error_rate_limit),
  ).rejects.toThrow(
    new FFApiError(
      "API request failed. Error: Rate limit exceeded. Maximum 100 requests per minute per account.; Code: 20",
      {
        ff_api_error: {
          code: 20,
          error:
            "Rate limit exceeded. Maximum 100 requests per minute per account.",
          retry_after_seconds: 45,
        } as any,
      },
    ),
  );

  const malformed: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: JSON.stringify({ unexpected: true }),
    responseXML: null,
    status: 200,
    statusText: "",
    finalUrl: "",
    context: {},
  });

  await expect(
    query_flights_batch("test-key", [12345], malformed),
  ).rejects.toThrow(
    new FFApiError("API request failed. HTTP status code: 200"),
  );
});

test("query_targets success with parameters", async () => {
  const mockTargetsResponse = {
    parameters: {
      key: "test-key",
      preset: null,
      minlevel: 20,
      maxlevel: 50,
      inactiveonly: 1,
      minff: 1.5,
      maxff: 2.5,
      limit: 25,
      factionless: 1,
      generated_at: 1640995200,
    },
    targets: [
      {
        player_id: 12345,
        name: "PlayerName",
        level: 25,
        fair_fight: 1.8,
        bss_public: 50000,
        bss_public_timestamp: 1640995000,
        bs_estimate: 6750000,
        bs_estimate_human: "6.75m",
        last_action: 1640994000,
        source: "bss",
      },
    ],
  };

  const success: typeof gmRequest = vi.fn().mockImplementation((options) => {
    const url = new URL(options.url);
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(url.searchParams.get("minlevel")).toBe("20");
    expect(url.searchParams.get("maxlevel")).toBe("50");
    expect(url.searchParams.get("minff")).toBe("1.5");
    expect(url.searchParams.get("maxff")).toBe("2.5");
    expect(url.searchParams.get("inactiveonly")).toBe("1");
    expect(url.searchParams.get("factionless")).toBe("1");
    expect(url.searchParams.get("limit")).toBe("25");

    return Promise.resolve({
      responseHeaders: "",
      readyState: 4,
      response: "",
      responseText: JSON.stringify(mockTargetsResponse),
      responseXML: null,
      status: 200,
      statusText: "OK",
      finalUrl: "",
      context: {},
    });
  });

  const result = await query_targets(
    "test-key",
    {
      minlevel: 20,
      maxlevel: 50,
      minff: 1.5,
      maxff: 2.5,
      inactiveonly: 1,
      factionless: 1,
      limit: 25,
    },
    success,
  );

  expect(result).toEqual(mockTargetsResponse);
});

test("query_targets empty response error", async () => {
  const empty: typeof gmRequest = vi.fn().mockResolvedValue(null);
  await expect(query_targets("test-key", {}, empty)).rejects.toThrow(
    "Empty response from get-targets",
  );
});

test("query_targets HTTP error response", async () => {
  const error400: typeof gmRequest = vi.fn().mockResolvedValue({
    responseHeaders: "",
    readyState: 4,
    response: "",
    responseText: JSON.stringify({ error: "Invalid preset" }),
    responseXML: null,
    status: 400,
    statusText: "Bad Request",
    finalUrl: "",
    context: {},
  });

  await expect(query_targets("test-key", {}, error400)).rejects.toThrow(
    "Invalid preset",
  );
});

test("query_bounty_seller_board success includes faction target and rate limits", async () => {
  const success: typeof gmRequest = vi.fn().mockImplementation((options) => {
    expect(options.method).toBe("GET");
    expect(options.url).toBe(
      "https://ffscouter.com/api/v1/bounties/seller/board?key=test-key",
    );
    return Promise.resolve(
      bounty_mock_response(200, SELLER_BOARD_RESPONSE, RATE_LIMIT_HEADERS),
    );
  });

  const resp = await query_bounty_seller_board("test-key", success);
  expect(resp).toEqual({
    result: SELLER_BOARD_RESPONSE,
    blank: false,
    limits: PARSED_RATE_LIMITS,
  });
  if (!resp.blank) {
    const faction = resp.result.board.targets[1];
    expect(faction?.target_faction_id).toBe(6731);
    expect(faction?.members).toHaveLength(3);
  }
});

test("query_bounty_seller_board blank response", async () => {
  const empty: typeof gmRequest = vi.fn().mockResolvedValue(null);
  expect(await query_bounty_seller_board("test-key", empty)).toEqual({
    blank: true,
  });
});

test("query_bounty_seller_board surfaces consent-required (403 code 86)", async () => {
  const consent: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(403, ERROR_CONSENT_REQUIRED));

  const err = await query_bounty_seller_board("test-key", consent).then(
    () => null,
    (e) => e as FFApiError,
  );
  expect(err).toBeInstanceOf(FFApiError);
  expect(err?.ff_api_error).toEqual(ERROR_CONSENT_REQUIRED);
  expect(err?.ff_http_status).toBe(403);
});

test("query_bounty_seller_board surfaces unregistered key (401 code 6)", async () => {
  const unregistered: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(401, ERROR_INVALID_KEY));

  const err = await query_bounty_seller_board("test-key", unregistered).then(
    () => null,
    (e) => e as FFApiError,
  );
  expect(err).toBeInstanceOf(FFApiError);
  expect(err?.ff_api_error).toEqual(ERROR_INVALID_KEY);
});

test("query_bounty_seller_board surfaces rate limit with retry_after_seconds (429 code 21)", async () => {
  const throttled: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(429, ERROR_RATE_LIMITED));

  const err = await query_bounty_seller_board("test-key", throttled).then(
    () => null,
    (e) => e as FFApiError,
  );
  expect(err).toBeInstanceOf(FFApiError);
  expect(err?.ff_api_error?.code).toBe(21);
  expect(err?.ff_api_error?.retry_after_seconds).toBe(12);
  expect(err?.ff_http_status).toBe(429);
});

test("accept_bounty_seller_policy posts explicit consent boolean", async () => {
  const success: typeof gmRequest = vi.fn().mockImplementation((options) => {
    expect(options.method).toBe("POST");
    expect(options.url).toBe(
      "https://ffscouter.com/api/v1/bounties/seller/policy/accept",
    );
    expect(options.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(options.data)).toEqual({
      key: "test-key",
      i_have_read_rules_and_data_policy: true,
    });
    return Promise.resolve(
      bounty_mock_response(200, POLICY_ACCEPT_RESPONSE, RATE_LIMIT_HEADERS),
    );
  });

  expect(await accept_bounty_seller_policy("test-key", true, success)).toEqual({
    result: POLICY_ACCEPT_RESPONSE,
    blank: false,
    limits: PARSED_RATE_LIMITS,
  });
});

test("accept_bounty_seller_policy surfaces unregistered key (401 code 6)", async () => {
  const unregistered: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(401, ERROR_INVALID_KEY));

  const err = await accept_bounty_seller_policy(
    "test-key",
    true,
    unregistered,
  ).then(
    () => null,
    (e) => e as FFApiError,
  );
  expect(err).toBeInstanceOf(FFApiError);
  expect(err?.ff_api_error).toEqual(ERROR_INVALID_KEY);
});

test("submit_bounty_seller_claim posts player target with referrer and no monitoring_started_at", async () => {
  const created: typeof gmRequest = vi.fn().mockImplementation((options) => {
    expect(options.method).toBe("POST");
    expect(options.url).toBe(
      "https://ffscouter.com/api/v1/bounties/seller/claims",
    );
    const body = JSON.parse(options.data);
    expect(body).toEqual({
      key: "test-key",
      target_player_id: 267456763,
      referrer_player_id: 1844049,
    });
    expect(body).not.toHaveProperty("monitoring_started_at");
    expect(body).not.toHaveProperty("target_faction_id");
    return Promise.resolve(
      bounty_mock_response(201, CLAIM_CREATE_RESPONSE, RATE_LIMIT_HEADERS),
    );
  });

  expect(
    await submit_bounty_seller_claim(
      "test-key",
      { target_player_id: 267456763 },
      1844049,
      created,
    ),
  ).toEqual({
    result: CLAIM_CREATE_RESPONSE,
    blank: false,
    limits: PARSED_RATE_LIMITS,
  });
});

test("submit_bounty_seller_claim posts faction target and accepts 200 reuse", async () => {
  const reused: typeof gmRequest = vi.fn().mockImplementation((options) => {
    const body = JSON.parse(options.data);
    expect(body).toEqual({
      key: "test-key",
      target_faction_id: 6731,
      referrer_player_id: 1844049,
    });
    expect(body).not.toHaveProperty("target_player_id");
    expect(body).not.toHaveProperty("monitoring_started_at");
    return Promise.resolve(
      bounty_mock_response(200, FACTION_CLAIM_CREATE_RESPONSE),
    );
  });

  expect(
    await submit_bounty_seller_claim(
      "test-key",
      { target_faction_id: 6731 },
      1844049,
      reused,
    ),
  ).toEqual({
    result: FACTION_CLAIM_CREATE_RESPONSE,
    blank: false,
    limits: undefined,
  });
});

test("submit_bounty_seller_claim defaults referrer_player_id to the script author", async () => {
  const created: typeof gmRequest = vi.fn().mockImplementation((options) => {
    expect(JSON.parse(options.data)).toEqual({
      key: "test-key",
      target_player_id: 267456763,
      referrer_player_id: BOUNTY_REFERRER_PLAYER_ID,
    });
    return Promise.resolve(bounty_mock_response(201, CLAIM_CREATE_RESPONSE));
  });

  await submit_bounty_seller_claim(
    "test-key",
    { target_player_id: 267456763 },
    undefined,
    created,
  );
  expect(BOUNTY_REFERRER_PLAYER_ID).toBe(3354782);
  expect(created).toHaveBeenCalledTimes(1);
});

test("submit_bounty_seller_claim submits without hints when no target is known", async () => {
  const created: typeof gmRequest = vi.fn().mockImplementation((options) => {
    const body = JSON.parse(options.data);
    expect(body).toEqual({
      key: "test-key",
      referrer_player_id: 1844049,
    });
    expect(body).not.toHaveProperty("target_player_id");
    expect(body).not.toHaveProperty("target_faction_id");
    return Promise.resolve(bounty_mock_response(201, CLAIM_CREATE_RESPONSE));
  });

  expect(
    await submit_bounty_seller_claim("test-key", null, 1844049, created),
  ).toEqual({
    result: CLAIM_CREATE_RESPONSE,
    blank: false,
    limits: undefined,
  });
});

test("submit_bounty_seller_claim drops contradictory hints but still submits", async () => {
  const created: typeof gmRequest = vi.fn().mockImplementation((options) => {
    const body = JSON.parse(options.data);
    expect(body).toEqual({
      key: "test-key",
      referrer_player_id: 1844049,
    });
    return Promise.resolve(bounty_mock_response(201, CLAIM_CREATE_RESPONSE));
  });

  expect(
    await submit_bounty_seller_claim(
      "test-key",
      {
        target_player_id: 267456763,
        target_faction_id: 6731,
      } as unknown as BountyClaimTarget,
      1844049,
      created,
    ),
  ).toEqual({
    result: CLAIM_CREATE_RESPONSE,
    blank: false,
    limits: undefined,
  });
  expect(created).toHaveBeenCalledTimes(1);
});

test("submit_bounty_seller_claim surfaces no-open-bounties (409 code 91)", async () => {
  const conflict: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(409, ERROR_NO_OPEN_BOUNTIES));

  const err = await submit_bounty_seller_claim(
    "test-key",
    { target_player_id: 267456763 },
    1844049,
    conflict,
  ).then(
    () => null,
    (e) => e as FFApiError,
  );
  expect(err).toBeInstanceOf(FFApiError);
  expect(err?.ff_api_error).toEqual(ERROR_NO_OPEN_BOUNTIES);
});

test("submit_bounty_seller_claim surfaces key-lacks-attacks-access (400 code 87)", async () => {
  const rejected: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(400, ERROR_TORN_REJECTED_KEY));

  const err = await submit_bounty_seller_claim(
    "test-key",
    { target_player_id: 267456763 },
    1844049,
    rejected,
  ).then(
    () => null,
    (e) => e as FFApiError,
  );
  expect(err).toBeInstanceOf(FFApiError);
  expect(err?.ff_api_error).toEqual(ERROR_TORN_REJECTED_KEY);
});

test("make_od_insurance_plans_url builds a keyless URL on the FFScouter base", () => {
  expect(make_od_insurance_plans_url()).toBe(
    "https://ffscouter.com/api/v1/od-insurance/plans",
  );
});

test("query_od_insurance_plans returns the plans and rate limits", async () => {
  const success: typeof gmRequest = vi.fn().mockImplementation((options) => {
    expect(options.method).toBe("GET");
    expect(options.url).toBe("https://ffscouter.com/api/v1/od-insurance/plans");
    return Promise.resolve(
      bounty_mock_response(200, PLANS_RESPONSE, RATE_LIMIT_HEADERS),
    );
  });

  expect(await query_od_insurance_plans(success)).toEqual({
    result: PLANS_RESPONSE,
    blank: false,
    limits: PARSED_RATE_LIMITS,
  });
});

test("query_od_insurance_plans keeps plans with a null recipient", async () => {
  const body = {
    manager_player_id: null,
    manager_name: null,
    plans: [UNPAYABLE_PLAN],
  };
  const requester: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(200, body));

  const resp = await query_od_insurance_plans(requester);
  expect(resp).toEqual({ result: body, blank: false, limits: undefined });
});

test.each([
  ["a missing name", { name: undefined }],
  ["a missing plan_key", { plan_key: undefined }],
  ["a string quantity", { xanax_quantity: "1" }],
  ["a missing payout", { overdose_payout_xanax: undefined }],
  ["a missing duration", { duration_seconds: undefined }],
  ["no payment", { payment: null }],
  ["no covered_item", { covered_item: undefined }],
  ["a null covered_item", { covered_item: null }],
  [
    "a string covered item ID",
    { covered_item: { item_id: "197", name: "Ecstasy" } },
  ],
  ["an empty message", { payment: { ...ECSTASY_PLAN.payment, message: "" } }],
  [
    "a string recipient ID",
    { payment: { ...ECSTASY_PLAN.payment, recipient_player_id: "700001" } },
  ],
])("query_od_insurance_plans drops a plan with %s", async (_label, change) => {
  const body = {
    ...PLANS_RESPONSE,
    plans: [{ ...ECSTASY_PLAN, ...change }, PLANS_RESPONSE.plans[1]],
  };
  const requester: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(200, body));

  const resp = await query_od_insurance_plans(requester);
  expect(resp.blank).toBe(false);
  if (!resp.blank) {
    expect(resp.result.plans).toEqual([PLANS_RESPONSE.plans[1]]);
  }
});

test("query_od_insurance_plans keeps a plan whose covered item is not set yet", async () => {
  const unset = {
    ...ECSTASY_PLAN,
    covered_item: { item_id: null, name: null },
  };
  const body = { ...PLANS_RESPONSE, plans: [unset] };
  const requester: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(200, body));

  const resp = await query_od_insurance_plans(requester);
  expect(resp).toEqual({ result: body, blank: false, limits: undefined });
});

test("query_od_insurance_plans fails when the plans list is missing", async () => {
  const requester: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(200, { manager_name: "x" }));

  await expect(query_od_insurance_plans(requester)).rejects.toBeInstanceOf(
    FFApiError,
  );
});

test("query_od_insurance_plans blank response", async () => {
  const empty: typeof gmRequest = vi.fn().mockResolvedValue(null);
  expect(await query_od_insurance_plans(empty)).toEqual({ blank: true });
});

test("query_od_insurance_plans surfaces the rate limit (429 code 21)", async () => {
  const throttled: typeof gmRequest = vi
    .fn()
    .mockResolvedValue(bounty_mock_response(429, ERROR_RATE_LIMITED));

  const err = await query_od_insurance_plans(throttled).then(
    () => null,
    (e) => e as FFApiError,
  );
  expect(err).toBeInstanceOf(FFApiError);
  expect(err?.ff_api_error?.code).toBe(21);
  expect(err?.ff_http_status).toBe(429);
});

// A query_stats or query_targets response with the rate-limit headers and a
// raw body.
const raw_response = (status: number, responseText: string) => ({
  ...bounty_mock_response(status, null, RATE_LIMIT_HEADERS),
  responseText,
});
const respond = (status: number, responseText: string): typeof gmRequest =>
  vi.fn().mockResolvedValue(raw_response(status, responseText));

test.each(["{}", '{"detail":"x"}', '"x"', "5", "true"])(
  "query_stats rejects a 200 body that is not an array, %s, with an FFApiError",
  async (body) => {
    const outcome = query_stats("a", [1], respond(200, body));
    await expect(outcome).rejects.toBeInstanceOf(FFApiError);
    await expect(outcome).rejects.toMatchObject({
      ff_api_limits: PARSED_RATE_LIMITS,
    });
  },
);

test("query_stats reads a record with a field of the wrong type as no data", async () => {
  const good = generate_test_ff_data(1);
  const bad = { ...generate_test_ff_data(2), fair_fight: "abc" };
  const resp = await query_stats(
    "a",
    [1, 2],
    respond(200, JSON.stringify([good, bad])),
  );
  expect(resp.result.get(1)).toEqual(good);
  expect(resp.result.get(2)).toEqual({ no_data: true, player_id: 2 });
});

test("query_stats falls back for optional fields of the wrong type", async () => {
  const record = {
    ...generate_test_ff_data(1),
    premium_insights_available: "yes",
    available_estimates: 5,
    spies: {},
    distribution: "x",
  };
  const resp = await query_stats(
    "a",
    [1],
    respond(200, JSON.stringify([record])),
  );
  expect(resp.result.get(1)).toMatchObject({
    no_data: false,
    premium_insights_available: false,
    available_estimates: { bss: null, premium: null, spies: null },
    spies: [],
    distribution: undefined,
  });
});

test("query_stats reads an unknown source as bss", async () => {
  const record = { ...generate_test_ff_data(1), source: "future" };
  const resp = await query_stats(
    "a",
    [1],
    respond(200, JSON.stringify([record])),
  );
  expect(resp.result.get(1)).toMatchObject({ no_data: false, source: "bss" });
});

test("query_stats ignores records for IDs that were not requested", async () => {
  const body = JSON.stringify([
    generate_test_ff_data(2),
    { ...generate_test_ff_data(1), player_id: {} },
    { ...generate_test_ff_data(1), player_id: [1] },
    // A string ID is the wrong type, also when it names a requested ID.
    { ...generate_test_ff_data(1), player_id: "1" },
  ]);
  const resp = await query_stats("a", [1], respond(200, body));
  expect([...resp.result.keys()]).toEqual([1]);
  expect(resp.result.get(1)).toEqual({ no_data: true, player_id: 1 });
});

test.each(["null", "<html>busy</html>", '"x"', "5"])(
  "query_targets rejects a 200 body of %s with a plain Error",
  async (body) => {
    const outcome = query_targets("test-key", {}, respond(200, body));
    await expect(outcome).rejects.toThrow(
      "Unexpected response from get-targets",
    );
  },
);
