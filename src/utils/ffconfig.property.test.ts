// @vitest-environment jsdom
// Properties for the FFConfig getters. Settings live in localStorage, which
// the script does not control, so each getter must return a valid value of
// its type for any stored value.
import { fc, test } from "@fast-check/vitest";
import { beforeEach, describe, expect } from "vitest";
import type { FFTarget } from "./api";
import {
  type CachedTargets,
  ChainLinkType,
  ChainTabType,
  CONFIG_DEFAULTS,
  ColorScheme,
  FactionsColDisplay,
  FFConfig,
  GaugeMarkerJustify,
  GaugeMarkerType,
  MiniProfileDisplay,
  WarQuickAttackAction,
} from "./ffconfig";
import { Storage } from "./storage";

const PREFIX = "ffconfig-property.";

// Each enum getter and its enum. The storage key is the getter name.
const ENUM_GETTERS: {
  getter: keyof FFConfig;
  members: readonly string[];
}[] = [
  { getter: "chain_link_type", members: Object.values(ChainLinkType) },
  { getter: "chain_tab_type", members: Object.values(ChainTabType) },
  {
    getter: "war_quick_attack_action",
    members: Object.values(WarQuickAttackAction),
  },
  {
    getter: "factions_col_display",
    members: Object.values(FactionsColDisplay),
  },
  { getter: "war_col_display", members: Object.values(FactionsColDisplay) },
  {
    getter: "mini_profile_display",
    members: Object.values(MiniProfileDisplay),
  },
  { getter: "gauge_marker_type", members: Object.values(GaugeMarkerType) },
  {
    getter: "gauge_marker_justify",
    members: Object.values(GaugeMarkerJustify),
  },
  { getter: "color_scheme", members: Object.values(ColorScheme) },
  {
    getter: "bounty_attack_action",
    members: Object.values(WarQuickAttackAction),
  },
];

// A stored setting: mostly a valid member of the getter's own enum, else
// another getter's member, any string, or any JSON value. A beta build, an
// older build, or a hand edit can store any of these.
function stored_value_arb(members: readonly string[]): fc.Arbitrary<unknown> {
  return fc.oneof(
    { weight: 3, arbitrary: fc.constantFrom(...members) },
    fc.constantFrom(...ENUM_GETTERS.flatMap((entry) => entry.members)),
    fc.string(),
    fc.jsonValue(),
  );
}

describe("FFConfig enum getter properties", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  for (const { getter, members } of ENUM_GETTERS) {
    // Rule: the getter returns a member of its enum for any stored value.
    // Source: the FFConfig getter, whose return type is the enum.
    // An unknown stored value once came back unchecked (#65).
    test.prop([stored_value_arb(members)], {
      examples: [["not-a-scheme"]],
    })(`${getter} returns a valid member for any stored value`, (stored) => {
      // The setter writes through the same Storage, so this is the stored
      // shape that the getter reads.
      new Storage(PREFIX).set(getter, stored);
      const value = new FFConfig(PREFIX)[getter];
      expect(members).toContain(value);
    });
  }
});

// ---------------------------------------------------------------------------
// The getters that are not enums: numbers, booleans, strings, arrays, and
// objects. faction_filter_state and war_filter_state are left out: their
// declared type is `any`, so no rule says what a valid stored value is.
// ---------------------------------------------------------------------------

// Real numbers only: JSON writes NaN and the infinities as null, and -0 as 0,
// so localStorage can hold no other number. -0 maps to 0 for the same reason.
const finite_arb = fc
  .oneof(
    fc.integer({ min: -1_000_000, max: 1_000_000 }),
    fc.double({ noNaN: true, noDefaultInfinity: true }),
  )
  .map((n) => (Object.is(n, -0) ? 0 : n));

// One target as the FFScouter targets API returns it. Field types come from
// FFTarget in src/utils/api.ts.
const ff_target_arb = fc.record({
  player_id: fc.integer({ min: 1, max: 4_000_000 }),
  name: fc.string(),
  level: fc.integer({ min: 1, max: 100 }),
  fair_fight: fc.double({ min: 1, max: 100, noNaN: true }),
  bss_public: fc.integer({ min: 0 }),
  bss_public_timestamp: fc.integer({ min: 0 }),
  bs_estimate: fc.integer({ min: 0 }),
  bs_estimate_human: fc.string(),
  last_action: fc.integer({ min: 0 }),
  source: fc.string(),
});

// A target with odd fields, as the live API could send: some fields missing
// or null. The getter keeps it, since it checks only the cache's shape.
const odd_target_arb = fc.record(
  {
    player_id: fc.integer({ min: 1, max: 4_000_000 }),
    name: fc.string(),
    fair_fight: fc.option(fc.double({ min: 1, max: 100, noNaN: true })),
    bss_public: fc.option(fc.integer({ min: 0 })),
  },
  { requiredKeys: ["player_id"] },
) as fc.Arbitrary<FFTarget>;

// A chain target cache as the chain button saves it, with or without the
// optional last_updated. Field types come from CachedTargets.
const cached_targets_arb: fc.Arbitrary<CachedTargets> = fc.record(
  {
    targets: fc.array(
      fc.oneof({ weight: 3, arbitrary: ff_target_arb }, odd_target_arb),
      { maxLength: 4 },
    ),
    expiry: fc.integer({ min: 0 }),
    filters: fc.record({
      minlevel: fc.option(fc.integer({ min: 1, max: 100 })),
      maxlevel: fc.option(fc.integer({ min: 1, max: 100 })),
      minff: fc.option(fc.double({ min: 1, max: 100, noNaN: true })),
      maxff: fc.double({ min: 1, max: 100, noNaN: true }),
      inactive: fc.boolean(),
      factionless: fc.boolean(),
    }),
    last_updated: fc.integer({ min: 0 }),
  },
  { requiredKeys: ["targets", "expiry", "filters"] },
);

const is_number = (v: unknown): v is number => typeof v === "number";
const is_number_or_null = (v: unknown) => v === null || is_number(v);
const is_boolean = (v: unknown) => typeof v === "boolean";
const is_string = (v: unknown) => typeof v === "string";
// An object, not null and not an array, whose named fields can be any value.
const is_record = <K extends string>(
  v: unknown,
): v is Partial<Record<K, unknown>> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// The top-level shape of CachedTargets: each target is an object, and the
// filters are an object. Fields inside a target or the filters are not
// checked. Source: the decision on #88. The targets come from the live API
// unchecked, so one odd field must not discard the whole cache.
function is_cached_targets(v: unknown): boolean {
  return (
    is_record<keyof CachedTargets>(v) &&
    Array.isArray(v.targets) &&
    v.targets.every((t: unknown) => is_record(t)) &&
    is_number(v.expiry) &&
    (v.last_updated === undefined || is_number(v.last_updated)) &&
    is_record(v.filters)
  );
}

// A non-enum getter: its storage key (the getter name), how to read and
// write it, its declared type, an arbitrary of valid values, and a stored
// value of the wrong type that a hand edit or another build could leave.
type ValueGetter = {
  name: string;
  get: (c: FFConfig) => unknown;
  set: (c: FFConfig, v: never) => void;
  is_valid: (v: unknown) => boolean;
  valid_arb: fc.Arbitrary<unknown>;
  wrong_type: unknown;
};

// How to read and write the setting that a getter names. Object.assign
// writes through the setter.
function accessors(
  name: keyof FFConfig,
): Pick<ValueGetter, "name" | "get" | "set"> {
  return {
    name,
    get: (c) => c[name],
    set: (c, v) => {
      Object.assign(c, { [name]: v });
    },
  };
}

// A number setting. A number saved as text is the likely wrong type.
function number_getter(name: keyof FFConfig): ValueGetter {
  return {
    ...accessors(name),
    is_valid: is_number,
    valid_arb: finite_arb,
    wrong_type: "1",
  };
}

// A number setting that can be unset (null).
function nullable_number_getter(name: keyof FFConfig): ValueGetter {
  return {
    ...number_getter(name),
    is_valid: is_number_or_null,
    valid_arb: fc.option(finite_arb),
  };
}

// A toggle. "false" is truthy, so a stored string turns a toggle on.
function boolean_getter(name: keyof FFConfig): ValueGetter {
  return {
    ...accessors(name),
    is_valid: is_boolean,
    valid_arb: fc.boolean(),
    wrong_type: "false",
  };
}

const VALUE_GETTERS: ValueGetter[] = [
  {
    ...accessors("key"),
    is_valid: is_string,
    valid_arb: fc.string(),
    wrong_type: 1,
  },
  number_getter("low_ff_range"),
  number_getter("high_ff_range"),
  number_getter("max_ff_range"),
  number_getter("chain_ff_target"),
  number_getter("chain_max_ff"),
  number_getter("gauge_marker_scale"),
  number_getter("gauge_marker_border_width"),
  number_getter("chain_target_index"),
  nullable_number_getter("chain_min_level"),
  nullable_number_getter("chain_max_level"),
  nullable_number_getter("chain_min_ff"),
  boolean_getter("chain_button_enabled"),
  boolean_getter("chain_inactive"),
  boolean_getter("chain_factionless"),
  boolean_getter("ff_history_enabled"),
  boolean_getter("debug_logs"),
  boolean_getter("analytics_enabled"),
  boolean_getter("network_interception_enabled"),
  boolean_getter("status_attack_links_enabled"),
  boolean_getter("settings_panel_own_profile_only"),
  boolean_getter("faction_filter_enabled"),
  boolean_getter("war_filter_enabled"),
  boolean_getter("stat_distribution_badge_enabled"),
  boolean_getter("bounty_board_enabled"),
  boolean_getter("od_insurance_enabled"),
  boolean_getter("debug_disable_pda_http"),
  boolean_getter("debug_force_react_fallback"),
  boolean_getter("faction_filter_collapsed"),
  boolean_getter("war_filter_collapsed"),
  {
    ...accessors("custom_colors"),
    is_valid: (v) => v === null || (Array.isArray(v) && v.every(is_string)),
    valid_arb: fc.option(fc.array(fc.string(), { maxLength: 6 })),
    // One color where the list belongs.
    wrong_type: "#ff0000",
  },
  {
    ...accessors("chain_targets"),
    is_valid: (v) => v === null || is_cached_targets(v),
    valid_arb: fc.option(cached_targets_arb),
    // A cache with no target list, as an older or broken save could leave.
    wrong_type: { expiry: 0 },
  },
];

// Marks a setting that is not in storage at all.
const ABSENT = Symbol("absent");

// Values of the wrong type for most getters: any JSON value, plus near-valid
// values that a hand edit or another build could leave, such as a number
// saved as text. Some draws have the right type by chance.
const any_stored_arb = fc.oneof(
  fc.jsonValue(),
  fc.constantFrom<unknown>("1", "true", "false", "", 1, true, [], {}, [
    "#ff0000",
  ]),
);

// A stored setting: mostly a valid value of the getter's type, else nothing
// stored, a stored null, or any other value.
function stored_setting_arb(entry: ValueGetter): fc.Arbitrary<unknown> {
  return fc.oneof(
    { weight: 9, arbitrary: entry.valid_arb },
    { weight: 1, arbitrary: fc.constant(ABSENT) },
    { weight: 1, arbitrary: fc.constant(null) },
    { weight: 1, arbitrary: any_stored_arb },
  );
}

// Whether the stored setting is a value of the getter's declared type.
// Storage reads a stored null as nothing stored, so null counts as no value.
function has_value(entry: ValueGetter, stored: unknown): boolean {
  return stored !== ABSENT && stored !== null && entry.is_valid(stored);
}

describe("FFConfig value getter properties", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  for (const entry of VALUE_GETTERS) {
    // Rule: the getter returns the stored value when it has the declared
    // type, and the default otherwise. Source: the getter's return type, and
    // the rule decided in #65 that an invalid stored value counts as the
    // default. Nothing stored, or a stored null, also reads as the default.
    // The default is the CONFIG_DEFAULTS entry where one exists, else what
    // the getter returns when nothing is stored. A stored value of the wrong
    // type once came back unchecked (#88).
    test.prop([stored_setting_arb(entry)], {
      examples: [[entry.wrong_type]],
    })(
      `${entry.name} returns a stored value of its type, else the default`,
      (stored) => {
        localStorage.clear();
        const fallback = entry.get(new FFConfig(PREFIX));
        if (entry.name in CONFIG_DEFAULTS) {
          expect(fallback).toEqual(
            CONFIG_DEFAULTS[entry.name as keyof typeof CONFIG_DEFAULTS],
          );
        }
        const storage = new Storage(PREFIX);
        if (stored !== ABSENT) storage.set(entry.name, stored);
        const value = entry.get(new FFConfig(PREFIX));
        // Compare with the stored form: JSON writes -0 as 0.
        const want = has_value(entry, stored)
          ? storage.get(entry.name)
          : fallback;
        expect(value).toEqual(want);
      },
    );

    // Rule: a value written through the setter reads back unchanged, and a
    // null written to a nullable setting reads back as null. Source: the
    // setter and getter pair, a storage write and a storage read.
    test.prop([entry.valid_arb])(
      `${entry.name} reads back the value its setter wrote`,
      (value) => {
        entry.set(new FFConfig(PREFIX), value as never);
        expect(entry.get(new FFConfig(PREFIX))).toEqual(value);
      },
    );
  }

  // Any value for each setting that has a default, as a player with every
  // setting changed, or with broken storage, could have.
  const all_settings_arb = fc.record(
    Object.fromEntries(
      Object.keys(CONFIG_DEFAULTS).map((name) => [name, fc.jsonValue()]),
    ),
  );

  // Rule: after reset, every setting reads as its CONFIG_DEFAULTS entry.
  // Source: FFConfig.reset, which the Reset button of the settings panel
  // calls, and CONFIG_DEFAULTS.
  test.prop([all_settings_arb])(
    "after reset every setting reads as its default",
    (settings) => {
      const storage = new Storage(PREFIX);
      for (const [name, value] of Object.entries(settings)) {
        storage.set(name, value);
      }
      new FFConfig(PREFIX).reset();
      const config = new FFConfig(PREFIX);
      for (const [name, want] of Object.entries(CONFIG_DEFAULTS)) {
        expect(config[name as keyof typeof CONFIG_DEFAULTS], name).toEqual(
          want,
        );
      }
    },
  );
});
