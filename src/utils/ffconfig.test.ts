// @vitest-environment jsdom
import { deleteDB, openDB } from "idb";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  ChainLinkType,
  ChainTabType,
  CONFIG_DEFAULTS,
  ColorScheme,
  FactionsColDisplay,
  FFConfig,
  GaugeMarkerJustify,
  LOCALSTORAGE_MIGRATION,
  MiniProfileDisplay,
  type Settings,
  WarQuickAttackAction,
} from "./ffconfig";
import logger, { LogLevel } from "./logger";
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

const LEGACY_PREFIX = "ffsv3-config";

// Each test gets its own database.
let db_count = 0;
let db_name = "";
let config: FFConfig;

// One page load: a new FFConfig over the test database, loaded.
async function page_load(): Promise<FFConfig> {
  const next = new FFConfig(db_name);
  await next.load();
  return next;
}

// A page load that finds these values stored, of any type, as another build
// or a hand edit could leave them.
async function stored(values: Record<string, unknown>): Promise<FFConfig> {
  await new FFConfig(db_name).update(values as Partial<Settings>);
  return page_load();
}

// The raw records of the settings store.
async function records(): Promise<Map<string, unknown>> {
  const db = await openDB(db_name);
  const rows = (await db.getAll("settings")) as {
    key: string;
    value: unknown;
  }[];
  db.close();
  return new Map(rows.map((r) => [r.key, r.value]));
}

// A loaded FFConfig whose connection closes as soon as it is idle, so its
// next write opens the database again.
async function reopening_config(): Promise<FFConfig> {
  const next = new FFConfig(db_name, {
    schedule: (fn) => {
      fn();
      return () => {};
    },
  });
  await next.load();
  return next;
}

// Counts the ff-config-updated events from now on.
function count_updates(): { count: number } {
  const counter = { count: 0 };
  window.addEventListener("ff-config-updated", () => {
    counter.count++;
  });
  return counter;
}

// Waits until a broadcast from another FFConfig arrives.
const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};

beforeEach(async () => {
  localStorage.clear();
  db_name = `ffconfig-test-${db_count++}`;
  config = await page_load();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await deleteDB(db_name);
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

test("the deprecated setters change the snapshot at once and save to IndexedDB", async () => {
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
  config.chain_targets = VALID_TARGETS;
  config.chain_target_index = 5;

  const check = (c: FFConfig) => {
    expect(c.key).toEqual("myapi-key");
    expect(c.low_ff_range).toEqual(1.5);
    expect(c.high_ff_range).toEqual(3.5);
    expect(c.max_ff_range).toEqual(6.0);
    expect(c.chain_button_enabled).toBe(false);
    expect(c.chain_link_type).toEqual(ChainLinkType.PROFILE);
    expect(c.chain_tab_type).toEqual(ChainTabType.SAMETAB);
    // The chain_max_ff setter writes chain_ff_target too.
    expect(c.chain_ff_target).toEqual(2.8);
    expect(c.chain_max_ff).toEqual(2.8);
    expect(c.ff_history_enabled).toBe(false);
    expect(c.factions_col_display).toEqual(FactionsColDisplay.FAIR_FIGHT);
    expect(c.war_col_display).toEqual(FactionsColDisplay.FAIR_FIGHT);
    expect(c.mini_profile_display).toEqual(MiniProfileDisplay.BATTLE_STATS);
    expect(c.debug_logs).toBe(true);
    expect(c.analytics_enabled).toBe(true);
    expect(c.network_interception_enabled).toBe(false);
    expect(c.chain_min_level).toEqual(10);
    expect(c.chain_max_level).toEqual(90);
    expect(c.chain_inactive).toBe(false);
    expect(c.chain_min_ff).toEqual(1.2);
    expect(c.chain_factionless).toBe(true);
    expect(c.gauge_marker_scale).toEqual(150);
    expect(c.gauge_marker_border_width).toEqual(3);
    expect(c.gauge_marker_justify).toEqual(GaugeMarkerJustify.LEFT);
    expect(c.stat_distribution_badge_enabled).toBe(false);
    expect(c.bounty_board_enabled).toBe(false);
    expect(c.od_insurance_enabled).toBe(false);
    expect(c.bounty_attack_action).toEqual(WarQuickAttackAction.CURRENT);
    expect(c.chain_targets).toEqual(VALID_TARGETS);
    expect(c.chain_target_index).toEqual(5);
  };
  check(config);
  // The setters do not wait for their commits. Transactions on one store
  // run in the order they start, so a later update waits for all of them.
  await config.update({ chain_target_index: 5 });
  check(await page_load());
});

test("reset returns every Setting except the API key to its default", async () => {
  await config.update({
    key: "my-sticky-api-key",
    low_ff_range: 5.0,
    mini_profile_display: MiniProfileDisplay.BATTLE_STATS,
    debug_logs: true,
    chain_min_level: 15,
    chain_max_ff: 3.0,
    chain_targets: VALID_TARGETS,
    chain_target_index: 2,
    gauge_marker_justify: GaugeMarkerJustify.RIGHT,
    settings_panel_own_profile_only: true,
    bounty_attack_action: WarQuickAttackAction.CURRENT,
    faction_filter_state: { sortBy: "ff-asc" },
    war_filter_collapsed: true,
  });

  await config.reset();

  for (const c of [config, await page_load()]) {
    expect(c.key).toEqual("my-sticky-api-key");
    expect(c.low_ff_range).toEqual(CONFIG_DEFAULTS.low_ff_range);
    expect(c.mini_profile_display).toEqual(
      CONFIG_DEFAULTS.mini_profile_display,
    );
    expect(c.debug_logs).toEqual(CONFIG_DEFAULTS.debug_logs);
    expect(c.chain_min_level).toEqual(CONFIG_DEFAULTS.chain_min_level);
    expect(c.chain_max_ff).toEqual(CONFIG_DEFAULTS.chain_max_ff);
    expect(c.chain_targets).toBeNull();
    expect(c.chain_target_index).toEqual(0);
    expect(c.gauge_marker_justify).toEqual(
      CONFIG_DEFAULTS.gauge_marker_justify,
    );
    expect(c.settings_panel_own_profile_only).toEqual(
      CONFIG_DEFAULTS.settings_panel_own_profile_only,
    );
    expect(c.bounty_attack_action).toEqual(
      CONFIG_DEFAULTS.bounty_attack_action,
    );
    expect(c.faction_filter_state).toBeNull();
    expect(c.war_filter_collapsed).toBe(false);
  }
  expect([...(await records()).keys()]).toEqual(["key"]);
});

test("reset with keys resets only those keys", async () => {
  await config.update({ low_ff_range: 1, high_ff_range: 3, key: "k" });
  await config.reset(["low_ff_range", "key"]);
  const loaded = await page_load();
  expect(await loaded.get("low_ff_range")).toBe(CONFIG_DEFAULTS.low_ff_range);
  expect(await loaded.get("key")).toBe("");
  expect(await loaded.get("high_ff_range")).toBe(3);
});

test("od_insurance_enabled defaults on", () => {
  expect(CONFIG_DEFAULTS.od_insurance_enabled).toBe(true);
});

test("get, get_many and get_all read the snapshot", async () => {
  await config.update({ low_ff_range: 1.25, color_scheme: ColorScheme.NEON });
  expect(await config.get("low_ff_range")).toBe(1.25);
  expect(await config.get_many(["low_ff_range", "color_scheme"])).toEqual({
    low_ff_range: 1.25,
    color_scheme: ColorScheme.NEON,
  });
  const all = await config.get_all();
  expect(all.low_ff_range).toBe(1.25);
  expect(all.high_ff_range).toBe(CONFIG_DEFAULTS.high_ff_range);
  expect(all.key).toBe("");
});

test("get waits for the load", async () => {
  await config.update({ low_ff_range: 1.75 });
  const fresh = new FFConfig(db_name);
  expect(await fresh.get("low_ff_range")).toBe(1.75);
});

test("update stores null as a value and skips undefined", async () => {
  await config.update({ chain_min_level: 10, chain_max_level: 20 });
  await config.update({ chain_min_level: null, chain_max_level: undefined });
  const stored_records = await records();
  expect(stored_records.get("chain_min_level")).toBeNull();
  expect(stored_records.get("chain_max_level")).toBe(20);
  const loaded = await page_load();
  expect(loaded.chain_min_level).toBeNull();
  expect(loaded.chain_max_level).toBe(20);
});

test("update fires ff-config-updated after the commit", async () => {
  const updates = count_updates();
  const pending = config.update({ low_ff_range: 1 });
  // The snapshot changes at once, and the event waits for the commit.
  expect(config.low_ff_range).toBe(1);
  expect(updates.count).toBe(0);
  await pending;
  expect(updates.count).toBe(1);
  expect((await records()).get("low_ff_range")).toBe(1);
});

test("a deprecated setter does not fire ff-config-updated in its own tab", async () => {
  const updates = count_updates();
  config.low_ff_range = 1;
  await config.update({ high_ff_range: 2 });
  expect(updates.count).toBe(1);
});

test("an enum setting with an unknown stored value reads as its default", async () => {
  // A beta build can store a value that this build does not know.
  const loaded = await stored({
    color_scheme: "not-a-scheme",
    chain_link_type: 7,
    gauge_marker_type: { arrow: true },
  });
  expect(loaded.color_scheme).toBe(CONFIG_DEFAULTS.color_scheme);
  expect(loaded.chain_link_type).toBe(CONFIG_DEFAULTS.chain_link_type);
  expect(loaded.gauge_marker_type).toBe(CONFIG_DEFAULTS.gauge_marker_type);
  // The stored value stays, so the build that knows it still finds it.
  expect((await records()).get("color_scheme")).toBe("not-a-scheme");
});

test("an enum setting keeps a known stored value", async () => {
  config.color_scheme = ColorScheme.NEON;
  // Waits for the setter's commit, as above.
  await config.update({ chain_target_index: 0 });
  expect((await page_load()).color_scheme).toBe(ColorScheme.NEON);
});

test("a setting stored with the wrong type reads as its default", async () => {
  // A hand edit or another build can store any value.
  const loaded = await stored({
    low_ff_range: "1",
    chain_target_index: "1",
    chain_min_level: "1",
    chain_button_enabled: "false",
    faction_filter_collapsed: "true",
    key: 1,
    custom_colors: "#ff0000",
    gauge_marker_scale: Number.NaN,
  });
  expect(loaded.low_ff_range).toBe(CONFIG_DEFAULTS.low_ff_range);
  expect(loaded.chain_target_index).toBe(0);
  expect(loaded.chain_min_level).toBeNull();
  expect(loaded.chain_button_enabled).toBe(
    CONFIG_DEFAULTS.chain_button_enabled,
  );
  expect(loaded.faction_filter_collapsed).toBe(false);
  expect(loaded.key).toBe("");
  expect(loaded.custom_colors).toBeNull();
  expect(loaded.gauge_marker_scale).toBe(CONFIG_DEFAULTS.gauge_marker_scale);
});

test("a setting of the right type keeps its stored value, without range checks", async () => {
  const loaded = await stored({
    gauge_marker_scale: -5,
    chain_target_index: 1.5,
    chain_button_enabled: false,
    custom_colors: ["#ff0000"],
  });
  expect(loaded.gauge_marker_scale).toBe(-5);
  expect(loaded.chain_target_index).toBe(1.5);
  expect(loaded.chain_button_enabled).toBe(false);
  expect(loaded.custom_colors).toEqual(["#ff0000"]);
});

test("an invalid chain_max_ff falls back to a valid chain_ff_target", async () => {
  const loaded = await stored({ chain_max_ff: "3", chain_ff_target: 3.5 });
  expect(loaded.chain_max_ff).toBe(3.5);
});

test("an invalid chain_max_ff and chain_ff_target read as the default", async () => {
  const loaded = await stored({ chain_max_ff: "3", chain_ff_target: "3.5" });
  expect(loaded.chain_max_ff).toBe(CONFIG_DEFAULTS.chain_max_ff);
});

test("chain_targets keeps a stored cache of its declared type", async () => {
  expect(
    (await stored({ chain_targets: VALID_TARGETS })).chain_targets,
  ).toEqual(VALID_TARGETS);
});

test("chain_targets with the wrong top-level shape reads as null", async () => {
  for (const bad of [
    { expiry: 0 },
    { ...VALID_TARGETS, targets: [null] },
    { ...VALID_TARGETS, expiry: "0" },
    { ...VALID_TARGETS, filters: "none" },
    { ...VALID_TARGETS, last_updated: "now" },
  ]) {
    expect((await stored({ chain_targets: bad })).chain_targets).toBeNull();
  }
});

test("chain_targets keeps a cache whose targets have odd fields", async () => {
  // The targets come from the live API unchecked. One odd field must not
  // discard the whole cache, so fields inside a target are not checked.
  const odd = {
    ...VALID_TARGETS,
    targets: [
      { ...TARGET, fair_fight: null },
      { player_id: 2, name: "p2" },
    ],
  };
  expect((await stored({ chain_targets: odd })).chain_targets).toEqual(odd);
});

// ---------------------------------------------------------------------------
// The one-time copy from localStorage.
// ---------------------------------------------------------------------------

test("the first load copies the localStorage Settings as stored and keeps them", async () => {
  await deleteDB(db_name);
  const legacy = new Storage(LEGACY_PREFIX);
  legacy.set("key", "legacy-key");
  legacy.set("low_ff_range", 1.5);
  // A value that only a newer build knows survives the copy.
  legacy.set("color_scheme", "beta-only-scheme");
  legacy.set("faction_filter_state", { sortBy: "ff-desc" });
  // Not a Setting of this build.
  legacy.set("unknown_setting", true);

  const loaded = await page_load();
  expect(loaded.key).toBe("legacy-key");
  expect(loaded.low_ff_range).toBe(1.5);
  expect(loaded.color_scheme).toBe(CONFIG_DEFAULTS.color_scheme);
  expect(loaded.faction_filter_state).toEqual({ sortBy: "ff-desc" });
  expect(Object.fromEntries(await records())).toEqual({
    key: "legacy-key",
    low_ff_range: 1.5,
    color_scheme: "beta-only-scheme",
    faction_filter_state: { sortBy: "ff-desc" },
  });
  // The old keys stay for a downgrade.
  expect(legacy.get("key")).toBe("legacy-key");
});

test("the first load runs the v2 migration before the copy", async () => {
  await deleteDB(db_name);
  localStorage.setItem("limited_key", "v2-key");
  localStorage.setItem("ffscouterv2-chain-link-type", "profile");
  const loaded = await page_load();
  expect(loaded.key).toBe("v2-key");
  expect(loaded.chain_link_type).toBe(ChainLinkType.PROFILE);
});

test("the copy skips an expired item and text that is not JSON", async () => {
  await deleteDB(db_name);
  localStorage.setItem(
    `${LEGACY_PREFIX}low_ff_range`,
    JSON.stringify({ value: 1, expiration: 1 }),
  );
  localStorage.setItem(`${LEGACY_PREFIX}high_ff_range`, "{not json");
  localStorage.setItem(
    `${LEGACY_PREFIX}max_ff_range`,
    JSON.stringify({ expiration: null }),
  );
  await page_load();
  expect((await records()).size).toBe(0);
});

test("the copy runs once, behind its marker", async () => {
  // The beforeEach load already ran the copy, with nothing to copy.
  const db = await openDB(db_name);
  expect(await db.get("migrations", LOCALSTORAGE_MIGRATION)).toBeDefined();
  db.close();

  new Storage(LEGACY_PREFIX).set("low_ff_range", 1.5);
  localStorage.setItem("ffscouterv2-chain-link-type", "profile");
  const loaded = await page_load();
  expect(loaded.low_ff_range).toBe(CONFIG_DEFAULTS.low_ff_range);
  expect(loaded.chain_link_type).toBe(CONFIG_DEFAULTS.chain_link_type);
});

test("the copy keeps a Setting that IndexedDB already holds", async () => {
  await deleteDB(db_name);
  await new FFConfig(db_name).update({ low_ff_range: 3 });
  new Storage(LEGACY_PREFIX).set("low_ff_range", 1.5);
  new Storage(LEGACY_PREFIX).set("high_ff_range", 3.5);
  const loaded = await page_load();
  expect(loaded.low_ff_range).toBe(3);
  expect(loaded.high_ff_range).toBe(3.5);
});

test("two tabs that load at the same time copy once", async () => {
  await deleteDB(db_name);
  new Storage(LEGACY_PREFIX).set("low_ff_range", 1.5);
  const [a, b] = await Promise.all([page_load(), page_load()]);
  expect(a.low_ff_range).toBe(1.5);
  expect(b.low_ff_range).toBe(1.5);
});

// ---------------------------------------------------------------------------
// Load, other tabs, and failures.
// ---------------------------------------------------------------------------

test("a read before the load ends warns once and returns the default", async () => {
  await config.update({ low_ff_range: 1 });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const fresh = new FFConfig(db_name);
  expect(fresh.low_ff_range).toBe(CONFIG_DEFAULTS.low_ff_range);
  expect(fresh.high_ff_range).toBe(CONFIG_DEFAULTS.high_ff_range);
  expect(warn).toHaveBeenCalledTimes(1);
  await fresh.load();
  expect(fresh.low_ff_range).toBe(1);
});

test("a write during the load keeps its value", async () => {
  await config.update({ low_ff_range: 1 });
  const fresh = new FFConfig(db_name);
  const loading = fresh.load();
  fresh.low_ff_range = 2;
  await loading;
  expect(fresh.low_ff_range).toBe(2);
});

test("load runs on defaults when the database does not open", async () => {
  vi.spyOn(indexedDB, "open").mockImplementation(() => {
    throw new Error("idb down");
  });
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const fresh = new FFConfig(`${db_name}-down`);
  await fresh.load();
  expect(fresh.low_ff_range).toBe(CONFIG_DEFAULTS.low_ff_range);
  expect(error).toHaveBeenCalled();
});

test("a failed commit reverts the snapshot, fires ff-config-updated and rejects", async () => {
  await config.update({ low_ff_range: 1 });
  const reopening = await reopening_config();
  vi.spyOn(indexedDB, "open").mockImplementation(() => {
    throw new Error("idb down");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const updates = count_updates();
  const pending = reopening.update({ low_ff_range: 2, high_ff_range: 5 });
  expect(reopening.low_ff_range).toBe(2);
  await expect(pending).rejects.toThrow("idb down");
  expect(reopening.low_ff_range).toBe(1);
  expect(reopening.high_ff_range).toBe(CONFIG_DEFAULTS.high_ff_range);
  expect(updates.count).toBe(1);
});

test("two failed writes to one key go back to the saved value", async () => {
  await config.update({ low_ff_range: 1 });
  const reopening = await reopening_config();
  vi.spyOn(indexedDB, "open").mockImplementation(() => {
    throw new Error("idb down");
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const results = await Promise.allSettled([
    reopening.update({ low_ff_range: 2.5, high_ff_range: 5 }),
    reopening.update({ low_ff_range: 3 }),
  ]);
  expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
  // Not 2.5, the value of the first write, which was never saved.
  expect(reopening.low_ff_range).toBe(1);
  expect(reopening.high_ff_range).toBe(CONFIG_DEFAULTS.high_ff_range);
});

test("a failed write keeps a later write to the same key, and saves none of its patch", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  // IndexedDB cannot store a function, so the first write fails.
  const first = config.update({
    low_ff_range: 2.5,
    faction_filter_state: () => 1,
  });
  const second = config.update({ low_ff_range: 3 });
  await expect(first).rejects.toThrow();
  await second;
  expect(config.low_ff_range).toBe(3);
  expect(config.faction_filter_state).toBeNull();
  expect(Object.fromEntries(await records())).toEqual({ low_ff_range: 3 });
});

test("another tab hears a commit and fires ff-config-updated", async () => {
  const other = await page_load();
  const updates = count_updates();
  await config.update({ low_ff_range: 1.1 });
  const before = updates.count;
  await until(() => other.low_ff_range === 1.1);
  expect(other.low_ff_range).toBe(1.1);
  await until(() => updates.count > before);
  expect(updates.count).toBeGreaterThan(before);

  await config.reset(["low_ff_range"]);
  await until(() => other.low_ff_range !== 1.1);
  expect(other.low_ff_range).toBe(CONFIG_DEFAULTS.low_ff_range);
});

test("another tab hears a setter write without firing ff-config-updated", async () => {
  const other = await page_load();
  // Waits for the setter's commit, as above, and for its broadcast, which
  // goes out before this update's.
  config.chain_target_index = 4;
  await config.update({ low_ff_range: 1.3 });
  await until(() => other.low_ff_range === 1.3);
  expect(other.chain_target_index).toBe(4);

  const updates = count_updates();
  // biome-ignore lint/nursery/useAtomicUpdates: the test writes through the deprecated setter on purpose
  config.chain_target_index = 7;
  await until(() => other.chain_target_index === 7);
  expect(other.chain_target_index).toBe(7);
  expect(updates.count).toBe(0);
});

test("a tab that becomes visible reads the Settings again", async () => {
  // A write that no broadcast announced, as from a tab of an older build.
  const db = await openDB(db_name);
  await db.put("settings", { key: "low_ff_range", value: 1.9 });
  db.close();
  expect(config.low_ff_range).toBe(CONFIG_DEFAULTS.low_ff_range);

  const updates = count_updates();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  document.dispatchEvent(new Event("visibilitychange"));
  await until(() => config.low_ff_range === 1.9);
  expect(config.low_ff_range).toBe(1.9);
  // The FFConfig objects of earlier tests listen too, so count at least one.
  expect(updates.count).toBeGreaterThan(0);
});

test("the logger follows debug_logs after the load and on each change", async () => {
  const set_level = vi.spyOn(logger, "setLevel");
  await config.update({ debug_logs: true });
  expect(set_level).toHaveBeenLastCalledWith(LogLevel.DEBUG);

  set_level.mockClear();
  await page_load();
  expect(set_level).toHaveBeenLastCalledWith(LogLevel.DEBUG);

  const other = await page_load();
  set_level.mockClear();
  await other.update({ debug_logs: false });
  await until(() => config.debug_logs === false);
  // Both tabs set the level: this one on the write, the first on the
  // broadcast.
  expect(set_level).toHaveBeenCalledWith(LogLevel.INFO);
  expect(set_level).not.toHaveBeenCalledWith(LogLevel.DEBUG);

  set_level.mockClear();
  await config.update({ low_ff_range: 1 });
  expect(set_level).not.toHaveBeenCalled();
});
