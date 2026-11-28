// Properties for the Attack Page Bounty Row lookup in bounty_match.ts. The
// rules come from the comments in bounty_match.ts and from the Attack Page
// Bounty Row and FFScouter Bounty terms in CONTEXT.md.
import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import { prop_with_known_bugs } from "../tests/known-bugs";
import type { BountyBoardTarget, BountyTier } from "./api";
import {
  type BountyMatch,
  find_bounty_match,
  sort_tiers,
} from "./bounty_match";
import type { PlayerId } from "./types";

// A few player IDs only, so the attack target is often on a bounty, often a
// member of more than one bountied faction, and sometimes on several player
// bounties at once, as the board allows.
const player_id_arb = fc.integer({ min: 1, max: 6 });

// A few faction IDs only, so two faction bounties can name the same faction.
const faction_id_arb = fc.integer({ min: 1, max: 3 });

// A Torn player is in one faction at most. Player p is in faction
// ((p - 1) % 3) + 1, so no player is a member of two factions.
const faction_of = (player_id: PlayerId) => ((player_id - 1) % 3) + 1;

// Prices are whole dollars. A few round prices make equal prices between
// bounties common, which is where the tie rules apply.
const price_arb = fc.constantFrom(100_000, 250_000, 500_000, 700_000);

// One price step of a bounty, as the board gives it.
const tier_arb: fc.Arbitrary<BountyTier> = fc.record({
  price_per_hit: price_arb,
  quantity_remaining: fc.integer({ min: 0, max: 20 }),
});

// The tiers of one bounty, in any order. The board gives at least one tier.
const tiers_arb = fc.array(tier_arb, { minLength: 1, maxLength: 4 });

// Any tier list for sort_tiers, with wide prices so equal and distinct prices
// both occur, and an empty list.
const any_tiers_arb = fc.array(
  fc.record({
    price_per_hit: fc.oneof(price_arb, fc.integer({ min: 0, max: 10 ** 9 })),
    quantity_remaining: fc.integer({ min: 0, max: 20 }),
  }),
  { maxLength: 8 },
);

// Every disabled reason the board sends. A disabled target always has one.
const disabled_arb = fc.oneof(
  { weight: 3, arbitrary: fc.constant({ disabled: false, reason: null }) },
  fc.record({
    disabled: fc.constant(true),
    reason: fc.constantFrom("buyer", "target", "member"),
  }),
) as fc.Arbitrary<{
  disabled: boolean;
  reason: BountyBoardTarget["disabled_reason"];
}>;

// The raw fields of one board target. A player target names one player. A
// faction target lists its members, which the board gives in full. The
// member list keeps only the players in that faction.
const raw_target_arb = fc.record({
  kind: fc.constantFrom("player", "faction"),
  player_id: player_id_arb,
  faction_id: faction_id_arb,
  member_ids: fc.uniqueArray(player_id_arb, { maxLength: 4 }),
  tiers: tiers_arb,
  total_remaining: fc.integer({ min: 0, max: 100 }),
  disabled: disabled_arb,
});

type RawTarget =
  typeof raw_target_arb extends fc.Arbitrary<infer T> ? T : never;

// Maps the raw fields to the board's shape. max_price_per_hit is the top
// tier price, as the board computes it.
function target_of(raw: RawTarget): BountyBoardTarget {
  const common = {
    target_name: `target-${raw.kind}-${raw.player_id}-${raw.faction_id}`,
    tiers: raw.tiers,
    max_price_per_hit: Math.max(...raw.tiers.map((t) => t.price_per_hit)),
    total_remaining: raw.total_remaining,
    first_activated_at: 1_700_000_000,
    updated_at: 1_700_000_000,
    disabled: raw.disabled.disabled,
    disabled_reason: raw.disabled.reason,
  };
  if (raw.kind === "player") {
    return { ...common, target_player_id: raw.player_id };
  }
  return {
    ...common,
    target_faction_id: raw.faction_id,
    target_player_id: null,
    members: raw.member_ids
      .filter((player_id) => faction_of(player_id) === raw.faction_id)
      .map((player_id) => ({
        player_id,
        name: `member-${player_id}`,
        estimate: null,
        estimate_available: false,
      })),
  };
}

// The board's targets, up to 6, a size the real board reaches.
const targets_arb = fc.array(raw_target_arb.map(target_of), { maxLength: 6 });

// Does this bounty cover the player? From CONTEXT.md, Attack Page Bounty Row:
// the attack target's ID is matched against player targets and faction
// member lists.
function covers_player(target: BountyBoardTarget, player_id: PlayerId) {
  if (target.target_faction_id != null) {
    return (target.members ?? []).some((m) => m.player_id === player_id);
  }
  return target.target_player_id === player_id;
}

// The match that one bounty gives, from the BountyMatch comments: a faction
// bounty hints the faction, a player bounty hints the player, the tiers are
// highest price first, and the pool is the bounty's own.
function match_of(target: BountyBoardTarget, player_id: PlayerId): BountyMatch {
  return {
    claim_target:
      target.target_faction_id != null
        ? { target_faction_id: target.target_faction_id }
        : { target_player_id: player_id },
    tiers: [...target.tiers].sort((a, b) => b.price_per_hit - a.price_per_hit),
    total_remaining: target.total_remaining,
  };
}

// The bounties that may win for this player, from the find_bounty_match
// comment: only enabled bounties that cover the player, only those at the
// best price, and only player bounties when a player bounty shares that
// price.
function winners(
  targets: BountyBoardTarget[],
  player_id: PlayerId,
): BountyBoardTarget[] {
  const open = targets.filter(
    (t) => !t.disabled && covers_player(t, player_id),
  );
  const best = Math.max(...open.map((t) => t.max_price_per_hit));
  const top = open.filter((t) => t.max_price_per_hit === best);
  const players = top.filter((t) => t.target_faction_id == null);
  return players.length > 0 ? players : top;
}

// A lookup case: the board, a copy of the board from before the lookup, the
// attack target, and the result.
function match_case_of(targets: BountyBoardTarget[], player_id: PlayerId) {
  const before = structuredClone(targets);
  return {
    targets,
    before,
    player_id,
    match: find_bounty_match(targets, player_id),
  };
}

const match_case = fc
  .record({ targets: targets_arb, player_id: player_id_arb })
  .map(({ targets, player_id }) => match_case_of(targets, player_id));

// Pinned boards for player 1. Random boards reach these cases only in a
// deep run, so the normal suite checks them through `examples`.
function pinned_target(
  kind: "player" | "faction",
  price_per_hit: number,
  total_remaining: number,
): BountyBoardTarget {
  return target_of({
    kind,
    player_id: 1,
    faction_id: faction_of(1),
    member_ids: [1],
    tiers: [{ price_per_hit, quantity_remaining: total_remaining }],
    total_remaining,
    disabled: { disabled: false, reason: null },
  });
}

// A player bounty and a faction bounty that both cover player 1 at the same
// price. The player bounty must win in both orders.
const PLAYER_TIE = pinned_target("player", 500_000, 1);
const FACTION_TIE = pinned_target("faction", 500_000, 2);

// Two player bounties on player 1, the cheaper one first. The second one
// must win.
const CHEAP_FIRST = pinned_target("player", 100_000, 1);
const DEAR_SECOND = pinned_target("player", 700_000, 2);

const PINNED_BOARDS: BountyBoardTarget[][] = [
  [PLAYER_TIE, FACTION_TIE],
  [FACTION_TIE, PLAYER_TIE],
  [CHEAP_FIRST, DEAR_SECOND],
];

// The same board in another order. Each target gets a sort key, and the
// shuffled board is the targets in key order.
const reorder_case = fc
  .record({
    targets: targets_arb,
    keys: fc.array(fc.nat({ max: 100 }), { minLength: 6, maxLength: 6 }),
    player_id: player_id_arb,
  })
  .map(({ targets, keys, player_id }) => {
    const shuffled = targets
      .map((target, i) => ({ target, key: keys[i] ?? 0 }))
      .sort((a, b) => a.key - b.key)
      .map(({ target }) => target);
    return { targets, shuffled, player_id };
  });

type ReorderCase =
  typeof reorder_case extends fc.Arbitrary<infer T> ? T : never;

// Rule: tiers come back highest price first, with the same tiers as the
// input, and the input list is not changed. Source: the sort_tiers comment,
// "Highest price first, so tiers[0] is the top tier the row headlines". The
// input is a bounty's tiers in the shared Bounty Board Cache (CONTEXT.md),
// which every bounty surface reads, so a sort in place would change them.
test.prop([any_tiers_arb])(
  "sort_tiers puts the highest price first and keeps every tier",
  (tiers) => {
    const before = structuredClone(tiers);
    const sorted = sort_tiers(tiers);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i - 1]?.price_per_hit).toBeGreaterThanOrEqual(
        sorted[i]?.price_per_hit ?? 0,
      );
    }
    const key = (t: BountyTier) => `${t.price_per_hit}:${t.quantity_remaining}`;
    const by_key = (a: string, b: string) => a.localeCompare(b);
    expect(sorted.map(key).sort(by_key)).toEqual(before.map(key).sort(by_key));
    expect(tiers).toEqual(before);
  },
);

// Rule: a disabled target never matches, so adding disabled targets to a
// board does not change the match. Source: the find_bounty_match comment,
// "Disabled targets never match".
test.prop([match_case, fc.array(raw_target_arb, { maxLength: 4 })])(
  "a disabled target never changes the match",
  ({ targets, player_id, match }, extra) => {
    const disabled = extra.map((raw) =>
      target_of({ ...raw, disabled: { disabled: true, reason: "buyer" } }),
    );
    expect(find_bounty_match([...disabled, ...targets], player_id)).toEqual(
      match,
    );
    expect(find_bounty_match([...targets, ...disabled], player_id)).toEqual(
      match,
    );
  },
);

// Rule: the match is null exactly when no enabled bounty covers the player.
// Otherwise it is the match of a best-paying bounty, a player bounty winning
// a price tie with a faction bounty. A faction bounty's match hints the
// faction. Sources: the find_bounty_match comment, the BountyMatch comments,
// and CONTEXT.md, Attack Page Bounty Row: "a miss here really means the
// target is on no bounty". Equal-price bounties of the same kind may both
// win: the comment does not choose between them. The lookup does not change
// the board: the module comment calls it "a pure lookup" of Bounty Board
// Cache data. The pinned boards cover a player-faction price tie in both
// orders and a better bounty that comes second.
test.prop([match_case], {
  examples: PINNED_BOARDS.map((board) => [match_case_of(board, 1)]),
})(
  "the match is the best-paying bounty, a player bounty winning a tie",
  ({ targets, before, player_id, match }) => {
    expect(targets).toEqual(before);
    const open = targets.filter(
      (t) => !t.disabled && covers_player(t, player_id),
    );
    if (open.length === 0) {
      expect(match).toBeNull();
      return;
    }
    const allowed = winners(targets, player_id).map((t) =>
      match_of(t, player_id),
    );
    expect(allowed).toContainEqual(match);
  },
);

// The board sends two player bounties on player 1, in two orders. They have
// the same price and different pools.
const TIED_PLAYER_BOUNTIES: ReorderCase = (() => {
  const raw = (total_remaining: number): RawTarget => ({
    kind: "player",
    player_id: 1,
    faction_id: 1,
    member_ids: [],
    tiers: [{ price_per_hit: 100_000, quantity_remaining: total_remaining }],
    total_remaining,
    disabled: { disabled: false, reason: null },
  });
  const a = target_of(raw(1));
  const b = target_of(raw(2));
  return { targets: [a, b], shuffled: [b, a], player_id: 1 };
})();

// Rule: the match does not depend on the order of the board's targets.
// Source: the find_bounty_match comment names the winner by price and kind
// only, and the board is a set of bounties ordered for display.
//
// Known bug #104: two enabled bounties of the same kind that cover the
// player at the best price tie, and the order picks the winner. The bug owns
// the boards where the winning kind has two or more such bounties.
prop_with_known_bugs(
  [reorder_case],
  [
    {
      issue: "https://github.com/xentac/FFScouter/issues/104",
      example: [TIED_PLAYER_BOUNTIES],
      applies: ({ targets, player_id }) =>
        targets.some((t) => !t.disabled && covers_player(t, player_id)) &&
        winners(targets, player_id).length >= 2,
    },
  ],
  // Each pinned board against its reverse order.
  {
    examples: PINNED_BOARDS.map((board) => [
      { targets: board, shuffled: [...board].reverse(), player_id: 1 },
    ]),
  },
)(
  "the match does not depend on the order of the targets",
  ({ targets, shuffled, player_id }) => {
    expect(find_bounty_match(shuffled, player_id)).toEqual(
      find_bounty_match(targets, player_id),
    );
  },
);
