// @vitest-environment jsdom
// Properties for the chain button's target rotation and its filters. The
// target list, the index of the next target, and the filters live in stored
// settings, which the script does not control. Each predicate writes every
// setting it reads, because a strict known-bug test runs the predicate with
// no beforeEach in between.
import { fc, test } from "@fast-check/vitest";
import type { FFTarget } from "@utils/api";
import { type CachedTargets, ffconfig } from "@utils/ffconfig";
import { describe, expect } from "vitest";
import { prop_with_known_bugs } from "../../tests/known-bugs";
import {
  filters_changed,
  get_active_filters,
  get_random_chain_target,
} from "./index";

// ============================================================================
// Arbitraries
// ============================================================================

// One target as the FFScouter targets API returns it. Field types come from
// FFTarget in src/utils/api.ts.
const ff_target_arb: fc.Arbitrary<FFTarget> = fc.record({
  player_id: fc.integer({ min: 1, max: 4_000_000 }),
  name: fc.string({ maxLength: 8 }),
  level: fc.integer({ min: 1, max: 100 }),
  fair_fight: fc.double({ min: 1, max: 100, noNaN: true }),
  bss_public: fc.integer({ min: 0 }),
  bss_public_timestamp: fc.integer({ min: 0 }),
  bs_estimate: fc.integer({ min: 0 }),
  bs_estimate_human: fc.string({ maxLength: 8 }),
  last_action: fc.integer({ min: 0 }),
  source: fc.string({ maxLength: 8 }),
});

// A cached target list. The API sends each player once, so the ids are
// unique, and a test can tell targets apart by id. update_ff_targets asks
// for 50 at most; a few are enough to show the rotation.
const targets_arb = fc.uniqueArray(ff_target_arb, {
  selector: (t) => t.player_id,
  minLength: 1,
  maxLength: 6,
});

// Where the stored index points. The getter checks only that it is a finite
// number, so a hand edit, an older build, or a list replaced in another tab
// can leave any number there. Most cases point inside the list. The weights
// keep each known bug below its 20% share.
const start_kind_arb = fc.oneof(
  { weight: 10, arbitrary: fc.constant("inside" as const) },
  { weight: 1, arbitrary: fc.constant("past_end" as const) },
  { weight: 1, arbitrary: fc.constant("negative" as const) },
  { weight: 1, arbitrary: fc.constant("fraction" as const) },
);

type RotationCase = { start: number; targets: FFTarget[] };

// Maps a kind to a stored index for this list, so that each kind lands in
// its region for any list length.
function rotation_case_of(
  targets: FFTarget[],
  kind: "inside" | "past_end" | "negative" | "fraction",
  k: number,
): RotationCase {
  const len = targets.length;
  const start_of = {
    inside: k % len,
    past_end: len + k,
    negative: -(k + 1),
    fraction: (k % (len + 2)) - 0.5,
  };
  return { start: start_of[kind], targets };
}

const rotation_case_arb: fc.Arbitrary<RotationCase> = fc
  .record({
    targets: targets_arb,
    kind: start_kind_arb,
    k: fc.integer({ min: 0, max: 20 }),
  })
  .map(({ targets, kind, k }) => rotation_case_of(targets, kind, k));

// Writes the cache and the stored index that the button reads.
function store_rotation({ start, targets }: RotationCase): void {
  ffconfig.chain_targets = {
    targets,
    expiry: Date.UTC(2026, 0, 8),
    last_updated: Date.UTC(2026, 0, 1),
    filters: {
      minlevel: null,
      maxlevel: null,
      minff: null,
      maxff: 2.5,
      inactive: true,
      factionless: false,
    },
  };
  ffconfig.chain_target_index = start;
}

function targets_of(n: number): FFTarget[] {
  return Array.from({ length: n }, (_, i) => ({
    player_id: 100 + i,
    name: `T${i}`,
    level: 10,
    fair_fight: 2,
    bss_public: 0,
    bss_public_timestamp: 0,
    bs_estimate: 0,
    bs_estimate_human: "0",
    last_action: 0,
    source: "test",
  }));
}

type Filters = CachedTargets["filters"];
type FilterField = keyof Filters;

// Real numbers only: the filters go through JSON in localStorage, and JSON
// writes -0 as 0 and has no NaN or infinities.
const no_neg_zero = (n: number) => (Object.is(n, -0) ? 0 : n);

// A level filter as the settings panel saves it: unset, or a Torn level.
const level_arb = fc.option(fc.integer({ min: 1, max: 100 }));

// An FF filter: the FF scale starts at 1, and settings use values such as
// 2.5. Wider values stand for a hand edit.
const ff_arb = fc
  .oneof(
    fc.constantFrom(1, 1.5, 2, 2.5, 3, 5),
    fc.double({ min: -10, max: 100, noNaN: true }),
  )
  .map(no_neg_zero);

// The filters the chain button saves with its targets. Types come from
// CachedTargets["filters"] in src/utils/ffconfig.ts.
const filters_arb: fc.Arbitrary<Filters> = fc.record({
  minlevel: level_arb,
  maxlevel: level_arb,
  minff: fc.option(ff_arb),
  maxff: ff_arb,
  inactive: fc.boolean(),
  factionless: fc.boolean(),
});

// A second value for each field, to change one filter.
const field_value_arb: { [F in FilterField]: fc.Arbitrary<Filters[F]> } = {
  minlevel: level_arb,
  maxlevel: level_arb,
  minff: fc.option(ff_arb),
  maxff: ff_arb,
  inactive: fc.boolean(),
  factionless: fc.boolean(),
};

const FILTER_FIELDS = Object.keys(field_value_arb) as FilterField[];

// Each filter and the setting it comes from.
function write_filter_settings(f: Filters): void {
  ffconfig.chain_min_level = f.minlevel;
  ffconfig.chain_max_level = f.maxlevel;
  ffconfig.chain_min_ff = f.minff;
  ffconfig.chain_max_ff = f.maxff;
  ffconfig.chain_inactive = f.inactive;
  ffconfig.chain_factionless = f.factionless;
}

const with_field = <F extends FilterField>(
  f: Filters,
  field: F,
  value: Filters[F],
): Filters => ({ ...f, [field]: value });

// ============================================================================
// Target rotation
// ============================================================================

describe("chain button target rotation", () => {
  // Known bug #106: a stored index below 0 or not whole reads past the list,
  // so the press gives null while targets exist. It owns every case whose
  // start is negative or not an integer.
  const NEGATIVE_OR_FRACTION = {
    issue: "https://github.com/xentac/FFScouter/issues/106",
    example: [{ start: -1, targets: targets_of(1) }] as [RotationCase],
    applies: ({ start }: RotationCase) => start < 0 || !Number.isInteger(start),
  };

  // Rule: while the cache holds targets, a press gives one of them, for any
  // stored index. Source: get_random_chain_target returns null only for an
  // empty cache, and get_next_target_index reads an index past the list as 0
  // (`val < maxLen ? val : 0`). The ffconfig getters check types, not ranges.
  prop_with_known_bugs([rotation_case_arb], [NEGATIVE_OR_FRACTION], {
    examples: [[{ start: 3, targets: targets_of(2) }]],
  })("a press gives a cached target for any stored index", (c) => {
    store_rotation(c);
    const got = get_random_chain_target();
    expect(got).not.toBeNull();
    expect(c.targets.map((t) => t.player_id)).toContain(got?.player_id);
  });

  // Known bug #107: a stored index at or past the end of the list gives the
  // first target, and then the first target again, so the last target is
  // skipped in that round. It owns every case whose start is a whole number
  // at or past the list length.
  const PAST_END = {
    issue: "https://github.com/xentac/FFScouter/issues/107",
    example: [{ start: 2, targets: targets_of(2) }] as [RotationCase],
    applies: ({ start, targets }: RotationCase) =>
      Number.isInteger(start) && start >= targets.length,
  };

  // Rule: pressing the button once per target visits every target, and the
  // rotation then repeats with the list length as its period. Source: the
  // ticket lead for #86 and get_next_target_index, which moves to the next
  // index and wraps to 0 at the end of the list.
  prop_with_known_bugs([rotation_case_arb], [NEGATIVE_OR_FRACTION, PAST_END], {
    // Start on the last target of a short list: an off-by-one at the wrap
    // shows here at once.
    examples: [
      [{ start: 1, targets: targets_of(2) }],
      [{ start: 2, targets: targets_of(3) }],
    ],
  })("one press per target visits every target, then repeats", (c) => {
    store_rotation(c);
    const len = c.targets.length;
    const ids = Array.from(
      { length: 2 * len },
      () => get_random_chain_target()?.player_id ?? null,
    );
    const first_round = ids.slice(0, len);
    expect(new Set(first_round)).toEqual(
      new Set(c.targets.map((t) => t.player_id)),
    );
    expect(ids.slice(len)).toEqual(first_round);
  });
});

// ============================================================================
// Filters
// ============================================================================

describe("chain button filters", () => {
  // Rule: the same filters are not a change. Source: filters_changed, which
  // the button uses to refetch only when the filters change. The copy goes
  // through structuredClone, as a stored cache does, so identity cannot
  // decide.
  test.prop([filters_arb])("the same filters are not a change", (f) => {
    expect(filters_changed(f, structuredClone(f))).toBe(false);
  });

  for (const field of FILTER_FIELDS) {
    // Rule: filters that differ in one field are a change, in either order.
    // Source: CachedTargets["filters"], whose six fields are all filters the
    // targets API takes, and the function name filters_changed. Precondition:
    // the new value differs from the old one; equal values return early.
    test.prop([filters_arb, field_value_arb[field]])(
      `filters that differ in ${field} are a change, in either order`,
      (a, value) => {
        if (Object.is(a[field], value)) return;
        const b = with_field(a, field, value);
        expect(filters_changed(a, b)).toBe(true);
        expect(filters_changed(b, a)).toBe(true);
      },
    );
  }

  // Rule: the filters saved with the targets read back as the active filters,
  // so a reload with the same settings does not refetch. Source: the
  // "ff-config-updated" listener and update_ff_targets, which save
  // get_active_filters() with the targets and later compare them with
  // filters_changed. Each filter is its own chain setting.
  test.prop([filters_arb])(
    "saved filters read back unchanged with the same settings",
    (f) => {
      write_filter_settings(f);
      expect(get_active_filters()).toEqual(f);
      ffconfig.chain_targets = {
        targets: [],
        expiry: Date.UTC(2026, 0, 8),
        filters: get_active_filters(),
      };
      const saved = ffconfig.chain_targets?.filters;
      expect(saved).toBeDefined();
      if (saved === undefined) return;
      expect(filters_changed(saved, get_active_filters())).toBe(false);
    },
  );

  for (const field of FILTER_FIELDS) {
    // Rule: a change to one chain setting after a fetch is a filter change,
    // so the button refetches. Source: the "ff-config-updated" listener
    // ("Check if filters changed to trigger immediate update").
    // Precondition: the new value differs from the old one.
    test.prop([filters_arb, field_value_arb[field]])(
      `a change to the ${field} setting is a filter change`,
      (f, value) => {
        if (Object.is(f[field], value)) return;
        write_filter_settings(f);
        ffconfig.chain_targets = {
          targets: [],
          expiry: Date.UTC(2026, 0, 8),
          filters: get_active_filters(),
        };
        write_filter_settings(with_field(f, field, value));
        const saved = ffconfig.chain_targets?.filters;
        expect(saved).toBeDefined();
        if (saved === undefined) return;
        expect(filters_changed(saved, get_active_filters())).toBe(true);
      },
    );
  }
});
