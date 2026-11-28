import type { FFTarget } from "./api";
import logger, { LogLevel } from "./logger";
import { Storage as StorageUtil } from "./storage";
import type { TornApiKey } from "./types";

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

// Type checks for stored settings. localStorage can hold any JSON value, so
// a getter checks the stored value against its declared type. Only types are
// checked, not ranges.
const is_finite_number = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const is_boolean = (v: unknown): v is boolean => typeof v === "boolean";
const is_string = (v: unknown): v is string => typeof v === "string";
const is_string_array = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(is_string);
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

enum CONFIG {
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

export class FFConfig {
  private name: string;
  private storage: StorageUtil;

  constructor(name: string) {
    this.name = name;
    this.storage = new StorageUtil(this.name);
    // Apply saved debug logs preference to logger at startup
    logger.setLevel(this.debug_logs ? LogLevel.DEBUG : LogLevel.INFO);
  }

  // An enum setting. A stored value outside the enum, for example a scheme
  // that only a beta build knows, reads as the default. The stored value
  // stays, so that build still finds it.
  private get_enum<T extends string>(
    key: CONFIG,
    members: Record<string, T>,
    fallback: T,
  ): T {
    const stored: unknown = this.storage.get(key);
    return (Object.values(members) as unknown[]).includes(stored)
      ? (stored as T)
      : fallback;
  }

  // A setting of another type. A stored value that is not of that type reads
  // as the fallback, as an unknown enum value does. The stored value stays.
  private get_valid<T, F>(
    key: CONFIG,
    is_valid: (v: unknown) => v is T,
    fallback: F,
  ): T | F {
    const stored: unknown = this.storage.get(key);
    return is_valid(stored) ? stored : fallback;
  }

  // A number stored as text, such as "2", is not a number and reads as the
  // fallback.
  private get_number(key: CONFIG, fallback: number): number {
    return this.get_valid(key, is_finite_number, fallback);
  }

  // Unset reads as null, and so does a stored value that is not a number.
  private get_nullable_number(key: CONFIG): number | null {
    return this.get_valid(key, is_finite_number, null);
  }

  private get_boolean(key: CONFIG, fallback: boolean): boolean {
    return this.get_valid(key, is_boolean, fallback);
  }

  private get_string(key: CONFIG, fallback: string): string {
    return this.get_valid(key, is_string, fallback);
  }

  get key(): TornApiKey {
    return this.get_string(CONFIG.KEY, "");
  }

  set key(key: TornApiKey) {
    this.storage.set(CONFIG.KEY, key);
  }

  get low_ff_range(): number {
    return this.get_number(CONFIG.LOW_FF_RANGE, CONFIG_DEFAULTS.low_ff_range);
  }

  set low_ff_range(val: number) {
    this.storage.set(CONFIG.LOW_FF_RANGE, val);
  }

  get high_ff_range(): number {
    return this.get_number(CONFIG.HIGH_FF_RANGE, CONFIG_DEFAULTS.high_ff_range);
  }

  set high_ff_range(val: number) {
    this.storage.set(CONFIG.HIGH_FF_RANGE, val);
  }

  get max_ff_range(): number {
    return this.get_number(CONFIG.MAX_FF_RANGE, CONFIG_DEFAULTS.max_ff_range);
  }

  set max_ff_range(val: number) {
    this.storage.set(CONFIG.MAX_FF_RANGE, val);
  }

  get chain_button_enabled(): boolean {
    return this.get_boolean(
      CONFIG.CHAIN_BUTTON_ENABLED,
      CONFIG_DEFAULTS.chain_button_enabled,
    );
  }

  set chain_button_enabled(val: boolean) {
    this.storage.set(CONFIG.CHAIN_BUTTON_ENABLED, val);
  }

  get chain_link_type(): ChainLinkType {
    return this.get_enum(
      CONFIG.CHAIN_LINK_TYPE,
      ChainLinkType,
      CONFIG_DEFAULTS.chain_link_type,
    );
  }

  set chain_link_type(val: ChainLinkType) {
    this.storage.set(CONFIG.CHAIN_LINK_TYPE, val);
  }

  get chain_tab_type(): ChainTabType {
    return this.get_enum(
      CONFIG.CHAIN_TAB_TYPE,
      ChainTabType,
      CONFIG_DEFAULTS.chain_tab_type,
    );
  }

  set chain_tab_type(val: ChainTabType) {
    this.storage.set(CONFIG.CHAIN_TAB_TYPE, val);
  }

  get war_quick_attack_action(): WarQuickAttackAction {
    return this.get_enum(
      CONFIG.WAR_QUICK_ATTACK_ACTION,
      WarQuickAttackAction,
      CONFIG_DEFAULTS.war_quick_attack_action,
    );
  }

  set war_quick_attack_action(val: WarQuickAttackAction) {
    this.storage.set(CONFIG.WAR_QUICK_ATTACK_ACTION, val);
  }

  get chain_ff_target(): number {
    return this.get_number(
      CONFIG.CHAIN_FF_TARGET,
      CONFIG_DEFAULTS.chain_ff_target,
    );
  }

  set chain_ff_target(val: number) {
    this.storage.set(CONFIG.CHAIN_FF_TARGET, val);
  }

  get chain_min_level(): number | null {
    return this.get_nullable_number(CONFIG.CHAIN_MIN_LEVEL);
  }

  set chain_min_level(val: number | null) {
    if (val === null) {
      this.storage.remove(CONFIG.CHAIN_MIN_LEVEL);
    } else {
      this.storage.set(CONFIG.CHAIN_MIN_LEVEL, val);
    }
  }

  get chain_max_level(): number | null {
    return this.get_nullable_number(CONFIG.CHAIN_MAX_LEVEL);
  }

  set chain_max_level(val: number | null) {
    if (val === null) {
      this.storage.remove(CONFIG.CHAIN_MAX_LEVEL);
    } else {
      this.storage.set(CONFIG.CHAIN_MAX_LEVEL, val);
    }
  }

  get chain_inactive(): boolean {
    return this.get_boolean(
      CONFIG.CHAIN_INACTIVE,
      CONFIG_DEFAULTS.chain_inactive,
    );
  }

  set chain_inactive(val: boolean) {
    this.storage.set(CONFIG.CHAIN_INACTIVE, val);
  }

  get chain_min_ff(): number | null {
    return this.get_nullable_number(CONFIG.CHAIN_MIN_FF);
  }

  set chain_min_ff(val: number | null) {
    if (val === null) {
      this.storage.remove(CONFIG.CHAIN_MIN_FF);
    } else {
      this.storage.set(CONFIG.CHAIN_MIN_FF, val);
    }
  }

  get chain_max_ff(): number {
    // An invalid chain_max_ff counts as absent, so it falls back to
    // chain_ff_target, which must be valid too.
    return this.get_number(
      CONFIG.CHAIN_MAX_FF,
      this.get_number(CONFIG.CHAIN_FF_TARGET, CONFIG_DEFAULTS.chain_max_ff),
    );
  }

  set chain_max_ff(val: number) {
    this.storage.set(CONFIG.CHAIN_MAX_FF, val);
    this.storage.set(CONFIG.CHAIN_FF_TARGET, val);
  }

  get chain_factionless(): boolean {
    return this.get_boolean(
      CONFIG.CHAIN_FACTIONLESS,
      CONFIG_DEFAULTS.chain_factionless,
    );
  }

  set chain_factionless(val: boolean) {
    this.storage.set(CONFIG.CHAIN_FACTIONLESS, val);
  }

  get ff_history_enabled(): boolean {
    return this.get_boolean(
      CONFIG.FF_HISTORY_ENABLED,
      CONFIG_DEFAULTS.ff_history_enabled,
    );
  }

  set ff_history_enabled(val: boolean) {
    this.storage.set(CONFIG.FF_HISTORY_ENABLED, val);
  }

  get factions_col_display(): FactionsColDisplay {
    return this.get_enum(
      CONFIG.FACTIONS_COL_DISPLAY,
      FactionsColDisplay,
      CONFIG_DEFAULTS.factions_col_display,
    );
  }

  set factions_col_display(val: FactionsColDisplay) {
    this.storage.set(CONFIG.FACTIONS_COL_DISPLAY, val);
  }

  get war_col_display(): FactionsColDisplay {
    return this.get_enum(
      CONFIG.WAR_COL_DISPLAY,
      FactionsColDisplay,
      CONFIG_DEFAULTS.war_col_display,
    );
  }

  set war_col_display(val: FactionsColDisplay) {
    this.storage.set(CONFIG.WAR_COL_DISPLAY, val);
  }

  get mini_profile_display(): MiniProfileDisplay {
    return this.get_enum(
      CONFIG.MINI_PROFILE_DISPLAY,
      MiniProfileDisplay,
      CONFIG_DEFAULTS.mini_profile_display,
    );
  }

  set mini_profile_display(val: MiniProfileDisplay) {
    this.storage.set(CONFIG.MINI_PROFILE_DISPLAY, val);
  }

  get debug_logs(): boolean {
    return this.get_boolean(CONFIG.DEBUG_LOGS, CONFIG_DEFAULTS.debug_logs);
  }

  set debug_logs(val: boolean) {
    this.storage.set(CONFIG.DEBUG_LOGS, val);
    logger.setLevel(val ? LogLevel.DEBUG : LogLevel.INFO);
  }

  get analytics_enabled(): boolean {
    return this.get_boolean(
      CONFIG.ANALYTICS_ENABLED,
      CONFIG_DEFAULTS.analytics_enabled,
    );
  }

  set analytics_enabled(val: boolean) {
    this.storage.set(CONFIG.ANALYTICS_ENABLED, val);
  }

  get network_interception_enabled(): boolean {
    return this.get_boolean(
      CONFIG.NETWORK_INTERCEPTION_ENABLED,
      CONFIG_DEFAULTS.network_interception_enabled,
    );
  }

  set network_interception_enabled(val: boolean) {
    this.storage.set(CONFIG.NETWORK_INTERCEPTION_ENABLED, val);
  }

  get status_attack_links_enabled(): boolean {
    return this.get_boolean(
      CONFIG.STATUS_ATTACK_LINKS_ENABLED,
      CONFIG_DEFAULTS.status_attack_links_enabled,
    );
  }

  set status_attack_links_enabled(val: boolean) {
    this.storage.set(CONFIG.STATUS_ATTACK_LINKS_ENABLED, val);
  }

  get settings_panel_own_profile_only(): boolean {
    return this.get_boolean(
      CONFIG.SETTINGS_PANEL_OWN_PROFILE_ONLY,
      CONFIG_DEFAULTS.settings_panel_own_profile_only,
    );
  }

  set settings_panel_own_profile_only(val: boolean) {
    this.storage.set(CONFIG.SETTINGS_PANEL_OWN_PROFILE_ONLY, val);
  }

  get faction_filter_enabled(): boolean {
    return this.get_boolean(
      CONFIG.FACTION_FILTER_ENABLED,
      CONFIG_DEFAULTS.faction_filter_enabled,
    );
  }

  set faction_filter_enabled(val: boolean) {
    this.storage.set(CONFIG.FACTION_FILTER_ENABLED, val);
  }

  get war_filter_enabled(): boolean {
    return this.get_boolean(
      CONFIG.WAR_FILTER_ENABLED,
      CONFIG_DEFAULTS.war_filter_enabled,
    );
  }

  set war_filter_enabled(val: boolean) {
    this.storage.set(CONFIG.WAR_FILTER_ENABLED, val);
  }

  get stat_distribution_badge_enabled(): boolean {
    return this.get_boolean(
      CONFIG.STAT_DISTRIBUTION_BADGE_ENABLED,
      CONFIG_DEFAULTS.stat_distribution_badge_enabled,
    );
  }

  set stat_distribution_badge_enabled(val: boolean) {
    this.storage.set(CONFIG.STAT_DISTRIBUTION_BADGE_ENABLED, val);
  }

  get bounty_board_enabled(): boolean {
    return this.get_boolean(
      CONFIG.BOUNTY_BOARD_ENABLED,
      CONFIG_DEFAULTS.bounty_board_enabled,
    );
  }

  set bounty_board_enabled(val: boolean) {
    this.storage.set(CONFIG.BOUNTY_BOARD_ENABLED, val);
  }

  get od_insurance_enabled(): boolean {
    return this.get_boolean(
      CONFIG.OD_INSURANCE_ENABLED,
      CONFIG_DEFAULTS.od_insurance_enabled,
    );
  }

  set od_insurance_enabled(val: boolean) {
    this.storage.set(CONFIG.OD_INSURANCE_ENABLED, val);
  }

  get bounty_attack_action(): WarQuickAttackAction {
    return this.get_enum(
      CONFIG.BOUNTY_ATTACK_ACTION,
      WarQuickAttackAction,
      CONFIG_DEFAULTS.bounty_attack_action,
    );
  }

  set bounty_attack_action(val: WarQuickAttackAction) {
    this.storage.set(CONFIG.BOUNTY_ATTACK_ACTION, val);
  }

  get debug_disable_pda_http(): boolean {
    return this.get_boolean(
      CONFIG.DEBUG_DISABLE_PDA_HTTP,
      CONFIG_DEFAULTS.debug_disable_pda_http,
    );
  }

  set debug_disable_pda_http(val: boolean) {
    this.storage.set(CONFIG.DEBUG_DISABLE_PDA_HTTP, val);
  }

  get debug_force_react_fallback(): boolean {
    return this.get_boolean(
      CONFIG.DEBUG_FORCE_REACT_FALLBACK,
      CONFIG_DEFAULTS.debug_force_react_fallback,
    );
  }

  set debug_force_react_fallback(val: boolean) {
    this.storage.set(CONFIG.DEBUG_FORCE_REACT_FALLBACK, val);
  }

  get gauge_marker_type(): GaugeMarkerType {
    return this.get_enum(
      CONFIG.GAUGE_MARKER_TYPE,
      GaugeMarkerType,
      CONFIG_DEFAULTS.gauge_marker_type,
    );
  }

  set gauge_marker_type(val: GaugeMarkerType) {
    this.storage.set(CONFIG.GAUGE_MARKER_TYPE, val);
  }

  get gauge_marker_scale(): number {
    return this.get_number(
      CONFIG.GAUGE_MARKER_SCALE,
      CONFIG_DEFAULTS.gauge_marker_scale,
    );
  }

  set gauge_marker_scale(val: number) {
    this.storage.set(CONFIG.GAUGE_MARKER_SCALE, val);
  }

  get gauge_marker_border_width(): number {
    return this.get_number(
      CONFIG.GAUGE_MARKER_BORDER_WIDTH,
      CONFIG_DEFAULTS.gauge_marker_border_width,
    );
  }

  set gauge_marker_border_width(val: number) {
    this.storage.set(CONFIG.GAUGE_MARKER_BORDER_WIDTH, val);
  }

  get gauge_marker_justify(): GaugeMarkerJustify {
    return this.get_enum(
      CONFIG.GAUGE_MARKER_JUSTIFY,
      GaugeMarkerJustify,
      CONFIG_DEFAULTS.gauge_marker_justify,
    );
  }

  set gauge_marker_justify(val: GaugeMarkerJustify) {
    this.storage.set(CONFIG.GAUGE_MARKER_JUSTIFY, val);
  }

  get color_scheme(): ColorScheme {
    return this.get_enum(
      CONFIG.COLOR_SCHEME,
      ColorScheme,
      CONFIG_DEFAULTS.color_scheme,
    );
  }

  set color_scheme(val: ColorScheme) {
    this.storage.set(CONFIG.COLOR_SCHEME, val);
  }

  get custom_colors(): string[] | null {
    return this.get_valid(
      CONFIG.CUSTOM_COLORS,
      is_string_array,
      CONFIG_DEFAULTS.custom_colors,
    );
  }

  set custom_colors(val: string[] | null) {
    if (val === null) {
      this.storage.remove(CONFIG.CUSTOM_COLORS);
    } else {
      this.storage.set(CONFIG.CUSTOM_COLORS, val);
    }
  }

  get faction_filter_state(): any {
    return this.storage.get(CONFIG.FACTION_FILTER_STATE) ?? null;
  }

  set faction_filter_state(val: any) {
    this.storage.set(CONFIG.FACTION_FILTER_STATE, val);
  }

  get faction_filter_collapsed(): boolean {
    return this.get_boolean(CONFIG.FACTION_FILTER_COLLAPSED, false);
  }

  set faction_filter_collapsed(val: boolean) {
    this.storage.set(CONFIG.FACTION_FILTER_COLLAPSED, val);
  }

  get war_filter_state(): any {
    return this.storage.get(CONFIG.WAR_FILTER_STATE) ?? null;
  }

  set war_filter_state(val: any) {
    this.storage.set(CONFIG.WAR_FILTER_STATE, val);
  }

  get war_filter_collapsed(): boolean {
    return this.get_boolean(CONFIG.WAR_FILTER_COLLAPSED, false);
  }

  set war_filter_collapsed(val: boolean) {
    this.storage.set(CONFIG.WAR_FILTER_COLLAPSED, val);
  }

  get chain_targets(): CachedTargets | null {
    return this.get_valid(CONFIG.CHAIN_TARGETS, is_cached_targets, null);
  }

  set chain_targets(val: CachedTargets | null) {
    if (val === null) {
      this.storage.remove(CONFIG.CHAIN_TARGETS);
    } else {
      this.storage.set(CONFIG.CHAIN_TARGETS, val);
    }
  }

  get chain_target_index(): number {
    return this.get_number(CONFIG.CHAIN_TARGET_INDEX, 0);
  }

  set chain_target_index(val: number) {
    this.storage.set(CONFIG.CHAIN_TARGET_INDEX, val);
  }

  public reset(): void {
    this.storage.remove(CONFIG.LOW_FF_RANGE);
    this.storage.remove(CONFIG.HIGH_FF_RANGE);
    this.storage.remove(CONFIG.MAX_FF_RANGE);
    this.storage.remove(CONFIG.CHAIN_BUTTON_ENABLED);
    this.storage.remove(CONFIG.CHAIN_LINK_TYPE);
    this.storage.remove(CONFIG.CHAIN_TAB_TYPE);
    this.storage.remove(CONFIG.CHAIN_FF_TARGET);
    this.storage.remove(CONFIG.FF_HISTORY_ENABLED);
    this.storage.remove(CONFIG.FACTIONS_COL_DISPLAY);
    this.storage.remove(CONFIG.WAR_COL_DISPLAY);
    this.storage.remove(CONFIG.MINI_PROFILE_DISPLAY);
    this.storage.remove(CONFIG.DEBUG_LOGS);
    this.storage.remove(CONFIG.ANALYTICS_ENABLED);
    this.storage.remove(CONFIG.NETWORK_INTERCEPTION_ENABLED);
    this.storage.remove(CONFIG.FACTION_FILTER_STATE);
    this.storage.remove(CONFIG.FACTION_FILTER_COLLAPSED);
    this.storage.remove(CONFIG.WAR_FILTER_STATE);
    this.storage.remove(CONFIG.WAR_FILTER_COLLAPSED);
    this.storage.remove(CONFIG.CHAIN_MIN_LEVEL);
    this.storage.remove(CONFIG.CHAIN_MAX_LEVEL);
    this.storage.remove(CONFIG.CHAIN_INACTIVE);
    this.storage.remove(CONFIG.CHAIN_MIN_FF);
    this.storage.remove(CONFIG.CHAIN_MAX_FF);
    this.storage.remove(CONFIG.CHAIN_FACTIONLESS);
    this.storage.remove(CONFIG.CHAIN_TARGETS);
    this.storage.remove(CONFIG.CHAIN_TARGET_INDEX);
    this.storage.remove(CONFIG.GAUGE_MARKER_TYPE);
    this.storage.remove(CONFIG.GAUGE_MARKER_SCALE);
    this.storage.remove(CONFIG.GAUGE_MARKER_BORDER_WIDTH);
    this.storage.remove(CONFIG.GAUGE_MARKER_JUSTIFY);
    this.storage.remove(CONFIG.WAR_QUICK_ATTACK_ACTION);
    this.storage.remove(CONFIG.STATUS_ATTACK_LINKS_ENABLED);
    this.storage.remove(CONFIG.DEBUG_DISABLE_PDA_HTTP);
    this.storage.remove(CONFIG.DEBUG_FORCE_REACT_FALLBACK);
    this.storage.remove(CONFIG.COLOR_SCHEME);
    this.storage.remove(CONFIG.CUSTOM_COLORS);
    this.storage.remove(CONFIG.SETTINGS_PANEL_OWN_PROFILE_ONLY);
    this.storage.remove(CONFIG.FACTION_FILTER_ENABLED);
    this.storage.remove(CONFIG.WAR_FILTER_ENABLED);
    this.storage.remove(CONFIG.STAT_DISTRIBUTION_BADGE_ENABLED);
    this.storage.remove(CONFIG.BOUNTY_BOARD_ENABLED);
    this.storage.remove(CONFIG.OD_INSURANCE_ENABLED);
    this.storage.remove(CONFIG.BOUNTY_ATTACK_ACTION);
  }
}

export const ffconfig = new FFConfig("ffsv3-config");
