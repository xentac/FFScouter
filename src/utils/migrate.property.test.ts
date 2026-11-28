// @vitest-environment jsdom
// Properties for the v2 to v3 settings migration. run_migration runs on
// every page load (src/index.ts) and reads v2 text that an older script
// wrote, so it must accept any v2 content and keep any v3 setting.
import { fc, test } from "@fast-check/vitest";
import { beforeEach, describe, expect, vi } from "vitest";
import { prop_with_known_bugs } from "../tests/known-bugs";
import {
  ChainLinkType,
  ChainTabType,
  CONFIG_DEFAULTS,
  FactionsColDisplay,
  ffconfig,
} from "./ffconfig";
import { clear_v2_data, run_migration } from "./migrate";

const V2_PREFIX = "ffscouterv2-";
// FFConfig's own Storage prefix: ffconfig is new FFConfig("ffsv3-config").
const V3_PREFIX = "ffsv3-config";

// The v3 settings that the migration can write, as FFConfig names them.
const V3_SETTINGS = [
  "key",
  "debug_logs",
  "ff_history_enabled",
  "chain_button_enabled",
  "factions_col_display",
  "chain_link_type",
  "chain_tab_type",
  "chain_ff_target",
  "low_ff_range",
  "high_ff_range",
  "max_ff_range",
  "faction_filter_state",
] as const;

// Every localStorage key and its text.
function snapshot(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(localStorage)) {
    out[key] = localStorage.getItem(key) ?? "";
  }
  return out;
}

function write_all(entries: Record<string, string | undefined>): void {
  for (const [key, text] of Object.entries(entries)) {
    if (text !== undefined) localStorage.setItem(key, text);
  }
}

// One optional localStorage entry: absent, or present with this text.
function opt<T>(arb: fc.Arbitrary<T>): fc.Arbitrary<T | undefined> {
  return fc.option(arb, { nil: undefined });
}

// A v2 value: mostly the encoding that v2 wrote, else any string. v2 wrote
// booleans with String(), enums as their names, and numbers with String().
// A hand edit or a v2 bug can leave any text.
function v2_text_arb(valid: fc.Arbitrary<string>): fc.Arbitrary<string> {
  return fc.oneof({ weight: 3, arbitrary: valid }, fc.string());
}

const bool_text_arb = fc.boolean().map(String);

const finite_arb = fc.double({ noNaN: true, noDefaultInfinity: true });

// The v2 FF ranges blob: an object with low, high, and max, any of them
// missing. JSON.stringify drops a missing field.
const valid_ranges_arb = fc.record(
  { low: finite_arb, high: finite_arb, max: finite_arb },
  { requiredKeys: [] },
);

// The ranges blob as any JSON text, with near-valid fields of any JSON
// type, and as any string.
const ranges_text_arb = fc.oneof(
  { weight: 3, arbitrary: valid_ranges_arb.map((r) => JSON.stringify(r)) },
  fc
    .record(
      { low: fc.jsonValue(), high: fc.jsonValue(), max: fc.jsonValue() },
      { requiredKeys: [] },
    )
    .map((r) => JSON.stringify(r)),
  fc.jsonValue().map((v) => JSON.stringify(v)),
  fc.string(),
);

// Number text that parseFloat reads as a number that is not finite. A hand
// edit, or a v2 bug that wrote a huge value, can leave this.
const non_finite_text_arb = fc.constantFrom(
  "Infinity",
  "-Infinity",
  "1e999",
  "-1e999",
);

// Any v2 content, as localStorage entries. The API key had no v2 prefix.
const v2_any_arb = fc.record({
  limited_key: opt(fc.string()),
  [`${V2_PREFIX}debug-logs`]: opt(v2_text_arb(bool_text_arb)),
  [`${V2_PREFIX}ff-history-enabled`]: opt(v2_text_arb(bool_text_arb)),
  [`${V2_PREFIX}chain-button-enabled`]: opt(v2_text_arb(bool_text_arb)),
  [`${V2_PREFIX}factions-col-display`]: opt(
    v2_text_arb(fc.constantFrom("fair_fight", "battle_stats", "none")),
  ),
  [`${V2_PREFIX}chain-link-type`]: opt(
    v2_text_arb(fc.constantFrom("attack", "profile")),
  ),
  [`${V2_PREFIX}chain-tab-type`]: opt(
    v2_text_arb(fc.constantFrom("newtab", "sametab")),
  ),
  [`${V2_PREFIX}chain-ff-target`]: opt(
    fc.oneof(
      { weight: 6, arbitrary: v2_text_arb(finite_arb.map(String)) },
      non_finite_text_arb,
    ),
  ),
  [`${V2_PREFIX}ranges`]: opt(ranges_text_arb),
  [`${V2_PREFIX}factions-ff-sort-order`]: opt(
    v2_text_arb(fc.constantFrom("asc", "desc")),
  ),
  [`${V2_PREFIX}factions-est-sort-order`]: opt(
    v2_text_arb(fc.constantFrom("asc", "desc")),
  ),
});

// The text of a v3 setting that already exists: a stored item as Storage
// writes it, or any string from a hand edit or another build.
const v3_text_arb = fc.oneof(
  fc
    .record({ value: fc.jsonValue(), expiration: fc.constant(null) })
    .map((item) => JSON.stringify(item)),
  fc.string(),
);

// Any subset of the v3 settings, already present before the migration.
const v3_existing_arb = fc.record(
  Object.fromEntries(
    V3_SETTINGS.map((name) => [`${V3_PREFIX}${name}`, v3_text_arb]),
  ),
  { requiredKeys: [] },
);

// Keys of other scripts and other v2 keys that the migration does not know.
const other_keys_arb = fc.dictionary(
  fc.oneof(
    fc.string(),
    fc.string().map((k) => V2_PREFIX + k),
  ),
  fc.string(),
  { maxKeys: 3 },
);

// A whole localStorage before the migration. The v3 and v2 entries win
// over a colliding other key, as they are written last.
const any_storage_arb = fc.record({
  other: other_keys_arb,
  v3: v3_existing_arb,
  v2: v2_any_arb,
});

type AnyStorage =
  typeof any_storage_arb extends fc.Arbitrary<infer T> ? T : never;

function write_storage(s: {
  other: Record<string, string>;
  v3: Record<string, string | undefined>;
  v2: Record<string, string | undefined>;
}): void {
  write_all(s.other);
  write_all(s.v3);
  write_all(s.v2);
}

// A v2 state in the encodings that v2 wrote, with no junk. Each setting may
// be missing.
const v2_valid_arb = fc.record({
  key: opt(fc.string({ minLength: 1 })),
  debug_logs: opt(fc.boolean()),
  ff_history_enabled: opt(fc.boolean()),
  chain_button_enabled: opt(fc.boolean()),
  factions_col_display: opt(
    fc.constantFrom("fair_fight", "battle_stats", "none"),
  ),
  chain_link_type: opt(fc.constantFrom("attack", "profile")),
  chain_tab_type: opt(fc.constantFrom("newtab", "sametab")),
  chain_ff_target: opt(finite_arb),
  ranges: opt(valid_ranges_arb),
  ff_sort: opt(fc.constantFrom("asc", "desc")),
  est_sort: opt(fc.constantFrom("asc", "desc")),
});

type V2Valid = typeof v2_valid_arb extends fc.Arbitrary<infer T> ? T : never;

function write_v2_valid(v: V2Valid): void {
  const s = (x: unknown) => (x === undefined ? undefined : String(x));
  write_all({
    limited_key: v.key,
    [`${V2_PREFIX}debug-logs`]: s(v.debug_logs),
    [`${V2_PREFIX}ff-history-enabled`]: s(v.ff_history_enabled),
    [`${V2_PREFIX}chain-button-enabled`]: s(v.chain_button_enabled),
    [`${V2_PREFIX}factions-col-display`]: v.factions_col_display,
    [`${V2_PREFIX}chain-link-type`]: v.chain_link_type,
    [`${V2_PREFIX}chain-tab-type`]: v.chain_tab_type,
    [`${V2_PREFIX}chain-ff-target`]: s(v.chain_ff_target),
    [`${V2_PREFIX}ranges`]:
      v.ranges === undefined ? undefined : JSON.stringify(v.ranges),
    [`${V2_PREFIX}factions-ff-sort-order`]: v.ff_sort,
    [`${V2_PREFIX}factions-est-sort-order`]: v.est_sort,
  });
}

// Whether a value is valid for a v3 setting. Sources: the FFConfig getter
// types and enums, and the FactionFilterState type in faction-filter-box.tsx.
const is_finite_number = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v);
const is_member = (members: Record<string, string>) => (v: unknown) =>
  (Object.values(members) as unknown[]).includes(v);
const VALID_V3: Record<(typeof V3_SETTINGS)[number], (v: unknown) => boolean> =
  {
    key: (v) => typeof v === "string" && v !== "",
    debug_logs: (v) => typeof v === "boolean",
    ff_history_enabled: (v) => typeof v === "boolean",
    chain_button_enabled: (v) => typeof v === "boolean",
    factions_col_display: is_member(FactionsColDisplay),
    chain_link_type: is_member(ChainLinkType),
    chain_tab_type: is_member(ChainTabType),
    chain_ff_target: is_finite_number,
    low_ff_range: is_finite_number,
    high_ff_range: is_finite_number,
    max_ff_range: is_finite_number,
    faction_filter_state: (v) =>
      typeof v === "object" &&
      v !== null &&
      ["ff-asc", "ff-desc", "none"].includes(
        (v as { sortBy?: unknown }).sortBy as string,
      ),
  };

// Whether the v2 chain FF target text reads as a number that is not finite.
function has_non_finite_target(v2: Record<string, string | undefined>) {
  const text = v2[`${V2_PREFIX}chain-ff-target`];
  if (text === undefined) return false;
  const n = Number.parseFloat(text);
  return !Number.isNaN(n) && !Number.isFinite(n);
}

// What FFConfig reads for each migrated setting. Only the settings that the
// migration covers.
function read_settings() {
  return {
    key: ffconfig.key,
    debug_logs: ffconfig.debug_logs,
    ff_history_enabled: ffconfig.ff_history_enabled,
    chain_button_enabled: ffconfig.chain_button_enabled,
    factions_col_display: ffconfig.factions_col_display,
    chain_link_type: ffconfig.chain_link_type,
    chain_tab_type: ffconfig.chain_tab_type,
    chain_ff_target: ffconfig.chain_ff_target,
    low_ff_range: ffconfig.low_ff_range,
    high_ff_range: ffconfig.high_ff_range,
    max_ff_range: ffconfig.max_ff_range,
    faction_filter_state: ffconfig.faction_filter_state,
  };
}

// The defaults that FFConfig reads with no v3 settings. The key defaults
// to "", and the filter state to null.
const DEFAULT_SETTINGS = {
  key: "",
  debug_logs: CONFIG_DEFAULTS.debug_logs,
  ff_history_enabled: CONFIG_DEFAULTS.ff_history_enabled,
  chain_button_enabled: CONFIG_DEFAULTS.chain_button_enabled,
  factions_col_display: CONFIG_DEFAULTS.factions_col_display,
  chain_link_type: CONFIG_DEFAULTS.chain_link_type,
  chain_tab_type: CONFIG_DEFAULTS.chain_tab_type,
  chain_ff_target: CONFIG_DEFAULTS.chain_ff_target,
  low_ff_range: CONFIG_DEFAULTS.low_ff_range,
  high_ff_range: CONFIG_DEFAULTS.high_ff_range,
  max_ff_range: CONFIG_DEFAULTS.max_ff_range,
  faction_filter_state: null,
};

// A number as it reads back from JSON text: -0 reads as 0.
const as_stored = (n: number) => n + 0;

// What the v2 settings mean, as FFConfig values. The sort order comes from
// the column that the v2 display mode showed, and battle_stats was the v2
// default display mode.
function v2_meaning(v: V2Valid): ReturnType<typeof read_settings> {
  const column = v.factions_col_display ?? "battle_stats";
  const sort = column === "fair_fight" ? v.ff_sort : v.est_sort;
  const range = (n: number | undefined, fallback: number) =>
    n === undefined ? fallback : as_stored(n);
  return {
    key: v.key ?? DEFAULT_SETTINGS.key,
    debug_logs: v.debug_logs ?? DEFAULT_SETTINGS.debug_logs,
    ff_history_enabled:
      v.ff_history_enabled ?? DEFAULT_SETTINGS.ff_history_enabled,
    chain_button_enabled:
      v.chain_button_enabled ?? DEFAULT_SETTINGS.chain_button_enabled,
    factions_col_display: (v.factions_col_display ??
      DEFAULT_SETTINGS.factions_col_display) as typeof DEFAULT_SETTINGS.factions_col_display,
    chain_link_type: (v.chain_link_type ??
      DEFAULT_SETTINGS.chain_link_type) as typeof DEFAULT_SETTINGS.chain_link_type,
    chain_tab_type: (v.chain_tab_type ??
      DEFAULT_SETTINGS.chain_tab_type) as typeof DEFAULT_SETTINGS.chain_tab_type,
    chain_ff_target: range(v.chain_ff_target, DEFAULT_SETTINGS.chain_ff_target),
    low_ff_range: range(v.ranges?.low, DEFAULT_SETTINGS.low_ff_range),
    high_ff_range: range(v.ranges?.high, DEFAULT_SETTINGS.high_ff_range),
    max_ff_range: range(v.ranges?.max, DEFAULT_SETTINGS.max_ff_range),
    faction_filter_state:
      sort === undefined
        ? null
        : { sortBy: sort === "asc" ? "ff-asc" : "ff-desc" },
  };
}

beforeEach(() => {
  localStorage.clear();
  // Storage warns on each invalid v3 item that FFConfig reads.
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  return () => {
    vi.restoreAllMocks();
  };
});

describe("run_migration properties", () => {
  // Rule: run_migration never throws, for any v2 and v3 content. Source:
  // it runs first on every page load (main in src/index.ts), before the UI
  // starts, and reads text that an older script or a hand edit wrote.
  test.prop([any_storage_arb])(
    "run_migration never throws for any stored content",
    (storage) => {
      write_storage(storage);
      expect(() => run_migration()).not.toThrow();
    },
  );

  // Rule: the migration only copies. A key that exists keeps its text, and
  // each new key is a v3 setting. A v3 setting always wins over v2 data.
  // Source: the v3_has guard before each copy in migrate.ts, and
  // clear_v2_data, which owns the removal of v2 data.
  // A second run then finds every key that the first run wrote, so it
  // changes nothing: run_migration is idempotent. Idempotence follows from
  // this rule, so the second run is checked here and not in a property of
  // its own.
  test.prop([any_storage_arb])(
    "run_migration keeps every existing key and adds only v3 settings",
    (storage) => {
      write_storage(storage);
      const before = snapshot();
      run_migration();
      const after = snapshot();
      for (const [key, text] of Object.entries(before)) {
        expect(after[key], key).toBe(text);
      }
      const settings: readonly string[] = V3_SETTINGS;
      for (const key of Object.keys(after)) {
        if (key in before) continue;
        expect(key.startsWith(V3_PREFIX), key).toBe(true);
        expect(settings).toContain(key.slice(V3_PREFIX.length));
      }
      run_migration();
      expect(snapshot()).toEqual(after);
    },
  );

  // Rule: each v3 value that the migration writes is valid for its
  // setting: an enum member, a boolean, a finite number, a non-empty key,
  // or a filter state with a sortBy. The migration drops a v2 value that is
  // not valid. Source: the valid lists that migrate_string takes, the NaN
  // check in migrate_float, the typeof checks for the ranges, and the
  // FFConfig getter types.
  // Known bug #96: chain-ff-target text such as "Infinity"
  // migrates as a stored null.
  prop_with_known_bugs<[AnyStorage]>(
    [any_storage_arb],
    [
      {
        issue: "https://github.com/xentac/FFScouter/issues/96",
        example: [
          {
            other: {},
            v3: {},
            v2: { [`${V2_PREFIX}chain-ff-target`]: "Infinity" },
          } as AnyStorage,
        ],
        // Owns v2 chain-ff-target text that parseFloat reads as +-Infinity.
        applies: (storage) => has_non_finite_target(storage.v2),
      },
    ],
  )("each v3 value that run_migration writes is valid", (storage) => {
    // The strict known-bug test runs this predicate more than once with no
    // beforeEach between the calls, so the predicate clears storage itself.
    localStorage.clear();
    write_storage(storage);
    const before = snapshot();
    run_migration();
    for (const [key, text] of Object.entries(snapshot())) {
      if (key in before) continue;
      const name = key.slice(V3_PREFIX.length) as (typeof V3_SETTINGS)[number];
      const item = JSON.parse(text) as { value: unknown; expiration: unknown };
      expect(item.expiration, key).toBeNull();
      expect(VALID_V3[name]?.(item.value), `${key}: ${text}`).toBe(true);
    }
  });

  // Rule: after the migration, FFConfig reads each v2 setting as the value
  // that v2 showed, and a missing v2 setting as the default. Source: the
  // purpose of the migration (its commit: "migrating configs from old
  // script to new script") and the comments in run_migration. The
  // precondition is v2 content in the encodings that v2 wrote, so this
  // property does not judge junk.
  test.prop([v2_valid_arb])(
    "FFConfig reads each migrated v2 setting as v2 showed it",
    (v2) => {
      write_v2_valid(v2);
      run_migration();
      expect(read_settings()).toEqual(v2_meaning(v2));
    },
  );

  // Rule: Reset to defaults gives the defaults, also after the next page
  // load. Source: the settings panel's reset handler, which calls
  // FFConfig.reset and says "Settings reset to defaults!". run_migration
  // runs again on that load, and v2 data stays until Clear Cache.
  // FFConfig.reset keeps the API key on purpose, so the key is not
  // compared.
  // Known bug: https://github.com/xentac/FFScouter/issues/95.
  // The right behavior is not decided, so the property is marked `.fails`,
  // with the counterexample pinned. Remove `.fails` when it is fixed. Keep
  // the example.
  test.fails.prop([v2_valid_arb], {
    examples: [[{ chain_link_type: "profile" } as V2Valid]],
  })("a reset stays at the defaults after the next migration", (v2) => {
    write_v2_valid(v2);
    run_migration();
    ffconfig.reset();
    // The next page load.
    run_migration();
    const { key: _key, ...settings } = read_settings();
    const { key: _default_key, ...defaults } = DEFAULT_SETTINGS;
    expect(settings).toEqual(defaults);
  });
});

// The prefixes of the script's own v3 Storage instances.
const V3_PREFIXES = ["ffscouterv3.", "ffsv3-config", "ffsv3-check"];

// Any localStorage: v2 keys, the unprefixed v2 API key, v3 keys of each
// v3 prefix, and keys of other scripts.
const clear_storage_arb = fc.dictionary(
  fc.oneof(
    fc.constant("limited_key"),
    fc.string().map((k) => V2_PREFIX + k),
    fc
      .tuple(fc.constantFrom(...V3_PREFIXES), fc.string())
      .map(([p, k]) => p + k),
    fc.string(),
  ),
  fc.string(),
);

describe("clear_v2_data properties", () => {
  // Rule: clear_v2_data removes all v2 data, and only v2 data. v2 data is
  // each key with the v2 prefix, and the API key, which v2 stored as
  // limited_key with no prefix. Source: the name clear_v2_data, V2_PREFIX,
  // and the comment "API key was stored without the v2 prefix" in
  // run_migration.
  test.prop([clear_storage_arb])(
    "clear_v2_data removes v2 keys and keeps every other key",
    (entries) => {
      write_all(entries);
      const before = snapshot();
      clear_v2_data();
      const after = snapshot();
      for (const [key, text] of Object.entries(before)) {
        const is_v2 = key === "limited_key" || key.startsWith(V2_PREFIX);
        expect(after[key], key).toBe(is_v2 ? undefined : text);
      }
    },
  );
});
