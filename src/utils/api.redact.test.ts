import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  check_key,
  type gmRequest,
  query_flights,
  query_stats,
  query_targets,
  redact_key,
} from "./api";
import logger, { LogLevel } from "./logger";

// A key shaped like a real Torn key, so a leak is easy to spot.
const KEY = "AbCdEfGh12345678";

// Every console line the logger writes, joined as text.
let logged: string[] = [];
let previous_level: LogLevel;

const capture =
  () =>
  (...args: unknown[]) => {
    logged.push(
      args
        .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
        .join(" "),
    );
  };

beforeEach(() => {
  logged = [];
  previous_level = logger.getLevel();
  logger.setLevel(LogLevel.DEBUG);
  for (const m of ["log", "debug", "info", "warn", "error"] as const) {
    vi.spyOn(console, m).mockImplementation(capture());
  }
});

afterEach(() => {
  logger.setLevel(previous_level);
  vi.restoreAllMocks();
});

// A response the API wrappers log in full: an HTTP 500 with a body that
// is not JSON.
const broken: typeof gmRequest = async () =>
  ({
    status: 500,
    responseText: "<html>oops</html>",
    responseHeaders: "",
  }) as never;

test("redact_key hides the key parameter and keeps the rest of the URL", () => {
  expect(
    redact_key(`https://ffscouter.com/api/v1/get-stats?key=${KEY}&targets=1,2`),
  ).toBe("https://ffscouter.com/api/v1/get-stats?key=***&targets=1,2");
  expect(redact_key(`https://x.test/a?targets=1&key=${KEY}`)).toBe(
    "https://x.test/a?targets=1&key=***",
  );
  expect(redact_key("https://x.test/a?targets=1")).toBe(
    "https://x.test/a?targets=1",
  );
});

test.each([
  ["query_stats", () => query_stats(KEY, [1, 2], broken)],
  ["check_key", () => check_key(KEY, broken)],
  ["query_flights", () => query_flights(KEY, 1, broken)],
  ["query_targets", () => query_targets(KEY, { limit: 5 }, broken)],
])("%s never writes the API key to the console", async (_name, call) => {
  // A caller logs the rejection, so its message must not carry the key
  // either.
  const err: unknown = await call().catch((e: unknown) => e);
  expect(String((err as Error | undefined)?.message ?? "")).not.toContain(KEY);
  expect(logged.length).toBeGreaterThan(0);
  for (const line of logged) {
    expect(line).not.toContain(KEY);
  }
});
