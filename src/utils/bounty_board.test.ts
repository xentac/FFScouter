// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { make_clock } from "../tests/clock";
import {
  CLAIM_CREATE_RESPONSE,
  ERROR_CONSENT_REQUIRED,
  ERROR_NO_OPEN_BOUNTIES,
  SELLER_BOARD_RESPONSE,
} from "./__fixtures__/bounty_board";
import {
  FFApiError,
  type query_bounty_seller_board,
  type submit_bounty_seller_claim,
} from "./api";
import {
  BOUNTY_BOARD_EXPIRY_MS,
  BOUNTY_BOARD_FRESHNESS_FLOOR_MS,
  BountyBoardCache,
} from "./bounty_board";
import { FFCache } from "./ffcache";
import { FFConfig } from "./ffconfig";
import { DB_NAME } from "./ffscouter";

const TEST_PREFIX = "ffscouter-bounty-test.";

// A fresh IndexedDB per test, so no test sees another's board or failure.
let db_counter = 0;
let test_db = "";

// The caches read this clock. A test moves time with advance().
const clock = make_clock(0);
const { now, advance } = clock;

beforeEach(() => {
  clock.set(new Date("2026-02-02T00:00:00Z").getTime());
  localStorage.clear();
  test_db = `ffscouter-bounty-test-${db_counter++}`;
});

afterEach(async () => {
  await new FFCache(test_db).delete_db();
});

// A fresh cache instance with its own FFConfig/FFCache objects over the same
// IndexedDB, simulating a new page load.
const make_page_load = (query: typeof query_bounty_seller_board) => {
  const config = new FFConfig(TEST_PREFIX);
  return new BountyBoardCache(config, {
    cache: new FFCache(test_db, { now }),
    query,
    now,
  });
};

const set_key = () => {
  new FFConfig(TEST_PREFIX).key = "test-key";
};

test("get_board fetches with the configured key and returns the board", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const cache = make_page_load(query);

  expect(await cache.get_board()).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledExactlyOnceWith("test-key");
});

test("at most one fetch per freshness window across simulated page loads", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });

  await make_page_load(query).get_board();
  expect(query).toHaveBeenCalledTimes(1);

  // Second and third page loads inside the freshness window read storage only
  advance(BOUNTY_BOARD_FRESHNESS_FLOOR_MS - 1000);
  expect(await make_page_load(query).get_board()).toEqual(
    SELLER_BOARD_RESPONSE,
  );
  expect(await make_page_load(query).get_board()).toEqual(
    SELLER_BOARD_RESPONSE,
  );
  expect(query).toHaveBeenCalledTimes(1);

  // Crossing the freshness floor allows exactly one more fetch
  advance(2000);
  await make_page_load(query).get_board();
  expect(query).toHaveBeenCalledTimes(2);
});

test("the default cache reads the same clock as the board cache", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  // No cache passed. The clock is in 2026-02, before the real clock, so a
  // cache on the real clock would see the stored board as expired.
  const cache = new BountyBoardCache(new FFConfig(TEST_PREFIX), {
    query,
    now,
  });
  try {
    await cache.get_board();
    advance(BOUNTY_BOARD_FRESHNESS_FLOOR_MS - 1000);
    // A new instance has no in-flight lookup, so it must read the stored row.
    await new BountyBoardCache(new FFConfig(TEST_PREFIX), {
      query,
      now,
    }).get_board();
    expect(query).toHaveBeenCalledTimes(1);
  } finally {
    await new FFCache(DB_NAME).delete_db();
  }
});

test("concurrent get_board calls share one in-flight fetch", async () => {
  set_key();
  let resolve_fetch!: (v: unknown) => void;
  const query = vi.fn().mockReturnValue(
    new Promise((res) => {
      resolve_fetch = res;
    }),
  );
  const cache = make_page_load(query);

  const first = cache.get_board();
  const second = cache.get_board();
  resolve_fetch({ result: SELLER_BOARD_RESPONSE, blank: false });

  expect(await first).toEqual(SELLER_BOARD_RESPONSE);
  expect(await second).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(1);
});

test("get_board propagates fetch errors and does not poison the cache", async () => {
  set_key();
  const error = new Error("boom");
  const query = vi
    .fn()
    .mockRejectedValueOnce(error)
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const cache = make_page_load(query);

  await expect(cache.get_board()).rejects.toThrow("boom");
  // Once the failure's retry window passes, the next call fetches again
  advance(31_000);
  expect(await cache.get_board()).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(2);
});

test("get_board treats a blank (PDA empty) response as an error", async () => {
  set_key();
  const query = vi.fn().mockResolvedValue({ blank: true });
  const cache = make_page_load(query);

  await expect(cache.get_board()).rejects.toThrow();
});

test("get_board without a configured key throws without fetching", async () => {
  const query = vi.fn();
  const cache = make_page_load(query as never);

  await expect(cache.get_board()).rejects.toThrow();
  expect(query).not.toHaveBeenCalled();
});

test("refresh warms the cache and swallows errors", async () => {
  set_key();
  const query = vi
    .fn()
    .mockRejectedValueOnce(new Error("boom"))
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const cache = make_page_load(query);

  // A failing refresh resolves rather than rejecting
  await expect(cache.refresh()).resolves.toBeUndefined();

  // Past the failure's retry window, refresh fetches for real
  advance(31_000);
  await cache.refresh();
  expect(query).toHaveBeenCalledTimes(2);
  // The warmed cache serves a later page load without another fetch
  expect(await make_page_load(query).get_board()).toEqual(
    SELLER_BOARD_RESPONSE,
  );
  expect(query).toHaveBeenCalledTimes(2);
});

const consent_error = () =>
  new FFApiError(
    `API request failed. Error: ${ERROR_CONSENT_REQUIRED.error}; Code: 86`,
    { ff_api_error: ERROR_CONSENT_REQUIRED, ff_http_status: 403 },
  );

const server_error = (status: number) =>
  new FFApiError(`API request failed. HTTP status code: ${status}`, {
    ff_http_status: status,
  });

// Resolve to the thrown error (or the board) so tests can assert without
// try/catch noise.
const consult = (query: typeof query_bounty_seller_board) =>
  make_page_load(query)
    .get_board()
    .then(
      (board) => board,
      (err) => err,
    );

test("a coded 4xx failure is remembered for the floor across page loads", async () => {
  set_key();
  const query = vi.fn().mockRejectedValue(consent_error());

  const first = await consult(query);
  expect(first).toBeInstanceOf(FFApiError);
  expect(query).toHaveBeenCalledTimes(1);

  // Within the floor, every consult — including a new page load — gets the
  // remembered error, still carrying the code the consent UI branches on
  advance(59_000);
  const remembered = await consult(query);
  expect(remembered).toBeInstanceOf(FFApiError);
  expect((remembered as FFApiError).ff_api_error).toEqual(
    ERROR_CONSENT_REQUIRED,
  );
  expect(query).toHaveBeenCalledTimes(1);

  // After the floor, exactly one real fetch happens
  advance(2_000);
  await consult(query);
  expect(query).toHaveBeenCalledTimes(2);
});

test("clear_failure drops the remembered failure so the next get_board fetches", async () => {
  set_key();
  const query = vi
    .fn()
    .mockRejectedValueOnce(consent_error())
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });

  const first = await consult(query);
  expect(first).toBeInstanceOf(FFApiError);
  expect(query).toHaveBeenCalledTimes(1);

  // Still inside the retry window: without clearing, this would rethrow
  // the remembered code-86 without fetching.
  advance(1_000);
  await make_page_load(query).clear_failure();

  expect(await consult(query)).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(2);
});

test("a 429 failure honors retry_after_seconds when longer than the floor", async () => {
  set_key();
  const query = vi
    .fn()
    .mockRejectedValueOnce(
      new FFApiError("API request failed. Error: throttled; Code: 21", {
        ff_api_error: {
          code: 21,
          error: "Rate limit exceeded. Please retry shortly.",
          retry_after_seconds: 120,
        },
        ff_http_status: 429,
      }),
    )
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });

  await consult(query);
  advance(119_000);
  const remembered = await consult(query);
  expect((remembered as FFApiError).ff_api_error?.code).toBe(21);
  expect(query).toHaveBeenCalledTimes(1);

  advance(2_000);
  expect(await consult(query)).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(2);
});

test("transient failures back off exponentially from 30s", async () => {
  set_key();
  const query = vi
    .fn()
    .mockImplementation(() => Promise.reject(server_error(502)));

  await consult(query); // failure 1 → retry in 30s
  expect(query).toHaveBeenCalledTimes(1);

  advance(29_000);
  await consult(query); // blocked
  expect(query).toHaveBeenCalledTimes(1);

  advance(2_000);
  await consult(query); // failure 2 → retry in 60s
  expect(query).toHaveBeenCalledTimes(2);

  advance(59_000);
  await consult(query); // blocked
  expect(query).toHaveBeenCalledTimes(2);

  advance(2_000);
  await consult(query); // failure 3 → retry in 120s
  expect(query).toHaveBeenCalledTimes(3);

  advance(119_000);
  await consult(query); // blocked
  expect(query).toHaveBeenCalledTimes(3);
});

test("transient backoff is capped at 8 minutes", async () => {
  set_key();
  const query = vi
    .fn()
    .mockImplementation(() => Promise.reject(server_error(503)));

  // Drive the counter well past where the cap kicks in
  for (let i = 0; i < 8; i++) {
    await consult(query);
    advance(9 * 60_000);
  }
  await consult(query); // 9th failure → capped window
  expect(query).toHaveBeenCalledTimes(9);

  advance(8 * 60_000 - 1_000);
  await consult(query); // blocked within the cap
  expect(query).toHaveBeenCalledTimes(9);

  advance(2_000);
  await consult(query);
  expect(query).toHaveBeenCalledTimes(10);
});

test("a blank (PDA empty) response is a transient failure with backoff", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValueOnce({ blank: true })
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });

  await expect(make_page_load(query).get_board()).rejects.toThrow(
    /Empty bounty board/,
  );
  await expect(make_page_load(query).get_board()).rejects.toThrow(
    /Empty bounty board/,
  );
  expect(query).toHaveBeenCalledTimes(1);

  advance(31_000);
  expect(await consult(query)).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(2);
});

test("a success clears the failure record and resets the backoff", async () => {
  set_key();
  const query = vi
    .fn()
    .mockRejectedValueOnce(server_error(500))
    .mockRejectedValueOnce(server_error(500))
    .mockResolvedValueOnce({ result: SELLER_BOARD_RESPONSE, blank: false })
    .mockRejectedValueOnce(server_error(500))
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });

  await consult(query); // failure 1 (30s)
  advance(31_000);
  await consult(query); // failure 2 (60s)
  advance(61_000);
  expect(await consult(query)).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(3);

  // After the freshness floor, the next failure starts a fresh 30s window
  // instead of continuing the earlier progression
  advance(61_000);
  await consult(query); // failure, count restarts at 1
  expect(query).toHaveBeenCalledTimes(4);
  advance(29_000);
  await consult(query); // blocked
  expect(query).toHaveBeenCalledTimes(4);
  advance(2_000);
  expect(await consult(query)).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(5);
});

test("a coded failure does not inherit the transient backoff count", async () => {
  set_key();
  const query = vi
    .fn()
    .mockRejectedValueOnce(server_error(502))
    .mockRejectedValueOnce(server_error(502))
    .mockRejectedValueOnce(consent_error())
    .mockRejectedValueOnce(server_error(502))
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });

  await consult(query); // transient 1 (30s)
  advance(31_000);
  await consult(query); // transient 2 (60s)
  advance(61_000);
  await consult(query); // coded → flat 60s window
  expect(query).toHaveBeenCalledTimes(3);

  // 61s later the coded window has passed; a continued transient progression
  // (120s) would still be blocked here
  advance(61_000);
  await consult(query); // transient again, count restarted → 30s
  expect(query).toHaveBeenCalledTimes(4);
  advance(31_000);
  expect(await consult(query)).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(5);
});

test("the board is stored with an expiry, the failure past its retry window", async () => {
  set_key();
  const query = vi
    .fn()
    .mockRejectedValueOnce(server_error(502))
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const store = new FFCache(test_db, { now });

  await consult(query); // transient failure 1 → retry in 30s
  const failure = await store.get_bounty_board("failure");
  // Kept an hour past next_retry_at so the next failure can escalate from
  // its count.
  expect(failure?.expiry).toBe(now() + 30_000 + 60 * 60_000);

  advance(31_000);
  await consult(query);
  expect(await store.get_bounty_board("failure")).toBeNull();
  const board = await store.get_bounty_board("board");
  expect(board?.expiry).toBe(now() + BOUNTY_BOARD_EXPIRY_MS);

  // Past the expiry the row is gone, not just stale
  advance(BOUNTY_BOARD_EXPIRY_MS);
  expect(await store.get_bounty_board("board")).toBeNull();
});

test("an IndexedDB fault is a cache miss, not a board failure", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const broken = new FFCache(test_db, { now });
  broken.get_bounty_board = vi.fn().mockRejectedValue(new Error("idb down"));
  broken.put_bounty_board = vi.fn().mockRejectedValue(new Error("idb down"));
  broken.delete_bounty_board = vi.fn().mockRejectedValue(new Error("idb down"));
  const cache = new BountyBoardCache(new FFConfig(TEST_PREFIX), {
    cache: broken,
    query,
    now,
  });

  expect(await cache.get_board()).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(1);
});

test("the missing-key error is not cached as a failure", async () => {
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const cache = make_page_load(query);

  await expect(cache.get_board()).rejects.toThrow();
  expect(query).not.toHaveBeenCalled();

  // Configuring a key makes the very next consult fetch — no backoff window
  set_key();
  expect(await cache.get_board()).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(1);
});

const make_page_load_with_submit = (
  query: typeof query_bounty_seller_board,
  submit: typeof submit_bounty_seller_claim,
) => {
  const config = new FFConfig(TEST_PREFIX);
  return new BountyBoardCache(config, {
    cache: new FFCache(test_db, { now }),
    query,
    submit,
    now,
  });
};

test("submit_claim folds the response claims into the cached board", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const submit = vi
    .fn()
    .mockResolvedValue({ result: CLAIM_CREATE_RESPONSE, blank: false });
  const cache = make_page_load_with_submit(query, submit);

  await cache.get_board();
  expect(await cache.submit_claim({ target_player_id: 267456763 })).toEqual(
    CLAIM_CREATE_RESPONSE,
  );
  expect(submit).toHaveBeenCalledExactlyOnceWith(
    "test-key",
    { target_player_id: 267456763 },
    undefined,
  );

  // A later page load inside the freshness window serves the merged state
  // with no extra fetch: fresh claims, unchanged board
  const board = await make_page_load(query).get_board();
  expect(board.claims).toEqual(CLAIM_CREATE_RESPONSE.claims);
  expect(board.board).toEqual(SELLER_BOARD_RESPONSE.board);
  expect(query).toHaveBeenCalledTimes(1);
});

test("submit_claim does not extend the board freshness window", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const submit = vi
    .fn()
    .mockResolvedValue({ result: CLAIM_CREATE_RESPONSE, blank: false });
  const cache = make_page_load_with_submit(query, submit);

  await cache.get_board();
  advance(45_000);
  await cache.submit_claim({ target_player_id: 267456763 });

  // 61s after the board fetch (16s after the claim) the board is stale
  advance(16_000);
  await cache.get_board();
  expect(query).toHaveBeenCalledTimes(2);
});

// #108: the claim read the stale board, the lookup wrote the new one, and
// the claim then wrote the stale board back over it.
test("a claim during a board fetch does not write the stale board back", async () => {
  set_key();
  const newer = {
    ...SELLER_BOARD_RESPONSE,
    board: { ...SELLER_BOARD_RESPONSE.board, generated_at: 1770009999 },
  };
  const store = new FFCache(test_db, { now });

  // The claim POST answers once the board request is open, and the board
  // request answers once the claim has started to read the stored board.
  let query_called = () => {};
  const query_open = new Promise<void>((resolve) => {
    query_called = resolve;
  });
  let claim_read_started = () => {};
  const claim_reading = new Promise<void>((resolve) => {
    claim_read_started = resolve;
  });
  const read = store.get_bounty_board;
  let board_reads = 0;
  store.get_bounty_board = <T>(key: string) => {
    // Read 1 stores the first board, read 2 is the second lookup, read 3 is the
    // claim.
    if (key === "board" && ++board_reads === 3) claim_read_started();
    return read<T>(key);
  };
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false })
    .mockResolvedValueOnce({ result: SELLER_BOARD_RESPONSE, blank: false })
    .mockImplementationOnce(async () => {
      query_called();
      await claim_reading;
      return { result: newer, blank: false };
    });
  const submit = vi.fn(async () => {
    await query_open;
    return { result: CLAIM_CREATE_RESPONSE, blank: false };
  });
  const make_page = () =>
    new BountyBoardCache(new FFConfig(TEST_PREFIX), {
      cache: store,
      query,
      submit: submit as never,
      now,
    });

  await make_page().get_board();
  advance(BOUNTY_BOARD_FRESHNESS_FLOOR_MS);
  const page = make_page();
  await Promise.all([page.get_board(), page.submit_claim()]);
  expect(query).toHaveBeenCalledTimes(2);

  // A new page inside the floor of the second fetch serves the newer board
  // with no request.
  const board = await make_page().get_board();
  expect(query).toHaveBeenCalledTimes(2);
  expect(board.board).toEqual(newer.board);
});

test("submit_claim without a cached board records nothing", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const submit = vi
    .fn()
    .mockResolvedValue({ result: CLAIM_CREATE_RESPONSE, blank: false });
  const cache = make_page_load_with_submit(query, submit);

  expect(await cache.submit_claim({ target_faction_id: 6731 })).toEqual(
    CLAIM_CREATE_RESPONSE,
  );
  // The next board consult still needs a real fetch
  expect(await cache.get_board()).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(1);
});

test("submit_claim posts despite a remembered board failure and clears it on success", async () => {
  set_key();
  const query = vi
    .fn()
    .mockRejectedValueOnce(consent_error())
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const submit = vi
    .fn()
    .mockResolvedValue({ result: CLAIM_CREATE_RESPONSE, blank: false });
  const cache = make_page_load_with_submit(query, submit);

  await expect(cache.get_board()).rejects.toThrow();
  // The claim POST is authoritative — it goes out even inside the board's
  // retry window
  expect(await cache.submit_claim({ target_player_id: 267456763 })).toEqual(
    CLAIM_CREATE_RESPONSE,
  );
  // Its success disproves the remembered failure: the board refetches
  // immediately instead of waiting out the window
  expect(await cache.get_board()).toEqual(SELLER_BOARD_RESPONSE);
  expect(query).toHaveBeenCalledTimes(2);
});

test("a failed submit_claim leaves the cached board and retry state untouched", async () => {
  set_key();
  const query = vi
    .fn()
    .mockResolvedValue({ result: SELLER_BOARD_RESPONSE, blank: false });
  const submit = vi
    .fn()
    .mockRejectedValue(
      new FFApiError(
        "API request failed. Error: No open bounties available.; Code: 91",
        { ff_api_error: ERROR_NO_OPEN_BOUNTIES, ff_http_status: 409 },
      ),
    );
  const cache = make_page_load_with_submit(query, submit);

  await cache.get_board();
  await expect(
    cache.submit_claim({ target_player_id: 267456763 }),
  ).rejects.toThrow(/Code: 91/);

  // Cached board still served untouched, and no board backoff window exists
  expect((await cache.get_board()).claims).toEqual(
    SELLER_BOARD_RESPONSE.claims,
  );
  expect(query).toHaveBeenCalledTimes(1);
  advance(61_000);
  await cache.get_board();
  expect(query).toHaveBeenCalledTimes(2);
});

test("submit_claim treats a blank (PDA empty) response as an error", async () => {
  set_key();
  const submit = vi.fn().mockResolvedValue({ blank: true });
  const cache = make_page_load_with_submit(vi.fn() as never, submit);

  await expect(cache.submit_claim({ target_player_id: 1 })).rejects.toThrow(
    /Empty/,
  );
});

test("submit_claim without a configured key throws without posting", async () => {
  const submit = vi.fn();
  const cache = make_page_load_with_submit(vi.fn() as never, submit as never);

  await expect(cache.submit_claim({ target_player_id: 1 })).rejects.toThrow();
  expect(submit).not.toHaveBeenCalled();
});
