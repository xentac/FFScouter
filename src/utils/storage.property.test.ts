// @vitest-environment jsdom
// Properties for the localStorage wrapper. localStorage holds text that the
// script does not control: an older build, another script, or a hand edit
// can write any text under a prefixed key. Expiry times stay far from now,
// so no property depends on the exact time (the clock seam is #62).
import { fc, test } from "@fast-check/vitest";
import { beforeEach, describe, expect, vi } from "vitest";
import { prop_with_known_bugs } from "../tests/known-bugs";
import { Storage, Time } from "./storage";

const PREFIX = "storage-property.";

// The prefixes that the script uses: the default Storage, FFConfig, and the
// key check. No prefix plus key equals another prefix plus key, so each
// Storage owns its own keys.
const PREFIXES = ["ffscouterv3.", "ffsv3-config", "ffsv3-check"] as const;

// Long before any test runs, so an expiration at or before it has passed.
const PAST = Date.UTC(2020, 0, 1);
// Long after any test runs, so an expiration after it has not passed.
const FUTURE = Date.UTC(2100, 0, 1);

// A stored item is the shape that Storage.set writes: an object with a
// `value` field.
function is_item(parsed: unknown): parsed is { value: unknown } {
  return (
    typeof parsed === "object" &&
    parsed !== null &&
    !Array.isArray(parsed) &&
    Object.hasOwn(parsed, "value")
  );
}

function parse_or_undefined(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// What a value reads back as: localStorage holds JSON text, so -0 reads
// back as 0, for example.
function through_json(value: unknown): unknown {
  const stored_text = JSON.stringify(value);
  return JSON.parse(stored_text);
}

// An expiry that Storage.set takes: 1 or more hours from now, so it never
// passes while a test runs. Seconds and Minutes are left out for that reason.
const future_expiry_arb = fc.record({
  amount: fc.integer({ min: 1, max: 100 }),
  unit: fc.constantFrom(Time.Hours, Time.Days, Time.Weeks, Time.Years),
});

type Expiry = { amount: number; unit: Time };

// No expiry, or one far in the future, as the script's callers pass.
const expiry_arb = fc.option(future_expiry_arb, { nil: undefined });

// Any key: callers pass fixed names today, but the type is any string.
const key_arb = fc.string();

// The text of an item that Storage.set wrote, with no expiry or an expiry
// that has not passed.
const item_text_arb = fc
  .record({
    value: fc.jsonValue(),
    expiration: fc.option(fc.integer({ min: FUTURE, max: FUTURE * 2 })),
  })
  .map((item) => JSON.stringify(item));

// A near-valid item: each field may be missing, have any JSON type, or sit
// next to an extra field. A hand edit or another build can write this.
const near_item_text_arb = fc
  .record(
    {
      value: fc.jsonValue(),
      expiration: fc.jsonValue(),
      extra: fc.jsonValue(),
    },
    { requiredKeys: [] },
  )
  .map((item) => JSON.stringify(item));

// Falsy JSON text. A cleared or reset value from another script often looks
// like this, and random JSON rarely draws it.
const falsy_json_text_arb = fc.constantFrom("0", "-0", "false", "null", '""');

// Any raw text under a prefixed key. Most random strings are not JSON; any
// JSON value as text covers numbers, strings, arrays, and objects.
const raw_text_arb = fc.oneof(
  { weight: 3, arbitrary: item_text_arb },
  { weight: 2, arbitrary: near_item_text_arb },
  { weight: 4, arbitrary: fc.string() },
  { weight: 1, arbitrary: fc.jsonValue().map((v) => JSON.stringify(v)) },
  { weight: 1, arbitrary: falsy_json_text_arb },
);

beforeEach(() => {
  localStorage.clear();
  // Storage logs each invalid or expired item. Thousands of runs would
  // bury the test output.
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  return () => {
    vi.restoreAllMocks();
  };
});

describe("Storage properties", () => {
  // Rule: get returns the stored value or null, and never throws, for any
  // raw text. Source: the return type `T | null` and the JSDoc of
  // Storage.get ("The stored value, or null if not found or expired").
  // Known bug #93: raw text that is truthy JSON but not an
  // item, such as `5`, `"x"`, `[]`, or `{}`, reads as undefined.
  prop_with_known_bugs(
    [key_arb, raw_text_arb],
    [
      {
        issue: "https://github.com/xentac/FFScouter/issues/93",
        example: ["", "5"],
        // Owns raw text that parses to truthy JSON that is not an object
        // with a `value` field. Falsy JSON (0, false, "", null) already
        // reads as null, so the bug does not own it.
        applies: (_key, raw) => {
          const parsed = parse_or_undefined(raw);
          return Boolean(parsed) && !is_item(parsed);
        },
      },
    ],
    // Falsy JSON reads as null today. Pin it, so a change to the "invalid
    // JSON" test fails at 25 runs.
    {
      examples: [
        ["", "0"],
        ["", "false"],
        ["", '""'],
      ],
    },
  )("get returns null or the stored value for any raw text", (key, raw) => {
    localStorage.setItem(PREFIX + key, raw);
    const got = new Storage(PREFIX).get(key);
    if (got === null) return;
    // A non-null result must be the value field of a stored item.
    const parsed: unknown = JSON.parse(raw);
    expect(is_item(parsed)).toBe(true);
    expect(got).toEqual((parsed as { value: unknown }).value);
  });

  // Rule: a value that set writes, get reads back, for any JSON value and
  // any key. Source: the JSDoc of Storage.set and Storage.get. The expiry,
  // when there is one, has not passed.
  test.prop([key_arb, fc.jsonValue(), expiry_arb])(
    "set then get gives back any JSON value",
    (key, value, expiry) => {
      const store = new Storage(PREFIX);
      store.set(key, value, expiry);
      expect(store.get(key)).toEqual(through_json(value));
    },
  );

  // Rule: an item whose expiration has passed reads as null, has is false,
  // and the item is removed. Source: the JSDoc of Storage.get ("Handles
  // expiration checking and removal of expired items") and Storage.has.
  // Expiration 0 means "no expiry" in the stored shape, so the range
  // starts at 1.
  test.prop([
    key_arb,
    fc.jsonValue(),
    fc.integer({ min: 1, max: PAST }),
    fc.boolean(),
  ])(
    "an expired item reads as null and is removed",
    (key, value, expiration, ask_has_first) => {
      localStorage.setItem(PREFIX + key, JSON.stringify({ value, expiration }));
      const store = new Storage(PREFIX);
      if (ask_has_first) {
        expect(store.has(key)).toBe(false);
      } else {
        expect(store.get(key)).toBeNull();
      }
      expect(localStorage.getItem(PREFIX + key)).toBeNull();
    },
  );

  // Rule: after set, has is true while the expiry has not passed. Source:
  // the JSDoc of Storage.has ("True if the key exists and is not expired").
  // Known bug #94: a stored null makes has false.
  prop_with_known_bugs<[string, fc.JsonValue, Expiry | undefined]>(
    [key_arb, fc.jsonValue(), expiry_arb],
    [
      {
        issue: "https://github.com/xentac/FFScouter/issues/94",
        example: ["", null, undefined],
        // Owns a stored value of null.
        applies: (_key, value) => value === null,
      },
    ],
  )(
    "has is true after set while the expiry has not passed",
    (key, value, expiry) => {
      const store = new Storage(PREFIX);
      store.set(key, value, expiry);
      expect(store.has(key)).toBe(true);
    },
  );
});

// The model-based property: each run applies a random sequence of set, get,
// has, remove, and clearAll to the three real prefixes, and writes keys that
// belong to no prefix. The model is one map of keys to values for each
// prefix, plus the foreign keys.
type Model = {
  stores: Map<string, unknown>[];
  foreign: Map<string, string>;
};
type Real = { stores: Storage[] };

class SetCmd implements fc.Command<Model, Real> {
  constructor(
    readonly store: number,
    readonly key: string,
    readonly value: unknown,
    readonly expiry: Expiry | undefined,
  ) {}
  check = () => true;
  run(m: Model, r: Real): void {
    r.stores[this.store]?.set(this.key, this.value, this.expiry);
    m.stores[this.store]?.set(this.key, through_json(this.value));
  }
  toString = () =>
    `set(${this.store}, ${JSON.stringify(this.key)}, ${JSON.stringify(this.value)})`;
}

class GetCmd implements fc.Command<Model, Real> {
  constructor(
    readonly store: number,
    readonly key: string,
  ) {}
  check = () => true;
  run(m: Model, r: Real): void {
    const want = m.stores[this.store]?.has(this.key)
      ? m.stores[this.store]?.get(this.key)
      : null;
    expect(r.stores[this.store]?.get(this.key)).toEqual(want);
  }
  toString = () => `get(${this.store}, ${JSON.stringify(this.key)})`;
}

class HasCmd implements fc.Command<Model, Real> {
  constructor(
    readonly store: number,
    readonly key: string,
  ) {}
  check = () => true;
  run(m: Model, r: Real): void {
    expect(r.stores[this.store]?.has(this.key)).toBe(
      m.stores[this.store]?.has(this.key),
    );
  }
  toString = () => `has(${this.store}, ${JSON.stringify(this.key)})`;
}

class RemoveCmd implements fc.Command<Model, Real> {
  constructor(
    readonly store: number,
    readonly key: string,
  ) {}
  check = () => true;
  run(m: Model, r: Real): void {
    r.stores[this.store]?.remove(this.key);
    m.stores[this.store]?.delete(this.key);
  }
  toString = () => `remove(${this.store}, ${JSON.stringify(this.key)})`;
}

class ClearAllCmd implements fc.Command<Model, Real> {
  constructor(readonly store: number) {}
  check = () => true;
  run(m: Model, r: Real): void {
    r.stores[this.store]?.clearAll();
    m.stores[this.store]?.clear();
  }
  toString = () => `clearAll(${this.store})`;
}

class ForeignSetCmd implements fc.Command<Model, Real> {
  constructor(
    readonly key: string,
    readonly text: string,
  ) {}
  check = () => true;
  run(m: Model): void {
    localStorage.setItem(this.key, this.text);
    m.foreign.set(this.key, this.text);
  }
  toString = () =>
    `foreign(${JSON.stringify(this.key)}, ${JSON.stringify(this.text)})`;
}

// One of the three real prefixes.
const store_arb = fc.integer({ min: 0, max: PREFIXES.length - 1 });

// A few fixed keys, so commands often hit a key that an earlier command
// wrote, plus any short key.
const model_key_arb = fc.oneof(
  fc.constantFrom("key", "debug_logs", ""),
  fc.string({ maxLength: 3 }),
);

// Any JSON value except a top-level null, which #94 owns for has.
const model_value_arb = fc.jsonValue().filter((v) => v !== null);

// A key of another script: it starts with none of the prefixes.
const foreign_key_arb = fc
  .string()
  .filter((k) => PREFIXES.every((prefix) => !k.startsWith(prefix)));

const commands_arb = fc.commands([
  fc
    .tuple(store_arb, model_key_arb, model_value_arb, expiry_arb)
    .map(([s, k, v, e]) => new SetCmd(s, k, v, e)),
  fc.tuple(store_arb, model_key_arb).map(([s, k]) => new GetCmd(s, k)),
  fc.tuple(store_arb, model_key_arb).map(([s, k]) => new HasCmd(s, k)),
  fc.tuple(store_arb, model_key_arb).map(([s, k]) => new RemoveCmd(s, k)),
  store_arb.map((s) => new ClearAllCmd(s)),
  fc
    .tuple(foreign_key_arb, fc.string())
    .map(([k, t]) => new ForeignSetCmd(k, t)),
]);

// Rule: each Storage reads back what it last wrote for each key, until
// remove or its own clearAll, and never touches the keys of another
// prefix or of another script. Source: the JSDoc of the Storage class
// ("prefixed keys"), remove, and clearAll ("Clears all items with the
// current prefix").
test.prop([commands_arb])(
  "each Storage keeps its own keys and leaves other keys alone",
  (cmds) => {
    const model: Model = {
      stores: PREFIXES.map(() => new Map<string, unknown>()),
      foreign: new Map(),
    };
    const real: Real = {
      stores: PREFIXES.map((prefix) => new Storage(prefix)),
    };
    fc.modelRun(() => ({ model, real }), cmds);
    for (const [key, text] of model.foreign) {
      expect(localStorage.getItem(key)).toBe(text);
    }
    // Every key of each prefix reads as the model says.
    model.stores.forEach((keys, i) => {
      for (const [key, value] of keys) {
        expect(real.stores[i]?.get(key)).toEqual(value);
      }
    });
  },
);
