import type { DBSchema, IDBPDatabase } from "idb";
import type { FFTarget } from "./api";
import { IdbDatabase, type Migration, type Schedule } from "./idb";
import logger, { LogLevel } from "./logger";
import { run_migration } from "./migrate";
import type { TornApiKey } from "./types";

const log = logger.child("config");

export interface CachedTargets {
  targets: FFTarget[];
  expiry: number;
  filters: {
    minlevel: number | null;
    maxlevel: number | null;
    minff: number | null;
    maxff: number;
    inactive: boolean;
    factionless: boolean;
  };
  last_updated?: number;
}

export enum ChainLinkType {
  ATTACK = "attack",
  PROFILE = "profile",
}

export enum ChainTabType {
  NEWTAB = "newtab",
  SAMETAB = "sametab",
}

export enum WarQuickAttackAction {
  NEW_TAB = "new_tab",
  CURRENT = "current",
}

export enum FactionsColDisplay {
  FAIR_FIGHT = "fair_fight",
  BATTLE_STATS = "battle_stats",
  NONE = "none",
}

export enum MiniProfileDisplay {
  FAIR_FIGHT = "fair_fight",
  BATTLE_STATS = "battle_stats",
}

export enum GaugeMarkerType {
  ARROW = "arrow",
  BUBBLE_FF = "bubble_ff",
  BUBBLE_ESTIMATE = "bubble_estimate",
}

export enum GaugeMarkerJustify {
  GAUGE = "gauge",
  LEFT = "left",
  RIGHT = "right",
}

export enum ColorScheme {
  CLASSIC = "classic",
  COOL_DIVERGING = "cool_diverging",
  NEON = "neon",
  COLORBLIND_SAFE = "colorblind_safe",
  GRAYSCALE = "grayscale",
  GREEN_YELLOW_RED = "green_yellow_red",
  BLUE_YELLOW_RED = "blue_yellow_red",
  PLASMA = "plasma",
  // Reserved for a future color-editing UI. Not offered in the settings
  // dropdown yet; falls back to CLASSIC if selected without valid custom_colors.
  CUSTOM = "custom",
}

export const CONFIG_DEFAULTS = {
  low_ff_range: 2,
  high_ff_range: 4,
  max_ff_range: 8,
  chain_button_enabled: true,
  chain_link_type: ChainLinkType.ATTACK,
  chain_tab_type: ChainTabType.NEWTAB,
  chain_ff_target: 2.5,
  ff_history_enabled: true,
  factions_col_display: FactionsColDisplay.BATTLE_STATS,
  war_col_display: FactionsColDisplay.BATTLE_STATS,
  mini_profile_display: MiniProfileDisplay.FAIR_FIGHT,
  debug_logs: false,
  analytics_enabled: false,
  chain_min_level: null as number | null,
  chain_max_level: null as number | null,
  chain_inactive: true,
  chain_min_ff: null as number | null,
  chain_max_ff: 2.5,
  chain_factionless: false,
  gauge_marker_type: GaugeMarkerType.ARROW,
  gauge_marker_scale: 100,
  gauge_marker_border_width: 1,
  gauge_marker_justify: GaugeMarkerJustify.GAUGE,
  war_quick_attack_action: WarQuickAttackAction.NEW_TAB,
  network_interception_enabled: false,
  status_attack_links_enabled: true,
  debug_disable_pda_http: false,
  debug_force_react_fallback: false,
  color_scheme: ColorScheme.CLASSIC,
  custom_colors: null as string[] | null,
  settings_panel_own_profile_only: false,
  faction_filter_enabled: true,
  war_filter_enabled: true,
  stat_distribution_badge_enabled: true,
  bounty_board_enabled: true,
  od_insurance_enabled: true,
  bounty_attack_action: WarQuickAttackAction.NEW_TAB,
} as const;

// Type checks for stored settings. A stored record can hold any value that
// an older build, a newer build, or a hand edit wrote, so a read checks the
// stored value against its declared type. Only types are checked, not
// ranges.
const is_finite_number = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const is_boolean = (v: unknown): v is boolean => typeof v === "boolean";
const is_string = (v: unknown): v is string => typeof v === "string";
const is_string_array = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(is_string);
const is_nullable_number = (v: unknown): v is number | null =>
  v === null || is_finite_number(v);
// An object, not null and not an array. Its fields are not checked here.
const is_object = <K extends string>(
  v: unknown,
): v is Partial<Record<K, unknown>> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// The top-level shape of CachedTargets. The fields of each target and of
// the filters are not checked: the targets come from the live get-targets
// API unchecked, and one odd field there must not discard the whole cache.
function is_cached_targets(v: unknown): v is CachedTargets {
  return (
    is_object<keyof CachedTargets>(v) &&
    Array.isArray(v.targets) &&
    v.targets.every((t: unknown) => is_object(t)) &&
    is_finite_number(v.expiry) &&
    (v.last_updated === undefined || is_finite_number(v.last_updated)) &&
    is_object(v.filters)
  );
}

export enum CONFIG {
  KEY = "key",
  LOW_FF_RANGE = "low_ff_range",
  HIGH_FF_RANGE = "high_ff_range",
  MAX_FF_RANGE = "max_ff_range",
  CHAIN_BUTTON_ENABLED = "chain_button_enabled",
  CHAIN_LINK_TYPE = "chain_link_type",
  CHAIN_TAB_TYPE = "chain_tab_type",
  CHAIN_FF_TARGET = "chain_ff_target",
  FF_HISTORY_ENABLED = "ff_history_enabled",
  FACTIONS_COL_DISPLAY = "factions_col_display",
  WAR_COL_DISPLAY = "war_col_display",
  MINI_PROFILE_DISPLAY = "mini_profile_display",
  DEBUG_LOGS = "debug_logs",
  ANALYTICS_ENABLED = "analytics_enabled",
  FACTION_FILTER_STATE = "faction_filter_state",
  FACTION_FILTER_COLLAPSED = "faction_filter_collapsed",
  WAR_FILTER_STATE = "war_filter_state",
  WAR_FILTER_COLLAPSED = "war_filter_collapsed",
  CHAIN_MIN_LEVEL = "chain_min_level",
  CHAIN_MAX_LEVEL = "chain_max_level",
  CHAIN_INACTIVE = "chain_inactive",
  CHAIN_MIN_FF = "chain_min_ff",
  CHAIN_MAX_FF = "chain_max_ff",
  CHAIN_FACTIONLESS = "chain_factionless",
  CHAIN_TARGETS = "chain_targets",
  CHAIN_TARGET_INDEX = "chain_target_index",
  GAUGE_MARKER_TYPE = "gauge_marker_type",
  GAUGE_MARKER_SCALE = "gauge_marker_scale",
  GAUGE_MARKER_BORDER_WIDTH = "gauge_marker_border_width",
  GAUGE_MARKER_JUSTIFY = "gauge_marker_justify",
  WAR_QUICK_ATTACK_ACTION = "war_quick_attack_action",
  NETWORK_INTERCEPTION_ENABLED = "network_interception_enabled",
  STATUS_ATTACK_LINKS_ENABLED = "status_attack_links_enabled",
  DEBUG_DISABLE_PDA_HTTP = "debug_disable_pda_http",
  DEBUG_FORCE_REACT_FALLBACK = "debug_force_react_fallback",
  COLOR_SCHEME = "color_scheme",
  CUSTOM_COLORS = "custom_colors",
  SETTINGS_PANEL_OWN_PROFILE_ONLY = "settings_panel_own_profile_only",
  FACTION_FILTER_ENABLED = "faction_filter_enabled",
  WAR_FILTER_ENABLED = "war_filter_enabled",
  STAT_DISTRIBUTION_BADGE_ENABLED = "stat_distribution_badge_enabled",
  BOUNTY_BOARD_ENABLED = "bounty_board_enabled",
  OD_INSURANCE_ENABLED = "od_insurance_enabled",
  BOUNTY_ATTACK_ACTION = "bounty_attack_action",
}

// The schema entry of one Setting: its default and its type check. A stored
// value that fails the check reads as the default. The stored value stays,
// so a newer build that knows the value still finds it. `fallback_from`
// names a Setting whose value replaces the default.
type Spec<T> = {
  default: T;
  valid: (v: unknown) => v is T;
  fallback_from?: CONFIG;
};

const spec = <T>(
  default_value: T,
  valid: (v: unknown) => v is T,
  fallback_from?: CONFIG,
): Spec<T> => ({ default: default_value, valid, fallback_from });

// An enum Setting. A stored value outside the enum, for example a scheme
// that only a beta build knows, fails the check.
const enum_spec = <T extends string>(
  members: Record<string, T>,
  default_value: T,
): Spec<T> =>
  spec(default_value, (v: unknown): v is T =>
    (Object.values(members) as unknown[]).includes(v),
  );

// Filter state has no declared type yet, so every stored value passes.
const is_any = (_v: unknown): _v is any => true;

const D = CONFIG_DEFAULTS;

export const SCHEMA = {
  [CONFIG.KEY]: spec<TornApiKey>("", is_string),
  [CONFIG.LOW_FF_RANGE]: spec<number>(D.low_ff_range, is_finite_number),
  [CONFIG.HIGH_FF_RANGE]: spec<number>(D.high_ff_range, is_finite_number),
  [CONFIG.MAX_FF_RANGE]: spec<number>(D.max_ff_range, is_finite_number),
  [CONFIG.CHAIN_BUTTON_ENABLED]: spec<boolean>(
    D.chain_button_enabled,
    is_boolean,
  ),
  [CONFIG.CHAIN_LINK_TYPE]: enum_spec(ChainLinkType, D.chain_link_type),
  [CONFIG.CHAIN_TAB_TYPE]: enum_spec(ChainTabType, D.chain_tab_type),
  [CONFIG.CHAIN_FF_TARGET]: spec<number>(D.chain_ff_target, is_finite_number),
  [CONFIG.FF_HISTORY_ENABLED]: spec<boolean>(D.ff_history_enabled, is_boolean),
  [CONFIG.FACTIONS_COL_DISPLAY]: enum_spec(
    FactionsColDisplay,
    D.factions_col_display,
  ),
  [CONFIG.WAR_COL_DISPLAY]: enum_spec(FactionsColDisplay, D.war_col_display),
  [CONFIG.MINI_PROFILE_DISPLAY]: enum_spec(
    MiniProfileDisplay,
    D.mini_profile_display,
  ),
  [CONFIG.DEBUG_LOGS]: spec<boolean>(D.debug_logs, is_boolean),
  [CONFIG.ANALYTICS_ENABLED]: spec<boolean>(D.analytics_enabled, is_boolean),
  [CONFIG.FACTION_FILTER_STATE]: spec<any>(null, is_any),
  [CONFIG.FACTION_FILTER_COLLAPSED]: spec<boolean>(false, is_boolean),
  [CONFIG.WAR_FILTER_STATE]: spec<any>(null, is_any),
  [CONFIG.WAR_FILTER_COLLAPSED]: spec<boolean>(false, is_boolean),
  [CONFIG.CHAIN_MIN_LEVEL]: spec<number | null>(
    D.chain_min_level,
    is_nullable_number,
  ),
  [CONFIG.CHAIN_MAX_LEVEL]: spec<number | null>(
    D.chain_max_level,
    is_nullable_number,
  ),
  [CONFIG.CHAIN_INACTIVE]: spec<boolean>(D.chain_inactive, is_boolean),
  [CONFIG.CHAIN_MIN_FF]: spec<number | null>(
    D.chain_min_ff,
    is_nullable_number,
  ),
  // An invalid chain_max_ff counts as absent, so it falls back to
  // chain_ff_target, which must be valid too.
  [CONFIG.CHAIN_MAX_FF]: spec<number>(
    D.chain_max_ff,
    is_finite_number,
    CONFIG.CHAIN_FF_TARGET,
  ),
  [CONFIG.CHAIN_FACTIONLESS]: spec<boolean>(D.chain_factionless, is_boolean),
  [CONFIG.CHAIN_TARGETS]: spec<CachedTargets | null>(
    null,
    (v: unknown): v is CachedTargets | null =>
      v === null || is_cached_targets(v),
  ),
  [CONFIG.CHAIN_TARGET_INDEX]: spec<number>(0, is_finite_number),
  [CONFIG.GAUGE_MARKER_TYPE]: enum_spec(GaugeMarkerType, D.gauge_marker_type),
  [CONFIG.GAUGE_MARKER_SCALE]: spec<number>(
    D.gauge_marker_scale,
    is_finite_number,
  ),
  [CONFIG.GAUGE_MARKER_BORDER_WIDTH]: spec<number>(
    D.gauge_marker_border_width,
    is_finite_number,
  ),
  [CONFIG.GAUGE_MARKER_JUSTIFY]: enum_spec(
    GaugeMarkerJustify,
    D.gauge_marker_justify,
  ),
  [CONFIG.WAR_QUICK_ATTACK_ACTION]: enum_spec(
    WarQuickAttackAction,
    D.war_quick_attack_action,
  ),
  [CONFIG.NETWORK_INTERCEPTION_ENABLED]: spec<boolean>(
    D.network_interception_enabled,
    is_boolean,
  ),
  [CONFIG.STATUS_ATTACK_LINKS_ENABLED]: spec<boolean>(
    D.status_attack_links_enabled,
    is_boolean,
  ),
  [CONFIG.DEBUG_DISABLE_PDA_HTTP]: spec<boolean>(
    D.debug_disable_pda_http,
    is_boolean,
  ),
  [CONFIG.DEBUG_FORCE_REACT_FALLBACK]: spec<boolean>(
    D.debug_force_react_fallback,
    is_boolean,
  ),
  [CONFIG.COLOR_SCHEME]: enum_spec(ColorScheme, D.color_scheme),
  [CONFIG.CUSTOM_COLORS]: spec<string[] | null>(
    D.custom_colors,
    (v: unknown): v is string[] | null => v === null || is_string_array(v),
  ),
  [CONFIG.SETTINGS_PANEL_OWN_PROFILE_ONLY]: spec<boolean>(
    D.settings_panel_own_profile_only,
    is_boolean,
  ),
  [CONFIG.FACTION_FILTER_ENABLED]: spec<boolean>(
    D.faction_filter_enabled,
    is_boolean,
  ),
  [CONFIG.WAR_FILTER_ENABLED]: spec<boolean>(D.war_filter_enabled, is_boolean),
  [CONFIG.STAT_DISTRIBUTION_BADGE_ENABLED]: spec<boolean>(
    D.stat_distribution_badge_enabled,
    is_boolean,
  ),
  [CONFIG.BOUNTY_BOARD_ENABLED]: spec<boolean>(
    D.bounty_board_enabled,
    is_boolean,
  ),
  [CONFIG.OD_INSURANCE_ENABLED]: spec<boolean>(
    D.od_insurance_enabled,
    is_boolean,
  ),
  [CONFIG.BOUNTY_ATTACK_ACTION]: enum_spec(
    WarQuickAttackAction,
    D.bounty_attack_action,
  ),
} satisfies { [K in CONFIG]: Spec<any> };

// The value type of each Setting, keyed by its stored name.
export type Settings = {
  [K in CONFIG as `${K}`]: (typeof SCHEMA)[K] extends Spec<infer T> ? T : never;
};
export type SettingKey = keyof Settings;

const SETTING_KEYS = Object.values(CONFIG) as SettingKey[];

const spec_of = (key: SettingKey): Spec<unknown> =>
  SCHEMA[key as CONFIG] as Spec<unknown>;

// The value of one Setting in a set of stored values: the stored value if
// it passes the type check, else the fallback Setting or the default.
export function read_setting<K extends SettingKey>(
  stored: ReadonlyMap<string, unknown>,
  key: K,
): Settings[K] {
  const entry = spec_of(key);
  if (stored.has(key)) {
    const value = stored.get(key);
    if (entry.valid(value)) return value as Settings[K];
  }
  if (entry.fallback_from !== undefined) {
    return read_setting(stored, entry.fallback_from) as Settings[K];
  }
  return entry.default as Settings[K];
}

// ---------------------------------------------------------------------------
// The ffscouter-config database (ADR 0016). Store `settings` holds one
// `{key, value}` record for each Setting. Store `migrations` holds one `{id}`
// record for each one-time copy that ran, so the copy never runs twice.
// ---------------------------------------------------------------------------

const SETTINGS_STORE = "settings";
const MIGRATIONS_STORE = "migrations";

type SettingRecord = { key: string; value: unknown };
type MigrationRecord = { id: string; at: number };

interface ConfigDB extends DBSchema {
  [SETTINGS_STORE]: { key: string; value: SettingRecord };
  [MIGRATIONS_STORE]: { key: string; value: MigrationRecord };
}

// The upgrade steps of ffscouter-config. Every edition opens the same
// database, so a step never changes once it ships (ADR 0017).
const MIGRATIONS: ReadonlyMap<number, Migration<ConfigDB>> = new Map([
  [
    1,
    (db: IDBPDatabase<ConfigDB>) => {
      db.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
      db.createObjectStore(MIGRATIONS_STORE, { keyPath: "id" });
    },
  ],
]);

const DB_VERSION = 1;

// The marker of the one-time copy of the localStorage Settings.
export const LOCALSTORAGE_MIGRATION = "localstorage-settings";

// Every Setting that this build knows, as localStorage held it under
// `prefix`. Each value is copied as stored, without the type check: a value
// that only a newer build knows must survive the copy. A record without a
// value, an expired record, and text that is not JSON are left out.
export function read_legacy_settings(prefix: string): Map<string, unknown> {
  const found = new Map<string, unknown>();
  for (const key of SETTING_KEYS) {
    let raw: string | null;
    try {
      raw = localStorage.getItem(prefix + key);
    } catch {
      return found;
    }
    if (raw === null) continue;
    let item: unknown;
    try {
      item = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!is_object<"value" | "expiration">(item)) continue;
    if (item.value === undefined) continue;
    if (is_finite_number(item.expiration) && Date.now() > item.expiration) {
      continue;
    }
    found.set(key, item.value);
  }
  return found;
}

// One change of a Setting. A change without `value` removes the record, so
// the Setting reads as its default.
type Change = { key: string; value?: unknown };

export type FFConfigOptions = {
  // The localStorage prefix of the Settings that the one-time copy reads.
  legacy_prefix?: string;
  // Schedules the idle close of the database connection.
  schedule?: Schedule;
};

const UPDATED_EVENT = "ff-config-updated";

function fire_updated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UPDATED_EVENT));
  }
}

const same_value = (a: unknown, b: unknown) =>
  Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);

export class FFConfig {
  private idb: IdbDatabase<ConfigDB>;
  private legacy_prefix: string;
  private channel: BroadcastChannel | null = null;

  // The stored value of each Setting that has a record. Reads come from
  // here.
  private values = new Map<string, unknown>();
  // The value of each key as IndexedDB last held it, as far as this tab
  // knows. A failed write reverts a key to this value.
  private committed = new Map<string, unknown>();
  private loaded = false;
  private load_promise: Promise<void> | null = null;
  private warned_early_read = false;

  // Each change to `values` gets the next number. `changed_at` keeps the
  // number of the last change to each key, so a load that started earlier
  // does not overwrite it, and a failed write reverts only its own change.
  private change_count = 0;
  private changed_at = new Map<string, number>();

  constructor(db_name = "ffscouter-config", options: FFConfigOptions = {}) {
    this.legacy_prefix = options.legacy_prefix ?? "ffsv3-config";
    this.idb = new IdbDatabase<ConfigDB>(db_name, {
      version: DB_VERSION,
      migrations: MIGRATIONS,
      schedule: options.schedule,
    });
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(`ffconfig-channel-${db_name}`);
      this.channel.onmessage = (event) => this.receive(event.data);
      if (typeof (this.channel as any).unref === "function") {
        (this.channel as any).unref();
      }
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void this.reload();
      });
    }
  }

  // Reads every Setting into the snapshot. main() awaits it before the
  // features start. The first load also runs the one-time copy from
  // localStorage. If the database does not open, the tab runs on defaults
  // and the load still resolves (ADR 0017 rule 6).
  load = (): Promise<void> => {
    this.load_promise ??= (async () => {
      const started = this.change_count;
      const stored = await this.fetch(true);
      if (stored === null) {
        log.error("Settings did not load. This tab uses the defaults.");
      } else {
        this.apply_fetched(stored, started);
      }
      this.loaded = true;
      this.apply_log_level();
    })();
    return this.load_promise;
  };

  // Reads the snapshot again, for a tab that becomes visible. A key that
  // changed in this tab after the read started keeps its new value.
  reload = async (): Promise<void> => {
    if (!this.loaded) return;
    const started = this.change_count;
    const stored = await this.fetch(false);
    if (stored === null) return;
    const before = this.values;
    this.apply_fetched(stored, started);
    const changed = SETTING_KEYS.some(
      (key) =>
        before.has(key) !== this.values.has(key) ||
        !same_value(before.get(key), this.values.get(key)),
    );
    if (changed) {
      this.apply_log_level();
      fire_updated();
    }
  };

  get = async <K extends SettingKey>(key: K): Promise<Settings[K]> => {
    await this.load();
    return read_setting(this.values, key);
  };

  get_many = async <K extends SettingKey>(
    keys: readonly K[],
  ): Promise<Pick<Settings, K>> => {
    await this.load();
    const out = {} as Pick<Settings, K>;
    for (const key of keys) out[key] = read_setting(this.values, key);
    return out;
  };

  get_all = async (): Promise<Settings> => this.get_many(SETTING_KEYS);

  // Writes a shallow patch. Each key in the patch gets its value, and null
  // is a value. A key whose value is undefined is skipped. The snapshot
  // changes at once, the patch commits in one transaction, and then the
  // other tabs hear of it and `ff-config-updated` fires. If the commit
  // fails, the change is reverted and the promise rejects.
  update = async (patch: Partial<Settings>): Promise<void> => {
    const changes: Change[] = [];
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) changes.push({ key, value });
    }
    if (changes.length === 0) return;
    await this.write(changes, true);
    fire_updated();
  };

  // Returns Settings to their defaults. With no keys, it resets every
  // Setting except the API key.
  reset = async (keys?: readonly SettingKey[]): Promise<void> => {
    const targets = keys ?? SETTING_KEYS.filter((key) => key !== CONFIG.KEY);
    if (targets.length === 0) return;
    await this.write(
      targets.map((key) => ({ key })),
      true,
    );
    fire_updated();
  };

  // A read from the snapshot. A read before the load ends returns the
  // default, unless this tab already wrote the key.
  private read<K extends SettingKey>(key: K): Settings[K] {
    if (!this.loaded && !this.warned_early_read && !this.values.has(key)) {
      this.warned_early_read = true;
      log.warn(`Setting ${key} was read before the Settings loaded.`);
    }
    return read_setting(this.values, key);
  }

  // A write from a deprecated setter. The setter cannot wait, so a failed
  // commit is logged here. It does not fire `ff-config-updated`, in this
  // tab or in the others: the callers of the setters fire it themselves,
  // and some setters run on every click.
  private write_sync(patch: Partial<Settings>): void {
    const changes = Object.entries(patch).map(([key, value]) => ({
      key,
      value,
    }));
    this.write(changes, false).catch((err: unknown) => {
      log.error("A Setting was not saved:", err);
    });
  }

  // `notify` tells the other tabs to fire `ff-config-updated`.
  private write = (
    changes: readonly Change[],
    notify: boolean,
  ): Promise<void> => {
    const mine = new Map<string, number>();
    for (const change of changes) {
      this.set_local(change);
      mine.set(change.key, this.change_count);
    }
    this.apply_log_level(changes);
    return this.commit(changes).then(
      () => {
        this.set_committed(changes);
        this.channel?.postMessage({ type: "settings", changes, notify });
      },
      (err: unknown) => {
        // A key that changed again after this write keeps its new value.
        // Another key goes back to its saved value, so a write that also
        // failed earlier does not stay either.
        const reverted: Change[] = [];
        for (const { key } of changes) {
          if (this.changed_at.get(key) !== mine.get(key)) continue;
          const change = this.committed.has(key)
            ? { key, value: this.committed.get(key) }
            : { key };
          this.set_local(change);
          reverted.push(change);
        }
        this.apply_log_level(reverted);
        fire_updated();
        throw err;
      },
    );
  };

  private commit = async (changes: readonly Change[]): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(SETTINGS_STORE, "readwrite");
      try {
        for (const change of changes) {
          const request =
            "value" in change
              ? tx.store.put({ key: change.key, value: change.value })
              : tx.store.delete(change.key);
          // tx.done reports a failure, so one request need not.
          request.catch(() => {});
        }
      } catch (err) {
        // A value that IndexedDB cannot store throws here. The abort keeps
        // the rest of the patch out too, so the patch saves whole or not
        // at all.
        tx.done.catch(() => {});
        tx.abort();
        throw err;
      }
      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  private set_local(change: Change): void {
    if ("value" in change) {
      this.values.set(change.key, change.value);
    } else {
      this.values.delete(change.key);
    }
    this.change_count++;
    this.changed_at.set(change.key, this.change_count);
  }

  // A commit from another tab.
  private receive = (data: unknown): void => {
    if (!is_object<"type" | "changes" | "notify">(data)) return;
    if (data.type !== "settings" || !Array.isArray(data.changes)) return;
    const changes = data.changes.filter(
      (c: unknown): c is Change =>
        is_object<"key">(c) && typeof c.key === "string",
    );
    for (const change of changes) this.set_local(change);
    this.set_committed(changes);
    this.apply_log_level(changes);
    if (data.notify !== false) fire_updated();
  };

  // All stored Settings, or null if the database did not open. With
  // `migrate`, the one-time copy from localStorage runs first, in the same
  // transaction as its marker, so two tabs never both copy.
  private fetch = async (
    migrate: boolean,
  ): Promise<Map<string, unknown> | null> => {
    let db: IDBPDatabase<ConfigDB>;
    try {
      db = await this.idb.start_op();
    } catch {
      return null;
    }
    try {
      let records: SettingRecord[];
      if (migrate) {
        const tx = db.transaction(
          [SETTINGS_STORE, MIGRATIONS_STORE],
          "readwrite",
        );
        const marker = await tx
          .objectStore(MIGRATIONS_STORE)
          .get(LOCALSTORAGE_MIGRATION);
        if (marker === undefined) {
          // A key that already has a record keeps it: the copy never
          // overwrites a newer write.
          const settings = tx.objectStore(SETTINGS_STORE);
          const present = new Set(await settings.getAllKeys());
          for (const [key, value] of this.legacy_settings()) {
            if (!present.has(key)) {
              // tx.done reports a failure, so one request need not.
              settings.put({ key, value }).catch(() => {});
            }
          }
          tx.objectStore(MIGRATIONS_STORE)
            .put({ id: LOCALSTORAGE_MIGRATION, at: Date.now() })
            .catch(() => {});
          log.info("Copied the Settings from localStorage.");
        }
        records = await tx.objectStore(SETTINGS_STORE).getAll();
        await tx.done;
      } else {
        records = await db.getAll(SETTINGS_STORE);
      }
      return new Map(records.map((r) => [r.key, r.value]));
    } catch (err) {
      log.error("Could not read the Settings:", err);
      return null;
    } finally {
      this.idb.end_op();
    }
  };

  // The v2 migration first moves the oldest Settings into the v3 keys.
  private legacy_settings(): Map<string, unknown> {
    try {
      run_migration();
    } catch (err) {
      log.error("The v2 Settings migration failed:", err);
    }
    return read_legacy_settings(this.legacy_prefix);
  }

  private set_committed(changes: readonly Change[]): void {
    for (const change of changes) {
      if ("value" in change) {
        this.committed.set(change.key, change.value);
      } else {
        this.committed.delete(change.key);
      }
    }
  }

  private apply_fetched(stored: Map<string, unknown>, started: number): void {
    this.committed = new Map(stored);
    for (const [key, at] of this.changed_at) {
      if (at <= started) continue;
      if (this.values.has(key)) {
        stored.set(key, this.values.get(key));
      } else {
        stored.delete(key);
      }
    }
    this.values = stored;
  }

  // The logger follows debug_logs. With `changes`, only a change to
  // debug_logs sets the level.
  private apply_log_level(changes?: readonly Change[]): void {
    if (changes?.every((c) => c.key !== CONFIG.DEBUG_LOGS)) return;
    logger.setLevel(
      read_setting(this.values, CONFIG.DEBUG_LOGS)
        ? LogLevel.DEBUG
        : LogLevel.INFO,
    );
  }

  // The synchronous accessors below read and write the snapshot. They stay
  // until the call sites move to get, get_many and update.

  /** @deprecated Use `get("key")`. */
  get key(): Settings["key"] {
    return this.read("key");
  }

  /** @deprecated Use `update({ key })`. */
  set key(value: Settings["key"]) {
    this.write_sync({ key: value });
  }

  /** @deprecated Use `get("low_ff_range")`. */
  get low_ff_range(): Settings["low_ff_range"] {
    return this.read("low_ff_range");
  }

  /** @deprecated Use `update({ low_ff_range })`. */
  set low_ff_range(value: Settings["low_ff_range"]) {
    this.write_sync({ low_ff_range: value });
  }

  /** @deprecated Use `get("high_ff_range")`. */
  get high_ff_range(): Settings["high_ff_range"] {
    return this.read("high_ff_range");
  }

  /** @deprecated Use `update({ high_ff_range })`. */
  set high_ff_range(value: Settings["high_ff_range"]) {
    this.write_sync({ high_ff_range: value });
  }

  /** @deprecated Use `get("max_ff_range")`. */
  get max_ff_range(): Settings["max_ff_range"] {
    return this.read("max_ff_range");
  }

  /** @deprecated Use `update({ max_ff_range })`. */
  set max_ff_range(value: Settings["max_ff_range"]) {
    this.write_sync({ max_ff_range: value });
  }

  /** @deprecated Use `get("chain_button_enabled")`. */
  get chain_button_enabled(): Settings["chain_button_enabled"] {
    return this.read("chain_button_enabled");
  }

  /** @deprecated Use `update({ chain_button_enabled })`. */
  set chain_button_enabled(value: Settings["chain_button_enabled"]) {
    this.write_sync({ chain_button_enabled: value });
  }

  /** @deprecated Use `get("chain_link_type")`. */
  get chain_link_type(): Settings["chain_link_type"] {
    return this.read("chain_link_type");
  }

  /** @deprecated Use `update({ chain_link_type })`. */
  set chain_link_type(value: Settings["chain_link_type"]) {
    this.write_sync({ chain_link_type: value });
  }

  /** @deprecated Use `get("chain_tab_type")`. */
  get chain_tab_type(): Settings["chain_tab_type"] {
    return this.read("chain_tab_type");
  }

  /** @deprecated Use `update({ chain_tab_type })`. */
  set chain_tab_type(value: Settings["chain_tab_type"]) {
    this.write_sync({ chain_tab_type: value });
  }

  /** @deprecated Use `get("chain_ff_target")`. */
  get chain_ff_target(): Settings["chain_ff_target"] {
    return this.read("chain_ff_target");
  }

  /** @deprecated Use `update({ chain_ff_target })`. */
  set chain_ff_target(value: Settings["chain_ff_target"]) {
    this.write_sync({ chain_ff_target: value });
  }

  /** @deprecated Use `get("ff_history_enabled")`. */
  get ff_history_enabled(): Settings["ff_history_enabled"] {
    return this.read("ff_history_enabled");
  }

  /** @deprecated Use `update({ ff_history_enabled })`. */
  set ff_history_enabled(value: Settings["ff_history_enabled"]) {
    this.write_sync({ ff_history_enabled: value });
  }

  /** @deprecated Use `get("factions_col_display")`. */
  get factions_col_display(): Settings["factions_col_display"] {
    return this.read("factions_col_display");
  }

  /** @deprecated Use `update({ factions_col_display })`. */
  set factions_col_display(value: Settings["factions_col_display"]) {
    this.write_sync({ factions_col_display: value });
  }

  /** @deprecated Use `get("war_col_display")`. */
  get war_col_display(): Settings["war_col_display"] {
    return this.read("war_col_display");
  }

  /** @deprecated Use `update({ war_col_display })`. */
  set war_col_display(value: Settings["war_col_display"]) {
    this.write_sync({ war_col_display: value });
  }

  /** @deprecated Use `get("mini_profile_display")`. */
  get mini_profile_display(): Settings["mini_profile_display"] {
    return this.read("mini_profile_display");
  }

  /** @deprecated Use `update({ mini_profile_display })`. */
  set mini_profile_display(value: Settings["mini_profile_display"]) {
    this.write_sync({ mini_profile_display: value });
  }

  /** @deprecated Use `get("debug_logs")`. */
  get debug_logs(): Settings["debug_logs"] {
    return this.read("debug_logs");
  }

  /** @deprecated Use `update({ debug_logs })`. */
  set debug_logs(value: Settings["debug_logs"]) {
    this.write_sync({ debug_logs: value });
  }

  /** @deprecated Use `get("analytics_enabled")`. */
  get analytics_enabled(): Settings["analytics_enabled"] {
    return this.read("analytics_enabled");
  }

  /** @deprecated Use `update({ analytics_enabled })`. */
  set analytics_enabled(value: Settings["analytics_enabled"]) {
    this.write_sync({ analytics_enabled: value });
  }

  /** @deprecated Use `get("faction_filter_state")`. */
  get faction_filter_state(): Settings["faction_filter_state"] {
    return this.read("faction_filter_state");
  }

  /** @deprecated Use `update({ faction_filter_state })`. */
  set faction_filter_state(value: Settings["faction_filter_state"]) {
    this.write_sync({ faction_filter_state: value });
  }

  /** @deprecated Use `get("faction_filter_collapsed")`. */
  get faction_filter_collapsed(): Settings["faction_filter_collapsed"] {
    return this.read("faction_filter_collapsed");
  }

  /** @deprecated Use `update({ faction_filter_collapsed })`. */
  set faction_filter_collapsed(value: Settings["faction_filter_collapsed"]) {
    this.write_sync({ faction_filter_collapsed: value });
  }

  /** @deprecated Use `get("war_filter_state")`. */
  get war_filter_state(): Settings["war_filter_state"] {
    return this.read("war_filter_state");
  }

  /** @deprecated Use `update({ war_filter_state })`. */
  set war_filter_state(value: Settings["war_filter_state"]) {
    this.write_sync({ war_filter_state: value });
  }

  /** @deprecated Use `get("war_filter_collapsed")`. */
  get war_filter_collapsed(): Settings["war_filter_collapsed"] {
    return this.read("war_filter_collapsed");
  }

  /** @deprecated Use `update({ war_filter_collapsed })`. */
  set war_filter_collapsed(value: Settings["war_filter_collapsed"]) {
    this.write_sync({ war_filter_collapsed: value });
  }

  /** @deprecated Use `get("chain_min_level")`. */
  get chain_min_level(): Settings["chain_min_level"] {
    return this.read("chain_min_level");
  }

  /** @deprecated Use `update({ chain_min_level })`. */
  set chain_min_level(value: Settings["chain_min_level"]) {
    this.write_sync({ chain_min_level: value });
  }

  /** @deprecated Use `get("chain_max_level")`. */
  get chain_max_level(): Settings["chain_max_level"] {
    return this.read("chain_max_level");
  }

  /** @deprecated Use `update({ chain_max_level })`. */
  set chain_max_level(value: Settings["chain_max_level"]) {
    this.write_sync({ chain_max_level: value });
  }

  /** @deprecated Use `get("chain_inactive")`. */
  get chain_inactive(): Settings["chain_inactive"] {
    return this.read("chain_inactive");
  }

  /** @deprecated Use `update({ chain_inactive })`. */
  set chain_inactive(value: Settings["chain_inactive"]) {
    this.write_sync({ chain_inactive: value });
  }

  /** @deprecated Use `get("chain_min_ff")`. */
  get chain_min_ff(): Settings["chain_min_ff"] {
    return this.read("chain_min_ff");
  }

  /** @deprecated Use `update({ chain_min_ff })`. */
  set chain_min_ff(value: Settings["chain_min_ff"]) {
    this.write_sync({ chain_min_ff: value });
  }

  /** @deprecated Use `get("chain_max_ff")`. */
  get chain_max_ff(): Settings["chain_max_ff"] {
    return this.read("chain_max_ff");
  }

  /** @deprecated Use `update({ chain_max_ff })`. */
  set chain_max_ff(value: Settings["chain_max_ff"]) {
    // The chain button reads chain_ff_target too, so both follow.
    this.write_sync({ chain_max_ff: value, chain_ff_target: value });
  }

  /** @deprecated Use `get("chain_factionless")`. */
  get chain_factionless(): Settings["chain_factionless"] {
    return this.read("chain_factionless");
  }

  /** @deprecated Use `update({ chain_factionless })`. */
  set chain_factionless(value: Settings["chain_factionless"]) {
    this.write_sync({ chain_factionless: value });
  }

  /** @deprecated Use `get("chain_targets")`. */
  get chain_targets(): Settings["chain_targets"] {
    return this.read("chain_targets");
  }

  /** @deprecated Use `update({ chain_targets })`. */
  set chain_targets(value: Settings["chain_targets"]) {
    this.write_sync({ chain_targets: value });
  }

  /** @deprecated Use `get("chain_target_index")`. */
  get chain_target_index(): Settings["chain_target_index"] {
    return this.read("chain_target_index");
  }

  /** @deprecated Use `update({ chain_target_index })`. */
  set chain_target_index(value: Settings["chain_target_index"]) {
    this.write_sync({ chain_target_index: value });
  }

  /** @deprecated Use `get("gauge_marker_type")`. */
  get gauge_marker_type(): Settings["gauge_marker_type"] {
    return this.read("gauge_marker_type");
  }

  /** @deprecated Use `update({ gauge_marker_type })`. */
  set gauge_marker_type(value: Settings["gauge_marker_type"]) {
    this.write_sync({ gauge_marker_type: value });
  }

  /** @deprecated Use `get("gauge_marker_scale")`. */
  get gauge_marker_scale(): Settings["gauge_marker_scale"] {
    return this.read("gauge_marker_scale");
  }

  /** @deprecated Use `update({ gauge_marker_scale })`. */
  set gauge_marker_scale(value: Settings["gauge_marker_scale"]) {
    this.write_sync({ gauge_marker_scale: value });
  }

  /** @deprecated Use `get("gauge_marker_border_width")`. */
  get gauge_marker_border_width(): Settings["gauge_marker_border_width"] {
    return this.read("gauge_marker_border_width");
  }

  /** @deprecated Use `update({ gauge_marker_border_width })`. */
  set gauge_marker_border_width(value: Settings["gauge_marker_border_width"]) {
    this.write_sync({ gauge_marker_border_width: value });
  }

  /** @deprecated Use `get("gauge_marker_justify")`. */
  get gauge_marker_justify(): Settings["gauge_marker_justify"] {
    return this.read("gauge_marker_justify");
  }

  /** @deprecated Use `update({ gauge_marker_justify })`. */
  set gauge_marker_justify(value: Settings["gauge_marker_justify"]) {
    this.write_sync({ gauge_marker_justify: value });
  }

  /** @deprecated Use `get("war_quick_attack_action")`. */
  get war_quick_attack_action(): Settings["war_quick_attack_action"] {
    return this.read("war_quick_attack_action");
  }

  /** @deprecated Use `update({ war_quick_attack_action })`. */
  set war_quick_attack_action(value: Settings["war_quick_attack_action"]) {
    this.write_sync({ war_quick_attack_action: value });
  }

  /** @deprecated Use `get("network_interception_enabled")`. */
  get network_interception_enabled(): Settings["network_interception_enabled"] {
    return this.read("network_interception_enabled");
  }

  /** @deprecated Use `update({ network_interception_enabled })`. */
  set network_interception_enabled(value: Settings["network_interception_enabled"]) {
    this.write_sync({ network_interception_enabled: value });
  }

  /** @deprecated Use `get("status_attack_links_enabled")`. */
  get status_attack_links_enabled(): Settings["status_attack_links_enabled"] {
    return this.read("status_attack_links_enabled");
  }

  /** @deprecated Use `update({ status_attack_links_enabled })`. */
  set status_attack_links_enabled(value: Settings["status_attack_links_enabled"]) {
    this.write_sync({ status_attack_links_enabled: value });
  }

  /** @deprecated Use `get("debug_disable_pda_http")`. */
  get debug_disable_pda_http(): Settings["debug_disable_pda_http"] {
    return this.read("debug_disable_pda_http");
  }

  /** @deprecated Use `update({ debug_disable_pda_http })`. */
  set debug_disable_pda_http(value: Settings["debug_disable_pda_http"]) {
    this.write_sync({ debug_disable_pda_http: value });
  }

  /** @deprecated Use `get("debug_force_react_fallback")`. */
  get debug_force_react_fallback(): Settings["debug_force_react_fallback"] {
    return this.read("debug_force_react_fallback");
  }

  /** @deprecated Use `update({ debug_force_react_fallback })`. */
  set debug_force_react_fallback(value: Settings["debug_force_react_fallback"]) {
    this.write_sync({ debug_force_react_fallback: value });
  }

  /** @deprecated Use `get("color_scheme")`. */
  get color_scheme(): Settings["color_scheme"] {
    return this.read("color_scheme");
  }

  /** @deprecated Use `update({ color_scheme })`. */
  set color_scheme(value: Settings["color_scheme"]) {
    this.write_sync({ color_scheme: value });
  }

  /** @deprecated Use `get("custom_colors")`. */
  get custom_colors(): Settings["custom_colors"] {
    return this.read("custom_colors");
  }

  /** @deprecated Use `update({ custom_colors })`. */
  set custom_colors(value: Settings["custom_colors"]) {
    this.write_sync({ custom_colors: value });
  }

  /** @deprecated Use `get("settings_panel_own_profile_only")`. */
  get settings_panel_own_profile_only(): Settings["settings_panel_own_profile_only"] {
    return this.read("settings_panel_own_profile_only");
  }

  /** @deprecated Use `update({ settings_panel_own_profile_only })`. */
  set settings_panel_own_profile_only(value: Settings["settings_panel_own_profile_only"]) {
    this.write_sync({ settings_panel_own_profile_only: value });
  }

  /** @deprecated Use `get("faction_filter_enabled")`. */
  get faction_filter_enabled(): Settings["faction_filter_enabled"] {
    return this.read("faction_filter_enabled");
  }

  /** @deprecated Use `update({ faction_filter_enabled })`. */
  set faction_filter_enabled(value: Settings["faction_filter_enabled"]) {
    this.write_sync({ faction_filter_enabled: value });
  }

  /** @deprecated Use `get("war_filter_enabled")`. */
  get war_filter_enabled(): Settings["war_filter_enabled"] {
    return this.read("war_filter_enabled");
  }

  /** @deprecated Use `update({ war_filter_enabled })`. */
  set war_filter_enabled(value: Settings["war_filter_enabled"]) {
    this.write_sync({ war_filter_enabled: value });
  }

  /** @deprecated Use `get("stat_distribution_badge_enabled")`. */
  get stat_distribution_badge_enabled(): Settings["stat_distribution_badge_enabled"] {
    return this.read("stat_distribution_badge_enabled");
  }

  /** @deprecated Use `update({ stat_distribution_badge_enabled })`. */
  set stat_distribution_badge_enabled(value: Settings["stat_distribution_badge_enabled"]) {
    this.write_sync({ stat_distribution_badge_enabled: value });
  }

  /** @deprecated Use `get("bounty_board_enabled")`. */
  get bounty_board_enabled(): Settings["bounty_board_enabled"] {
    return this.read("bounty_board_enabled");
  }

  /** @deprecated Use `update({ bounty_board_enabled })`. */
  set bounty_board_enabled(value: Settings["bounty_board_enabled"]) {
    this.write_sync({ bounty_board_enabled: value });
  }

  /** @deprecated Use `get("od_insurance_enabled")`. */
  get od_insurance_enabled(): Settings["od_insurance_enabled"] {
    return this.read("od_insurance_enabled");
  }

  /** @deprecated Use `update({ od_insurance_enabled })`. */
  set od_insurance_enabled(value: Settings["od_insurance_enabled"]) {
    this.write_sync({ od_insurance_enabled: value });
  }

  /** @deprecated Use `get("bounty_attack_action")`. */
  get bounty_attack_action(): Settings["bounty_attack_action"] {
    return this.read("bounty_attack_action");
  }

  /** @deprecated Use `update({ bounty_attack_action })`. */
  set bounty_attack_action(value: Settings["bounty_attack_action"]) {
    this.write_sync({ bounty_attack_action: value });
  }
}

export const ffconfig = new FFConfig("ffscouter-config");
