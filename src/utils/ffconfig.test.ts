// @vitest-environment jsdom
import { beforeEach, expect, test } from "vitest";
import {
  ChainLinkType,
  ChainTabType,
  CONFIG_DEFAULTS,
  ColorScheme,
  FactionsColDisplay,
  FFConfig,
  GaugeMarkerJustify,
  MiniProfileDisplay,
  WarQuickAttackAction,
} from "./ffconfig";
import { Storage } from "./storage";

// A full target, with every field of FFTarget.
const TARGET = {
  player_id: 1,
  name: "p1",
  level: 10,
  fair_fight: 2.5,
  bss_public: 0,
  bss_public_timestamp: 0,
  bs_estimate: 100,
  bs_estimate_human: "100",
  last_action: 0,
  source: "ffscouter",
};

const VALID_TARGETS = {
  targets: [TARGET],
  expiry: 0,
  filters: {
    minlevel: null,
    maxlevel: 50,
    minff: null,
    maxff: 2.5,
    inactive: true,
    factionless: false,
  },
};

let config: FFConfig;

beforeEach(() => {
  localStorage.clear();
  config = new FFConfig("test-config");
});

test("FFConfig gets default values when storage is empty", () => {
  expect(config.key).toEqual("");
  expect(config.low_ff_range).toEqual(CONFIG_DEFAULTS.low_ff_range);
  expect(config.high_ff_range).toEqual(CONFIG_DEFAULTS.high_ff_range);
  expect(config.max_ff_range).toEqual(CONFIG_DEFAULTS.max_ff_range);
  expect(config.chain_button_enabled).toEqual(
    CONFIG_DEFAULTS.chain_button_enabled,
  );
  expect(config.chain_link_type).toEqual(CONFIG_DEFAULTS.chain_link_type);
  expect(config.chain_tab_type).toEqual(CONFIG_DEFAULTS.chain_tab_type);
  expect(config.chain_ff_target).toEqual(CONFIG_DEFAULTS.chain_ff_target);
  expect(config.ff_history_enabled).toEqual(CONFIG_DEFAULTS.ff_history_enabled);
  expect(config.factions_col_display).toEqual(
    CONFIG_DEFAULTS.factions_col_display,
  );
  expect(config.war_col_display).toEqual(CONFIG_DEFAULTS.war_col_display);
  expect(config.mini_profile_display).toEqual(
    CONFIG_DEFAULTS.mini_profile_display,
  );
  expect(config.debug_logs).toEqual(CONFIG_DEFAULTS.debug_logs);
  expect(config.analytics_enabled).toEqual(CONFIG_DEFAULTS.analytics_enabled);
  expect(config.network_interception_enabled).toEqual(
    CONFIG_DEFAULTS.network_interception_enabled,
  );
  expect(config.chain_min_level).toEqual(CONFIG_DEFAULTS.chain_min_level);
  expect(config.chain_max_level).toEqual(CONFIG_DEFAULTS.chain_max_level);
  expect(config.chain_inactive).toEqual(CONFIG_DEFAULTS.chain_inactive);
  expect(config.chain_min_ff).toEqual(CONFIG_DEFAULTS.chain_min_ff);
  expect(config.chain_max_ff).toEqual(CONFIG_DEFAULTS.chain_max_ff);
  expect(config.chain_factionless).toEqual(CONFIG_DEFAULTS.chain_factionless);
  expect(config.chain_targets).toBeNull();
  expect(config.chain_target_index).toEqual(0);
  expect(config.gauge_marker_scale).toEqual(CONFIG_DEFAULTS.gauge_marker_scale);
  expect(config.gauge_marker_border_width).toEqual(
    CONFIG_DEFAULTS.gauge_marker_border_width,
  );
  expect(config.gauge_marker_justify).toEqual(
    CONFIG_DEFAULTS.gauge_marker_justify,
  );
  expect(config.settings_panel_own_profile_only).toEqual(
    CONFIG_DEFAULTS.settings_panel_own_profile_only,
  );
  expect(config.stat_distribution_badge_enabled).toEqual(
    CONFIG_DEFAULTS.stat_distribution_badge_enabled,
  );
  expect(config.bounty_board_enabled).toEqual(
    CONFIG_DEFAULTS.bounty_board_enabled,
  );
  expect(config.od_insurance_enabled).toEqual(
    CONFIG_DEFAULTS.od_insurance_enabled,
  );
  expect(config.bounty_attack_action).toEqual(
    CONFIG_DEFAULTS.bounty_attack_action,
  );
});

test("FFConfig sets and gets custom configuration values", () => {
  config.key = "myapi-key";
  config.low_ff_range = 1.5;
  config.high_ff_range = 3.5;
  config.max_ff_range = 6.0;
  config.chain_button_enabled = false;
  config.chain_link_type = ChainLinkType.PROFILE;
  config.chain_tab_type = ChainTabType.SAMETAB;
  config.chain_ff_target = 3.2;
  config.ff_history_enabled = false;
  config.factions_col_display = FactionsColDisplay.FAIR_FIGHT;
  config.war_col_display = FactionsColDisplay.FAIR_FIGHT;
  config.mini_profile_display = MiniProfileDisplay.BATTLE_STATS;
  config.debug_logs = true;
  config.analytics_enabled = true;
  config.network_interception_enabled = false;
  config.chain_min_level = 10;
  config.chain_max_level = 90;
  config.chain_inactive = false;
  config.chain_min_ff = 1.2;
  config.chain_max_ff = 2.8;
  config.chain_factionless = true;
  config.gauge_marker_scale = 150;
  config.gauge_marker_border_width = 3;
  config.gauge_marker_justify = GaugeMarkerJustify.LEFT;
  config.stat_distribution_badge_enabled = false;
  config.bounty_board_enabled = false;
  config.od_insurance_enabled = false;
  config.bounty_attack_action = WarQuickAttackAction.CURRENT;

  expect(config.key).toEqual("myapi-key");
  expect(config.low_ff_range).toEqual(1.5);
  expect(config.high_ff_range).toEqual(3.5);
  expect(config.max_ff_range).toEqual(6.0);
  expect(config.chain_button_enabled).toBe(false);
  expect(config.chain_link_type).toEqual(ChainLinkType.PROFILE);
  expect(config.chain_tab_type).toEqual(ChainTabType.SAMETAB);
  expect(config.chain_ff_target).toEqual(2.8); // because chain_max_ff setter syncs chain_ff_target
  expect(config.chain_max_ff).toEqual(2.8);
  expect(config.ff_history_enabled).toBe(false);
  expect(config.factions_col_display).toEqual(FactionsColDisplay.FAIR_FIGHT);
  expect(config.war_col_display).toEqual(FactionsColDisplay.FAIR_FIGHT);
  expect(config.mini_profile_display).toEqual(MiniProfileDisplay.BATTLE_STATS);
  expect(config.debug_logs).toBe(true);
  expect(config.analytics_enabled).toBe(true);
  expect(config.network_interception_enabled).toBe(false);
  expect(config.chain_min_level).toEqual(10);
  expect(config.chain_max_level).toEqual(90);
  expect(config.chain_inactive).toBe(false);
  expect(config.chain_min_ff).toEqual(1.2);
  expect(config.chain_factionless).toBe(true);
  expect(config.gauge_marker_scale).toEqual(150);
  expect(config.gauge_marker_border_width).toEqual(3);
  expect(config.gauge_marker_justify).toEqual(GaugeMarkerJustify.LEFT);
  expect(config.stat_distribution_badge_enabled).toBe(false);
  expect(config.bounty_board_enabled).toBe(false);
  expect(config.od_insurance_enabled).toBe(false);
  expect(config.bounty_attack_action).toEqual(WarQuickAttackAction.CURRENT);

  const mockTargets = {
    targets: [TARGET],
    expiry: 12345,
    filters: {
      minlevel: 10,
      maxlevel: 90,
      minff: 1.2,
      maxff: 2.8,
      inactive: false,
      factionless: true,
    },
  };
  config.chain_targets = mockTargets;
  config.chain_target_index = 5;

  expect(config.chain_targets).toEqual(mockTargets);
  expect(config.chain_target_index).toEqual(5);
});

test("FFConfig.reset resets values to their default states except the api key", () => {
  config.key = "my-sticky-api-key";
  config.low_ff_range = 5.0;
  config.mini_profile_display = MiniProfileDisplay.BATTLE_STATS;
  config.debug_logs = true;
  config.analytics_enabled = true;
  config.network_interception_enabled = false;
  config.chain_min_level = 15;
  config.chain_max_level = 85;
  config.chain_inactive = false;
  config.chain_min_ff = 1.4;
  config.chain_max_ff = 3.0;
  config.chain_factionless = true;
  config.chain_targets = {
    targets: [],
    expiry: 9999,
    filters: {} as any,
  };
  config.chain_target_index = 2;
  config.gauge_marker_scale = 150;
  config.gauge_marker_border_width = 3;
  config.gauge_marker_justify = GaugeMarkerJustify.RIGHT;
  config.settings_panel_own_profile_only = true;
  config.stat_distribution_badge_enabled = false;
  config.bounty_board_enabled = false;
  config.od_insurance_enabled = false;
  config.bounty_attack_action = WarQuickAttackAction.CURRENT;

  config.reset();

  // API Key should NOT be reset (as key is not part of reset list in ffconfig.ts)
  expect(config.key).toEqual("my-sticky-api-key");

  // Other values should be reset to defaults
  expect(config.low_ff_range).toEqual(CONFIG_DEFAULTS.low_ff_range);
  expect(config.factions_col_display).toEqual(
    CONFIG_DEFAULTS.factions_col_display,
  );
  expect(config.war_col_display).toEqual(CONFIG_DEFAULTS.war_col_display);
  expect(config.mini_profile_display).toEqual(
    CONFIG_DEFAULTS.mini_profile_display,
  );
  expect(config.debug_logs).toEqual(CONFIG_DEFAULTS.debug_logs);
  expect(config.analytics_enabled).toEqual(CONFIG_DEFAULTS.analytics_enabled);
  expect(config.network_interception_enabled).toEqual(
    CONFIG_DEFAULTS.network_interception_enabled,
  );
  expect(config.chain_min_level).toEqual(CONFIG_DEFAULTS.chain_min_level);
  expect(config.chain_max_level).toEqual(CONFIG_DEFAULTS.chain_max_level);
  expect(config.chain_inactive).toEqual(CONFIG_DEFAULTS.chain_inactive);
  expect(config.chain_min_ff).toEqual(CONFIG_DEFAULTS.chain_min_ff);
  expect(config.chain_max_ff).toEqual(CONFIG_DEFAULTS.chain_max_ff);
  expect(config.chain_factionless).toEqual(CONFIG_DEFAULTS.chain_factionless);
  expect(config.chain_targets).toBeNull();
  expect(config.chain_target_index).toEqual(0);
  expect(config.gauge_marker_scale).toEqual(CONFIG_DEFAULTS.gauge_marker_scale);
  expect(config.gauge_marker_border_width).toEqual(
    CONFIG_DEFAULTS.gauge_marker_border_width,
  );
  expect(config.gauge_marker_justify).toEqual(
    CONFIG_DEFAULTS.gauge_marker_justify,
  );
  expect(config.settings_panel_own_profile_only).toEqual(
    CONFIG_DEFAULTS.settings_panel_own_profile_only,
  );
  expect(config.stat_distribution_badge_enabled).toEqual(
    CONFIG_DEFAULTS.stat_distribution_badge_enabled,
  );
  expect(config.bounty_board_enabled).toEqual(
    CONFIG_DEFAULTS.bounty_board_enabled,
  );
  expect(config.od_insurance_enabled).toEqual(
    CONFIG_DEFAULTS.od_insurance_enabled,
  );
  expect(config.bounty_attack_action).toEqual(
    CONFIG_DEFAULTS.bounty_attack_action,
  );
});

test("od_insurance_enabled defaults on", () => {
  expect(CONFIG_DEFAULTS.od_insurance_enabled).toBe(true);
});

test("an enum setting with an unknown stored value reads as its default", () => {
  // A beta build can store a value that this build does not know.
  const storage = new Storage("test-config");
  storage.set("color_scheme", "not-a-scheme");
  storage.set("chain_link_type", 7);
  storage.set("gauge_marker_type", { arrow: true });
  expect(config.color_scheme).toBe(CONFIG_DEFAULTS.color_scheme);
  expect(config.chain_link_type).toBe(CONFIG_DEFAULTS.chain_link_type);
  expect(config.gauge_marker_type).toBe(CONFIG_DEFAULTS.gauge_marker_type);
});

test("an enum setting keeps a known stored value", () => {
  config.color_scheme = ColorScheme.NEON;
  expect(new FFConfig("test-config").color_scheme).toBe(ColorScheme.NEON);
});

test("a setting stored with the wrong type reads as its default", () => {
  // A hand edit or another build can store any JSON value.
  const storage = new Storage("test-config");
  storage.set("low_ff_range", "1");
  storage.set("chain_target_index", "1");
  storage.set("chain_min_level", "1");
  storage.set("chain_button_enabled", "false");
  storage.set("faction_filter_collapsed", "true");
  storage.set("key", 1);
  storage.set("custom_colors", "#ff0000");
  expect(config.low_ff_range).toBe(CONFIG_DEFAULTS.low_ff_range);
  expect(config.chain_target_index).toBe(0);
  expect(config.chain_min_level).toBeNull();
  expect(config.chain_button_enabled).toBe(
    CONFIG_DEFAULTS.chain_button_enabled,
  );
  expect(config.faction_filter_collapsed).toBe(false);
  expect(config.key).toBe("");
  expect(config.custom_colors).toBeNull();
});

test("a number stored as text is not read as a number", () => {
  new Storage("test-config").set("gauge_marker_scale", "2");
  expect(config.gauge_marker_scale).toBe(CONFIG_DEFAULTS.gauge_marker_scale);
});

test("a setting of the right type keeps its stored value, without range checks", () => {
  const storage = new Storage("test-config");
  storage.set("gauge_marker_scale", -5);
  storage.set("chain_target_index", 1.5);
  storage.set("chain_button_enabled", false);
  storage.set("custom_colors", ["#ff0000"]);
  expect(config.gauge_marker_scale).toBe(-5);
  expect(config.chain_target_index).toBe(1.5);
  expect(config.chain_button_enabled).toBe(false);
  expect(config.custom_colors).toEqual(["#ff0000"]);
});

test("an invalid chain_max_ff falls back to a valid chain_ff_target", () => {
  const storage = new Storage("test-config");
  storage.set("chain_max_ff", "3");
  storage.set("chain_ff_target", 3.5);
  expect(config.chain_max_ff).toBe(3.5);
});

test("an invalid chain_max_ff and chain_ff_target read as the default", () => {
  const storage = new Storage("test-config");
  storage.set("chain_max_ff", "3");
  storage.set("chain_ff_target", "3.5");
  expect(config.chain_max_ff).toBe(CONFIG_DEFAULTS.chain_max_ff);
});

test("chain_targets keeps a stored cache of its declared type", () => {
  new Storage("test-config").set("chain_targets", VALID_TARGETS);
  expect(config.chain_targets).toEqual(VALID_TARGETS);
});

test("chain_targets with the wrong top-level shape reads as null", () => {
  const storage = new Storage("test-config");
  storage.set("chain_targets", { expiry: 0 });
  expect(config.chain_targets).toBeNull();
  storage.set("chain_targets", { ...VALID_TARGETS, targets: [null] });
  expect(config.chain_targets).toBeNull();
  storage.set("chain_targets", { ...VALID_TARGETS, expiry: "0" });
  expect(config.chain_targets).toBeNull();
  storage.set("chain_targets", { ...VALID_TARGETS, filters: "none" });
  expect(config.chain_targets).toBeNull();
  storage.set("chain_targets", { ...VALID_TARGETS, last_updated: "now" });
  expect(config.chain_targets).toBeNull();
});

test("chain_targets keeps a cache whose targets have odd fields", () => {
  // The targets come from the live API unchecked. One odd field must not
  // discard the whole cache, so fields inside a target are not checked.
  const odd = {
    ...VALID_TARGETS,
    targets: [
      { ...TARGET, fair_fight: null },
      { player_id: 2, name: "p2" },
    ],
  };
  new Storage("test-config").set("chain_targets", odd);
  expect(config.chain_targets).toEqual(odd);
});
