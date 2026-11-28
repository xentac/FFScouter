// Properties for the pure view model of the FFScouter Bounties board: the
// rows it shows, their order, the quick filters, the Board Target Status
// view, the FF ids it loads, and the error text it shows. The rules come from
// the Bounty Board Modal and Board Target Status terms in CONTEXT.md and from
// the comments in bounty-board-rows.ts.
import { fc, test } from "@fast-check/vitest";
import {
  type BountyBoardMember,
  type BountyBoardTarget,
  type BountyTargetStatus,
  type BountyTier,
  FFApiError,
  type FFError,
} from "@utils/api";
import { format_suffix_number, parse_suffix_number } from "@utils/strings";
import type { FFData, PlayerId, TornTimestampSec } from "@utils/types";
import { ff_data_arb } from "@utils/types.arbitraries";
import { expect } from "vitest";
import { prop_with_known_bugs } from "../tests/known-bugs";
import {
  api_error_message,
  type BoardRowModel,
  type BountyFilterValues,
  build_board_view,
  classify_board_error,
  ff_ids_to_load,
  format_tier_label,
  is_status_available,
  NO_FILTERS,
  type PlayerRowModel,
  resolve_board_status,
} from "./bounty-board-rows";

// ============================================================================
// Arbitraries
// ============================================================================

// Player and faction ids from a small pool, so that FF lookups hit, one
// player is both a player target and a faction member, and a player id
// equals a faction id. Real ids are positive integers.
const player_id_arb = fc.integer({ min: 1, max: 6 });
const faction_id_arb = fc.integer({ min: 1, max: 6 });

// The board's clock, in Torn seconds. A Board Target Status end time is drawn
// near it, so that "ends now", "ended 1 s ago", and "ends in 1 s" all occur.
const NOW: TornTimestampSec = 1_770_000_000;
const now_arb = fc.integer({ min: NOW - 100, max: NOW + 100 });

// The states that CONTEXT.md names, plus Federal (a state the view does not
// list), the empty string, and any text: a state string the script does not
// recognize is shown as is.
const state_arb = fc.oneof(
  fc.constantFrom(
    "Okay",
    "Hospital",
    "Jail",
    "Traveling",
    "Abroad",
    "Fallen",
    "Federal",
  ),
  fc.constant(null),
  fc.constant(""),
  fc.string({ maxLength: 8 }),
);

// Torn sends 0 rather than null when there is no timer, and null means not
// checked yet. Otherwise the end time is near the board's clock.
const until_arb = fc.oneof(
  fc.constant(null),
  fc.constant(0),
  fc.integer({ min: NOW - 200, max: NOW + 200 }),
);

// A Board Target Status as the board sends it, or null or absent (an older
// response, or a target that was never checked).
const status_arb: fc.Arbitrary<BountyTargetStatus | null | undefined> =
  fc.oneof(
    fc.constant(undefined),
    fc.constant(null),
    fc.record({
      state: state_arb,
      description: fc.option(fc.string({ maxLength: 8 })),
      until: until_arb,
    }),
  );

// Estimates in steps of 10^8, so that an estimate often equals a stats
// limit. Null and an unavailable estimate both occur, and an unavailable
// estimate can still carry a number.
const estimate_arb = fc.option(
  fc.integer({ min: 0, max: 10 }).map((n) => n * 10 ** 8),
);
const STATS_LIMIT_ARB = fc.option(
  fc.integer({ min: 0, max: 11 }).map((n) => n * 10 ** 8),
);

// Whole FF values, so that an FF often equals an FF limit, plus some
// fractions. Real FF values are 1 or more.
const ff_value_arb = fc.oneof(
  fc.integer({ min: 1, max: 10 }),
  fc.double({ min: 1, max: 10, noNaN: true }),
);
const ff_limit_arb = fc.option(
  fc.oneof(
    fc.integer({ min: 1, max: 11 }),
    fc.double({ min: 1, max: 11, noNaN: true }),
  ),
);

// A tier ladder of 1 to 4 tiers in any order. Prices are whole dollars, in
// steps of $100k so that two targets can tie on top price.
const tiers_arb: fc.Arbitrary<BountyTier[]> = fc.array(
  fc.record({
    price_per_hit: fc.integer({ min: 1, max: 20 }).map((n) => n * 100_000),
    quantity_remaining: fc.integer({ min: 1, max: 50 }),
  }),
  { minLength: 1, maxLength: 4 },
);

// The board disables a target per viewer: "buyer" (the viewer's own bounty),
// "target", or "member".
const disabled_arb = fc.constantFrom(
  { disabled: false, disabled_reason: null },
  { disabled: true, disabled_reason: "buyer" as const },
  { disabled: true, disabled_reason: "target" as const },
  { disabled: true, disabled_reason: "member" as const },
);

// A faction member as the board sends it: an estimate that can be null or
// unavailable, and a cached status that can be absent.
const member_arb: fc.Arbitrary<BountyBoardMember> = fc.record(
  {
    player_id: player_id_arb,
    name: fc.string({ maxLength: 6 }),
    estimate: estimate_arb,
    estimate_available: fc.boolean(),
    status: status_arb,
    status_last_checked: fc.option(now_arb),
  },
  { requiredKeys: ["player_id", "name", "estimate", "estimate_available"] },
);

type RawTarget =
  | {
      kind: "player";
      player_id: PlayerId;
      estimate: number | null | undefined;
      estimate_available: boolean | null | undefined;
      status: BountyTargetStatus | null | undefined;
    }
  | {
      kind: "faction";
      faction_id: number;
      members: BountyBoardMember[] | null | undefined;
    };

// The raw fields of one player or faction target, before target_of adds the
// tier ladder and the disabled state. A player target's optional fields can
// be null or absent, as in older responses.
const raw_target_arb: fc.Arbitrary<RawTarget> = fc.oneof(
  fc.record({
    kind: fc.constant("player" as const),
    player_id: player_id_arb,
    estimate: fc.oneof(estimate_arb, fc.constant(undefined)),
    estimate_available: fc.oneof(
      fc.boolean(),
      fc.constant(null),
      fc.constant(undefined),
    ),
    status: status_arb,
  }),
  fc.record({
    kind: fc.constant("faction" as const),
    faction_id: faction_id_arb,
    // A memberless card occurs: null, absent, or an empty list.
    members: fc.oneof(
      fc.array(member_arb, { maxLength: 4 }),
      fc.constant(null),
      fc.constant(undefined),
    ),
  }),
);

// One board target from its raw fields. max_price_per_hit is the top tier,
// as the board sends it.
function target_of(
  raw: RawTarget,
  tiers: BountyTier[],
  disabled: {
    disabled: boolean;
    disabled_reason: BountyBoardTarget["disabled_reason"];
  },
): BountyBoardTarget {
  const common = {
    tiers,
    max_price_per_hit: Math.max(...tiers.map((t) => t.price_per_hit)),
    total_remaining: tiers.reduce((sum, t) => sum + t.quantity_remaining, 0),
    first_activated_at: NOW - 1000,
    updated_at: NOW - 10,
    ...disabled,
  };
  if (raw.kind === "player") {
    return {
      ...common,
      target_player_id: raw.player_id,
      target_faction_id: null,
      target_name: `P${raw.player_id}`,
      estimate: raw.estimate,
      estimate_available: raw.estimate_available,
      status: raw.status,
    };
  }
  // Member ids are unique within one faction: a player is in one faction
  // once.
  const members =
    raw.members == null
      ? raw.members
      : raw.members.filter(
          (m, i, all) =>
            all.findIndex((o) => o.player_id === m.player_id) === i,
        );
  return {
    ...common,
    target_player_id: null,
    target_faction_id: raw.faction_id,
    target_faction_name: `F${raw.faction_id}`,
    target_faction_tag: null,
    target_name: `F${raw.faction_id}`,
    members,
  };
}

function identity(target: BountyBoardTarget): string {
  return target.target_faction_id != null
    ? `f${target.target_faction_id}`
    : `p${target.target_player_id}`;
}

// A board as the API sends it. The board lists open bounties per target:
// several bounties on one player or faction come as one target with a tier
// ladder, so each player and each faction is one target at most.
const targets_arb: fc.Arbitrary<BountyBoardTarget[]> = fc
  .array(
    fc.record({
      raw: raw_target_arb,
      tiers: tiers_arb,
      disabled: disabled_arb,
    }),
    {
      maxLength: 8,
    },
  )
  .map((items) => {
    const targets = items.map(({ raw, tiers, disabled }) =>
      target_of(raw, tiers, disabled),
    );
    return targets.filter(
      (t, i) => targets.findIndex((o) => identity(o) === identity(t)) === i,
    );
  });

// The FF lookup from the batched stats cache: no data or an estimate for
// some of the players. It holds one entry for each player at most.
const ff_lookup_arb: fc.Arbitrary<ReadonlyMap<PlayerId, FFData>> = fc
  .array(ff_data_arb({ player_id: player_id_arb, fair_fight: ff_value_arb }), {
    maxLength: 6,
  })
  .map((list) => new Map(list.map((d) => [d.player_id, d])));

// The three quick filters as the modal parses them: each limit is null (not
// set) or a number.
const filters_arb: fc.Arbitrary<BountyFilterValues> = fc.record({
  stats_less_than: STATS_LIMIT_ARB,
  ff_less_than: ff_limit_arb,
  hide_unavailable: fc.boolean(),
});

function tighter(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

// A pair of filters where the second is as strict as the first or stricter:
// each limit is the same or lower, a limit that was not set can be set, and
// "Hide unavailable" can turn on.
const filter_pair_arb = fc
  .record({ loose: filters_arb, extra: filters_arb })
  .map(({ loose, extra }) => ({
    loose,
    strict: {
      stats_less_than: tighter(loose.stats_less_than, extra.stats_less_than),
      ff_less_than: tighter(loose.ff_less_than, extra.ff_less_than),
      hide_unavailable: loose.hide_unavailable || extra.hide_unavailable,
    },
  }));

// One render of the board: the targets, the FF lookup, the quick filters,
// and the Torn clock, as the modal passes them to build_board_view.
const board_arb = fc.record({
  targets: targets_arb,
  ff_lookup: ff_lookup_arb,
  filters: filters_arb,
  now: now_arb,
});

// ============================================================================
// Helpers
// ============================================================================

function shown(target: BountyBoardTarget): boolean {
  return !target.disabled || target.disabled_reason === "buyer";
}

function top_keys(rows: BoardRowModel[]): string[] {
  return rows.map((r) => r.row_key);
}

function all_player_rows(rows: BoardRowModel[]): PlayerRowModel[] {
  return rows.flatMap((r) => (r.kind === "player" ? [r] : r.members));
}

// The row for each player row and member row, keyed by the target identity
// and the player, so that a rule can find "the row of this member".
function present_players(rows: BoardRowModel[]): Set<string> {
  const out = new Set<string>();
  for (const row of rows) {
    if (row.kind === "player") {
      out.add(`p${row.player_id}`);
    } else {
      for (const m of row.members) out.add(`f${row.faction_id}:${m.player_id}`);
    }
  }
  return out;
}

// One player row or member row of the board, with the fields the filters
// read.
type Hittable = {
  where: string;
  player_id: PlayerId;
  estimate: number | null | undefined;
  estimate_available: boolean | null | undefined;
  status: BountyTargetStatus | null | undefined;
};

function hittables(target: BountyBoardTarget): Hittable[] {
  if (target.target_faction_id != null) {
    return (target.members ?? []).map((m) => ({
      where: `f${target.target_faction_id}:${m.player_id}`,
      player_id: m.player_id,
      estimate: m.estimate,
      estimate_available: m.estimate_available,
      status: m.status,
    }));
  }
  return [
    {
      where: `p${target.target_player_id}`,
      player_id: target.target_player_id as PlayerId,
      estimate: target.estimate,
      estimate_available: target.estimate_available,
      status: target.status,
    },
  ];
}

// "Unknown" as CONTEXT.md and the BountyFilterValues comments use it.
const estimate_known = (h: Hittable): h is Hittable & { estimate: number } =>
  h.estimate_available === true && h.estimate != null;

function known_ff(
  ff_lookup: ReadonlyMap<PlayerId, FFData>,
  id: PlayerId,
): number | null {
  const ff = ff_lookup.get(id);
  return ff && !ff.no_data ? ff.fair_fight : null;
}

const status_unknown = (s: BountyTargetStatus | null | undefined): boolean =>
  s == null || !s.state;

// ============================================================================
// Properties: build_board_view
// ============================================================================

// Rule: rows are ordered by top price per hit, descending, and a row's tier
// ladder is ordered by price, descending. Source: Bounty Board Modal in
// CONTEXT.md ("the board answers what pays best?") and sort_tiers. Prices,
// not positions: two targets can tie on top price.
test.prop([board_arb])(
  "rows and tier ladders are sorted by price, highest first",
  ({ targets, ff_lookup, filters, now }) => {
    const rows = build_board_view(targets, ff_lookup, filters, now);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1]?.max_price_per_hit).toBeGreaterThanOrEqual(
        rows[i]?.max_price_per_hit as number,
      );
    }
    const ladders = [
      ...rows.map((r) => r.tiers),
      ...all_player_rows(rows).map((r) => r.tiers),
    ];
    for (const tiers of ladders) {
      for (let i = 1; i < tiers.length; i++) {
        expect(tiers[i - 1]?.price_per_hit).toBeGreaterThanOrEqual(
          tiers[i]?.price_per_hit as number,
        );
      }
    }
  },
);

// Rule: with no filters set, the board shows each shown target as one row
// and each faction member as one member row, and nothing else. A target
// disabled because the viewer is the target or in the targeted faction stays
// hidden. The viewer's own bounty (reason "buyer") is shown and marked.
// Source: Bounty Board Modal in CONTEXT.md and the is_own_bounty comment.
test.prop([targets_arb, ff_lookup_arb, now_arb])(
  "with no filters, every shown target and member is one row and no hidden one is",
  (targets, ff_lookup, now) => {
    const rows = build_board_view(targets, ff_lookup, NO_FILTERS, now);
    const want = targets.filter(shown);
    expect(rows.length).toBe(want.length);
    for (const target of want) {
      const row = rows.find((r) =>
        target.target_faction_id != null
          ? r.kind === "faction" && r.faction_id === target.target_faction_id
          : r.kind === "player" && r.player_id === target.target_player_id,
      );
      expect(row).toBeDefined();
      expect(row?.own_bounty).toBe(target.disabled);
      if (row?.kind === "faction") {
        expect(row.members.map((m) => m.player_id)).toEqual(
          (target.members ?? []).map((m) => m.player_id),
        );
        for (const m of row.members) expect(m.own_bounty).toBe(target.disabled);
      }
    }
  },
);

// Rule: a stricter filter shows a subset of the rows. Each filter hides a
// row only for a known value at or above its limit, so a lower limit, a new
// limit, or turning on "Hide unavailable" can only hide more. This holds for
// the faction cards and for the members inside each card. Source: the
// BountyFilterValues comments.
test.prop([targets_arb, ff_lookup_arb, filter_pair_arb, now_arb])(
  "a stricter filter shows a subset of the rows and members",
  (targets, ff_lookup, { loose, strict }, now) => {
    const loose_rows = build_board_view(targets, ff_lookup, loose, now);
    const strict_rows = build_board_view(targets, ff_lookup, strict, now);
    const loose_keys = new Set(top_keys(loose_rows));
    for (const key of top_keys(strict_rows)) expect(loose_keys).toContain(key);
    const loose_players = present_players(loose_rows);
    for (const p of present_players(strict_rows)) {
      expect(loose_players).toContain(p);
    }
  },
);

// Rule: an unknown estimate, FF, or status never hides a row (unknown is
// not stronger, unknown is not unavailable). Each filter hides a row only
// when its value is known and at or above the limit ("less than"), and "Hide
// unavailable" hides only a status that says the target cannot be hit now.
// The rule applies to the viewer's own dimmed rows like any other row.
// Source: the BountyFilterValues comments and Board Target Status in
// CONTEXT.md. The status view is the module's own resolve_board_status: the
// label and the filter read it so that they never disagree. Its rules have
// their own property below. Precondition: faction cards are checked through
// their members, and the card rule has its own property.
test.prop([board_arb])(
  "a row is hidden only by a known value at or above a limit, or a known unavailable status",
  ({ targets, ff_lookup, filters, now }) => {
    const present = present_players(
      build_board_view(targets, ff_lookup, filters, now),
    );
    const shown_targets = targets.filter(shown);
    for (const target of shown_targets) {
      for (const h of hittables(target)) {
        const ff = known_ff(ff_lookup, h.player_id);
        const hidden_by_stats =
          filters.stats_less_than !== null &&
          estimate_known(h) &&
          h.estimate >= filters.stats_less_than;
        const hidden_by_ff =
          filters.ff_less_than !== null &&
          ff !== null &&
          ff >= filters.ff_less_than;
        const hidden_by_status =
          filters.hide_unavailable &&
          !status_unknown(h.status) &&
          !is_status_available(resolve_board_status(h.status, now));
        const want = !(hidden_by_stats || hidden_by_ff || hidden_by_status);
        expect({ where: h.where, shown: present.has(h.where) }).toEqual({
          where: h.where,
          shown: want,
        });
        // Unknown values never hide, whatever the filters.
        if (!estimate_known(h) && ff === null && status_unknown(h.status)) {
          expect(present.has(h.where)).toBe(true);
        }
      }
    }
  },
);

// Rule: a faction card whose every member is filtered out is itself
// filtered out, and a memberless card (for example a truncated payload)
// stays visible under any filters. Source: the comment in build_board_view.
test.prop([board_arb])(
  "a faction card is hidden only when it had members and every member is hidden",
  ({ targets, ff_lookup, filters, now }) => {
    const rows = build_board_view(targets, ff_lookup, filters, now);
    const shown_targets = targets.filter(shown);
    for (const target of shown_targets) {
      if (target.target_faction_id == null) continue;
      const card = rows.find(
        (r) =>
          r.kind === "faction" && r.faction_id === target.target_faction_id,
      );
      const had_members = (target.members ?? []).length > 0;
      if (!had_members) {
        expect(card).toBeDefined();
      } else if (card?.kind === "faction") {
        expect(card.members.length).toBeGreaterThan(0);
      }
    }
  },
);

// Rule: each row key is unique across the whole board: player rows, faction
// cards, and member rows. React keys the rows by it, and the modal keeps the
// expanded tier ladders and pending claims in sets keyed by it. Precondition:
// the board lists each player and each faction as one target at most (the
// API groups several bounties on one target into its tier ladder), and a
// faction lists each member once. Source: row_key in PlayerRowModel and
// FactionCardModel, and the #55 survey.
test.prop([board_arb])(
  "row keys are unique across player rows, faction cards, and members",
  ({ targets, ff_lookup, filters, now }) => {
    const rows = build_board_view(targets, ff_lookup, filters, now);
    const keys = [
      ...top_keys(rows),
      ...rows.flatMap((r) => (r.kind === "faction" ? top_keys(r.members) : [])),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  },
);

// ============================================================================
// Properties: ff_ids_to_load
// ============================================================================

// Rule: the board loads FF for every enabled player target and for the
// members of the faction cards that the viewer expanded, and for no one
// else: a collapsed roster is not looked up, and the viewer's own bounties
// are disabled, so no FF is fetched for them. Source: the comment on
// ff_ids_to_load.
test.prop([targets_arb, fc.array(faction_id_arb, { maxLength: 6 })])(
  "FF is loaded for enabled player targets and expanded members only",
  (targets, expanded) => {
    const got = new Set(ff_ids_to_load(targets, expanded));
    const want = new Set<PlayerId>();
    for (const t of targets) {
      if (t.disabled) continue;
      if (t.target_faction_id != null) {
        if (expanded.includes(t.target_faction_id)) {
          const members = t.members ?? [];
          for (const m of members) want.add(m.player_id);
        }
      } else if (t.target_player_id != null) {
        want.add(t.target_player_id);
      }
    }
    const by_id = (a: PlayerId, b: PlayerId) => a - b;
    expect([...got].sort(by_id)).toEqual([...want].sort(by_id));
  },
);

// ============================================================================
// Properties: resolve_board_status and is_status_available
// ============================================================================

// A status and the board's clock. Half the time the clock sits within 2 s of
// the status end time, so that a timer that ends now, 1 s ago, or in 1 s
// occurs often. Random clocks almost never land on the end time.
const status_case_arb = fc
  .record({
    status: status_arb,
    now: now_arb,
    near: fc.option(fc.integer({ min: -2, max: 2 })),
  })
  .map(({ status, now, near }) => ({
    status,
    now: near !== null && status?.until ? status.until + near : now,
  }));

// Rule, from Board Target Status in CONTEXT.md:
// - Missing status data, or a never-checked state, is unknown, and unknown
//   counts as available.
// - Only Hospital and Jail count down. A Hospital or Jail timer that has
//   passed reads "Okay?" and counts as available. A running one is
//   unavailable, with the time left until its end.
// - Traveling never counts down: it is unavailable whatever its end time.
// - Abroad and Fallen are unavailable. Okay is available.
// - A state the script does not recognize is shown as is and counts as
//   available.
// The resolver reads any status without throwing.
test.prop([status_case_arb])(
  "a Board Target Status resolves to the label and availability CONTEXT.md gives",
  ({ status, now }) => {
    const view = resolve_board_status(status, now);
    const available = is_status_available(view);
    const state = status?.state;
    const until = status?.until;
    if (!state) {
      expect(view.kind).toBe("unknown");
      expect(available).toBe(true);
      return;
    }
    if (state === "Hospital" || state === "Jail") {
      if (until != null && until > 0) {
        if (until <= now) {
          expect(view.kind).toBe("okay_guess");
          expect(available).toBe(true);
        } else {
          expect(view).toEqual({
            kind: "timed",
            state,
            remaining: until - now,
          });
          expect(available).toBe(false);
        }
      } else {
        expect(available).toBe(false);
      }
      return;
    }
    if (["Traveling", "Abroad", "Fallen"].includes(state)) {
      expect(view.kind).toBe("static");
      expect(available).toBe(false);
      return;
    }
    if (state === "Okay") {
      expect(view.kind).toBe("okay");
    } else {
      expect(view).toEqual({ kind: "static", state, unavailable: false });
    }
    expect(available).toBe(true);
  },
);

// ============================================================================
// Properties: format_tier_label
// ============================================================================

// Rule: a tier label reads "$<price> × <quantity>", for example
// "$500k × 6", with the price as a suffix-number label. The price part
// reads back to the same label, and the quantity part reads back to the
// quantity. Source: the tier ladder in the Bounty Board Modal term in
// CONTEXT.md, and format_suffix_number. Compare labels, not numbers: a label
// rounds the price.
test.prop([
  fc.record({
    price_per_hit: fc.integer({ min: 1, max: 10 ** 12 }),
    quantity_remaining: fc.integer({ min: 0, max: 10 ** 6 }),
  }),
])("a tier label reads back to its price label and quantity", (tier) => {
  const label = format_tier_label(tier);
  const match = label.match(/^\$(.+) × (\d+)$/);
  expect(match).not.toBeNull();
  const [, price = "", quantity = ""] = match as RegExpMatchArray;
  const parsed = parse_suffix_number(price);
  expect(parsed).not.toBeNull();
  expect(format_suffix_number(parsed as number)).toBe(price);
  expect(format_suffix_number(parsed as number)).toBe(
    format_suffix_number(tier.price_per_hit),
  );
  expect(Number(quantity)).toBe(tier.quantity_remaining);
});

// ============================================================================
// Properties: api_error_message and classify_board_error
// ============================================================================

// An FFError as the API sends it, or a near-valid one: a code from the
// ones the board knows and some others, and error text that can be empty or
// missing. A malformed body reaches the error with any shape.
const ff_error_arb: fc.Arbitrary<FFError | undefined> = fc.oneof(
  fc.constant(undefined),
  fc.record({
    code: fc.oneof(fc.constantFrom(6, 21, 86, 99), fc.integer()),
    error: fc.oneof(fc.string({ maxLength: 10 }), fc.constant("")),
  }),
  fc
    .record({ code: fc.constantFrom(6, 86, 2) }, { requiredKeys: [] })
    .map((e) => e as FFError),
);

// What a board fetch can reject with: an FFApiError with or without an API
// error, the "No API key configured" Error, another Error, or any thrown
// value.
const thrown_arb: fc.Arbitrary<unknown> = fc.oneof(
  fc
    .record({
      message: fc.string({ maxLength: 10 }),
      ff_api_error: ff_error_arb,
    })
    .map(
      ({ message, ff_api_error }) =>
        new FFApiError(message, ff_api_error ? { ff_api_error } : undefined),
    ),
  fc.constant(new Error("No API key configured")),
  fc.string({ maxLength: 10 }).map((m) => new Error(m)),
  fc.anything(),
);

// Known bug https://github.com/xentac/FFScouter/issues/87: it owns a thrown
// value that is not an Error and that String() cannot convert, for example
// an object whose toString is not a function.
const unconvertible = (err: unknown): boolean => {
  if (err instanceof Error) return false;
  try {
    String(err);
    return false;
  } catch {
    return true;
  }
};
const BUG_87 = {
  issue: "https://github.com/xentac/FFScouter/issues/87",
  example: [{ toString: [] }] as [unknown],
  applies: unconvertible,
};

// Rule: a toast reads the API's own error text when the error carries one,
// and otherwise the error's message, or the thrown value as text. The
// message is always a string, and reading it never throws. Source: the
// comment on api_error_message. The thrown value is unknown, so the function
// must be total.
prop_with_known_bugs<[unknown]>([thrown_arb], [BUG_87])(
  "an error message is the API's own text when there is one, and always a string",
  (err) => {
    const message = api_error_message(err);
    expect(typeof message).toBe("string");
    if (err instanceof FFApiError && err.ff_api_error?.error) {
      expect(message).toBe(err.ff_api_error.error);
    } else if (err instanceof Error) {
      expect(message).toBe(err.message);
    }
  },
);

// Rule: an FFApiError with code 86 is the consent state, with code 6 an
// unregistered key, and the "No API key configured" Error a missing key.
// Any other error is an error phase with the toast text of
// api_error_message. Source: Bounty Policy Consent in CONTEXT.md and the
// codes in classify_board_error.
prop_with_known_bugs<[unknown]>([thrown_arb], [BUG_87])(
  "a board error maps to consent, a key state, or an error with its message",
  (err) => {
    const phase = classify_board_error(err);
    const code = err instanceof FFApiError ? err.ff_api_error?.code : undefined;
    if (code === 86) {
      expect(phase).toEqual({ phase: "consent" });
    } else if (code === 6) {
      expect(phase).toEqual({ phase: "key_unregistered" });
    } else if (
      !(err instanceof FFApiError) &&
      err instanceof Error &&
      err.message === "No API key configured"
    ) {
      expect(phase).toEqual({ phase: "key_missing" });
    } else {
      expect(phase).toEqual({
        phase: "error",
        message: api_error_message(err),
      });
    }
  },
);
