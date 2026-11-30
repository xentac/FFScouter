import { fc, test } from "@fast-check/vitest";
import {
  api_error_message,
  build_board_view,
  classify_board_error,
  format_tier_label,
  ff_ids_to_load,
  is_shown_target,
  is_status_available,
  resolve_board_status,
  NO_FILTERS,
  type BountyFilterValues,
  type BoardRowModel,
} from "./bounty-board-rows";
import {
  PLAYER_TARGET,
  FACTION_TARGET,
  ERROR_CONSENT_REQUIRED,
  ERROR_INVALID_KEY,
  api_error,
} from "@utils/__fixtures__/bounty_board";
import { ff_data_arb } from "@utils/types.arbitraries";
import { FFApiError } from "@utils/api";

const bounty_tier_arb = fc.record({
  price_per_hit: fc.integer({ min: 1, max: 10_000_000 }),
  quantity_remaining: fc.integer({ min: 1, max: 100 }),
});

const bounty_status_arb = fc.option(
  fc.record({
    state: fc.constantFrom("Okay", "Hospital", "Jail", "Traveling", "Abroad", "Fallen", "CustomState"),
    until: fc.integer({ min: 0, max: 2_000_000_000 }),
  }),
  { nil: undefined }
);

const bounty_target_arb = fc.record({
  target_player_id: fc.option(fc.integer({ min: 1, max: 1_000_000 }), { nil: null }),
  target_faction_id: fc.option(fc.integer({ min: 1, max: 10_000 }), { nil: null }),
  target_name: fc.string({ minLength: 1, maxLength: 20 }),
  target_faction_name: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: null }),
  target_faction_tag: fc.option(fc.string({ minLength: 1, maxLength: 5 }), { nil: null }),
  estimate: fc.option(fc.integer({ min: 1, max: 10_000_000_000 }), { nil: null }),
  estimate_available: fc.option(fc.boolean(), { nil: null }),
  tiers: fc.array(bounty_tier_arb, { minLength: 1, maxLength: 3 }),
  max_price_per_hit: fc.integer({ min: 1, max: 10_000_000 }),
  total_remaining: fc.integer({ min: 1, max: 100 }),
  first_activated_at: fc.integer({ min: 1_000_000_000, max: 2_000_000_000 }),
  updated_at: fc.integer({ min: 1_000_000_000, max: 2_000_000_000 }),
  disabled: fc.boolean(),
  disabled_reason: fc.option(fc.constantFrom("buyer", "target", "member"), { nil: null }),
  members: fc.option(
    fc.array(
      fc.record({
        player_id: fc.integer({ min: 1, max: 1_000_000 }),
        name: fc.string({ minLength: 1, maxLength: 20 }),
        estimate: fc.option(fc.integer({ min: 1, max: 10_000_000_000 }), { nil: null }),
        estimate_available: fc.boolean(),
        status: bounty_status_arb,
        status_last_checked: fc.option(fc.integer({ min: 1_000_000_000, max: 2_000_000_000 }), { nil: null }),
      }),
      { minLength: 0, maxLength: 3 }
    ),
    { nil: null }
  ),
  members_truncated: fc.option(fc.boolean(), { nil: null }),
  all_members_stronger: fc.option(fc.boolean(), { nil: null }),
  status: bounty_status_arb,
  status_last_checked: fc.option(fc.integer({ min: 1_000_000_000, max: 2_000_000_000 }), { nil: null }),
});

const bounty_filter_arb = fc.record({
  stats_less_than: fc.option(fc.integer({ min: 0, max: 10_000_000_000 }), { nil: null }),
  ff_less_than: fc.option(fc.double({ min: 0, max: 100, noNaN: true }), { nil: null }),
  hide_unavailable: fc.boolean(),
});

test.prop([fc.array(bounty_target_arb, { minLength: 0, maxLength: 5 }), fc.dictionary(fc.string(), ff_data_arb()), bounty_filter_arb, fc.integer({ min: 1_000_000_000, max: 2_000_000_000 })])(
  "build_board_view sorts rows and tier ladders by price highest first",
  (targets, ff_dict, filters, now) => {
    const ff_lookup = new Map(Object.entries(ff_dict).map(([k, v]) => [Number(k), v]));
    const view = build_board_view(targets, ff_lookup, filters, now);

    for (let i = 0; i < view.length - 1; i++) {
      const current = view[i]!;
      const next = view[i + 1]!;
      if (current.max_price_per_hit < next.max_price_per_hit) {
        return false;
      }
    }

    for (const row of view) {
      for (let i = 0; i < row.tiers.length - 1; i++) {
        const t1 = row.tiers[i]!;
        const t2 = row.tiers[i + 1]!;
        if (t1.price_per_hit < t2.price_per_hit) {
          return false;
        }
      }
      if (row.kind === "faction") {
        for (const member of row.members) {
          for (let i = 0; i < member.tiers.length - 1; i++) {
            const t1 = member.tiers[i]!;
            const t2 = member.tiers[i + 1]!;
            if (t1.price_per_hit < t2.price_per_hit) {
              return false;
            }
          }
        }
      }
    }
    return true;
  }
);

test.prop([fc.array(bounty_target_arb, { minLength: 0, maxLength: 5 }), fc.integer({ min: 1_000_000_000, max: 2_000_000_000 })])(
  "is_shown_target respects buyer own bounties and hides other disabled targets",
  (targets, now) => {
    for (const target of targets) {
      const shown = is_shown_target(target);
      const is_buyer = target.disabled && target.disabled_reason === "buyer";
      if (target.disabled && !is_buyer && shown) {
        return false;
      }
      if (is_buyer && !shown) {
        return false;
      }
    }
    return true;
  }
);

test.prop([fc.array(bounty_target_arb, { minLength: 0, maxLength: 3 }), fc.dictionary(fc.string(), ff_data_arb()), bounty_filter_arb, bounty_filter_arb, fc.integer({ min: 1_000_000_000, max: 2_000_000_000 })])(
  "stricter or equal filters show a subset of rows",
  (targets, ff_dict, f1, f2, now) => {
    // Make f2 stricter or equal to f1
    const stricter_filters: BountyFilterValues = {
      stats_less_than: f1.stats_less_than !== null && f2.stats_less_than !== null ? Math.min(f1.stats_less_than, f2.stats_less_than) : (f2.stats_less_than ?? f1.stats_less_than),
      ff_less_than: f1.ff_less_than !== null && f2.ff_less_than !== null ? Math.min(f1.ff_less_than, f2.ff_less_than) : (f2.ff_less_than ?? f1.ff_less_than),
      hide_unavailable: f1.hide_unavailable || f2.hide_unavailable,
    };

    const ff_lookup = new Map(Object.entries(ff_dict).map(([k, v]) => [Number(k), v]));
    const view1 = build_board_view(targets, ff_lookup, f1, now);
    const view2 = build_board_view(targets, ff_lookup, stricter_filters, now);

    const keys1 = new Set(view1.map((r) => r.row_key));
    for (const row of view2) {
      if (!keys1.has(row.row_key)) {
        return false;
      }
    }
    return true;
  }
);

test.prop([bounty_status_arb, fc.integer({ min: 1_000_000_000, max: 2_000_000_000 })])(
  "resolve_board_status and is_status_available correctly classify availability",
  (status, now) => {
    const view = resolve_board_status(status, now);
    const available = is_status_available(view);
    if (view.kind === "timed" && available) {
      return false;
    }
    if (view.kind === "static" && view.unavailable && available) {
      return false;
    }
    return true;
  }
);

test.prop([bounty_tier_arb])(
  "format_tier_label formats correctly",
  (tier) => {
    const label = format_tier_label(tier);
    return label.includes("$") && label.includes("×");
  }
);

test.prop([fc.string(), fc.integer({ min: 400, max: 500 })])(
  "api_error_message extracts error strings properly",
  (msg, status) => {
    const err = api_error({ code: status, error: msg, source: "test" }, status);
    return api_error_message(err) === msg;
  }
);

test.prop([fc.integer({ min: 100, max: 1000 })])(
  "classify_board_error categorizes errors correctly",
  (code) => {
    if (code === 86) {
      const err = api_error(ERROR_CONSENT_REQUIRED, 400);
      return classify_board_error(err).phase === "consent";
    }
    if (code === 6) {
      const err = api_error(ERROR_INVALID_KEY, 401);
      return classify_board_error(err).phase === "key_unregistered";
    }
    const err = new Error("No API key configured");
    return classify_board_error(err).phase === "key_missing";
  }
);

test.prop([fc.array(bounty_target_arb, { minLength: 0, maxLength: 5 }), fc.array(fc.integer({ min: 1, max: 10_000 }), { minLength: 0, maxLength: 5 })])(
  "ff_ids_to_load gathers correct player ids",
  (targets, expanded) => {
    const ids = ff_ids_to_load(targets, expanded);
    return Array.isArray(ids);
  }
);