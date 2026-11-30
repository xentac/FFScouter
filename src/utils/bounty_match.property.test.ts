// Property tests for bounty matching and tier ordering in bounty_match.ts.
import { fc, test } from "@fast-check/vitest";
import type { BountyBoardTarget, BountyTier } from "./api";
import { find_bounty_match, sort_tiers } from "./bounty_match";
import type { PlayerId } from "./types";

// Arbitrary for BountyTier
const bounty_tier_arb: fc.Arbitrary<BountyTier> = fc.record({
  price_per_hit: fc.integer({ min: 1, max: 10_000_000 }),
  total_hits: fc.integer({ min: 1, max: 100 }),
});

// Arbitrary for a list of BountyTiers
const bounty_tiers_arb: fc.Arbitrary<BountyTier[]> = fc.array(bounty_tier_arb, {
  minLength: 1,
  maxLength: 5,
});

// Arbitrary for PlayerId
const player_id_arb: fc.Arbitrary<PlayerId> = fc.integer({ min: 1, max: 1000 });

// Arbitrary for BountyBoardTarget (either player bounty or faction bounty)
const bounty_target_arb: fc.Arbitrary<BountyBoardTarget> = fc.record({
  id: fc.integer({ min: 1, max: 10000 }),
  target_player_id: fc.option(player_id_arb, { nil: undefined }),
  target_faction_id: fc.option(player_id_arb, { nil: undefined }),
  members: fc.option(
    fc.array(
      fc.record({
        player_id: player_id_arb,
        name: fc.string(),
      }),
      { minLength: 1, maxLength: 3 },
    ),
    { nil: undefined },
  ),
  tiers: bounty_tiers_arb,
  max_price_per_hit: fc.integer({ min: 1, max: 10_000_000 }),
  total_remaining: fc.integer({ min: 1, max: 100 }),
  disabled: fc.boolean(),
}).map((target) => {
  // Ensure consistency: if faction_id is present, make sure members cover some player or target_player_id is set appropriately
  if (target.target_faction_id != null) {
    target.target_player_id = undefined;
  } else {
    target.target_faction_id = undefined;
    target.members = undefined;
  }
  return target;
});

// Property 1: sort_tiers puts the highest price first and keeps every tier.
// It also checks that the input list does not change (immutability).
test.prop([bounty_tiers_arb])(
  "sort_tiers puts the highest price first and keeps every tier immutably",
  (tiers) => {
    const original = [...tiers];
    const sorted = sort_tiers(tiers);

    // Immutability check
    expect(tiers).toEqual(original);

    // Length check
    expect(sorted.length).toBe(tiers.length);

    // Content preservation check (every original tier is present)
    for (const tier of tiers) {
      expect(sorted).toContainEqual(tier);
    }

    // Order check (descending price_per_hit)
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      if (current && next) {
        expect(current.price_per_hit).toBeGreaterThanOrEqual(next.price_per_hit);
      }
    }
  },
);

// Helper function to check if a target covers a player
function covers_oracle(target: BountyBoardTarget, player_id: PlayerId): boolean {
  if (target.target_faction_id != null) {
    return (target.members ?? []).some((m) => m.player_id === player_id);
  }
  return target.target_player_id === player_id;
}

// Property 2: A disabled target never changes the match.
// Adding disabled targets before or after the board gives the same match.
test.prop([
  fc.array(bounty_target_arb, { minLength: 0, maxLength: 5 }),
  fc.array(bounty_target_arb, { minLength: 1, maxLength: 3 }),
  player_id_arb,
])(
  "A disabled target never changes the match",
  (base_targets, disabled_targets_raw, player_id) => {
    const disabled_targets = disabled_targets_raw.map((t) => ({
      ...t,
      disabled: true,
    }));

    const match_without = find_bounty_match(base_targets, player_id);
    const match_with_prefix = find_bounty_match(
      [...disabled_targets, ...base_targets],
      player_id,
    );
    const match_with_suffix = find_bounty_match(
      [...base_targets, ...disabled_targets],
      player_id,
    );

    expect(match_with_prefix).toEqual(match_without);
    expect(match_with_suffix).toEqual(match_without);
  },
);

// Property 3: The match is the best-paying bounty, a player bounty winning a price tie.
// The oracle keeps the enabled bounties that cover the player, and then only those at the best price.
// When a player bounty is at that price, it keeps only the player bounties.
test.prop([
  fc.array(bounty_target_arb, { minLength: 1, maxLength: 10 }),
  player_id_arb,
])(
  "The match is the best-paying bounty, a player bounty winning a price tie",
  (targets, player_id) => {
    const match = find_bounty_match(targets, player_id);

    // Oracle calculation
    const eligible = targets.filter(
      (t) => !t.disabled && covers_oracle(t, player_id),
    );

    if (eligible.length === 0) {
      expect(match).toBeNull();
      return;
    }

    const max_price = Math.max(...eligible.map((t) => t.max_price_per_hit));
    const best_price_targets = eligible.filter(
      (t) => t.max_price_per_hit === max_price,
    );

    const player_bounties_at_best = best_price_targets.filter(
      (t) => t.target_faction_id == null,
    );

    let expected_best: BountyBoardTarget;
    if (player_bounties_at_best.length > 0) {
      // First player bounty encountered at best price wins the tie
      expected_best = player_bounties_at_best[0]!;
    } else {
      // First faction bounty encountered at best price wins the tie
      expected_best = best_price_targets[0]!;
    }

    expect(match).not.toBeNull();
    expect(match?.total_remaining).toBe(expected_best.total_remaining);
    expect(match?.tiers).toEqual(sort_tiers(expected_best.tiers));
    if (expected_best.target_faction_id != null) {
      expect(match?.claim_target).toEqual({
        target_faction_id: expected_best.target_faction_id,
      });
    } else {
      expect(match?.claim_target).toEqual({ target_player_id: player_id });
    }
  },
);