import { ffconfig } from "@utils/ffconfig";
import { type Feature, StartTime } from "../feature";
import "@ui/settings-panel";
import { TOAST_LEVEL, toast } from "@ui/toast";
import { check_key, type FFApiCheckResponse } from "@utils/api";
import { check_key_status } from "@utils/check_key";
import {
  create_ff_element,
  extract_id_from_url,
  getLocalUserId,
  torn_page,
  wait_for_element,
} from "@utils/dom";
import { ffscouter } from "@utils/ffscouter";
import logger from "@utils/logger";
import { clear_v2_data } from "@utils/migrate";
import { format_timestamp } from "@utils/strings";

export default {
  name: "FFScouter settings panel",
  description:
    "Give users a FFScouter settings box injected on the profile page",
  executionTime: StartTime.DocumentBody,

  async shouldRun() {
    // Run on the profile page
    return torn_page("profiles");
  },

  async run() {
    // Own-profile-only is opt-in and checked here rather than in shouldRun():
    // getLocalUserId() can wait up to 15s for the native settings-menu link to
    // appear, and shouldRun() is awaited sequentially for every feature in the
    // boot loop (src/index.ts) — a slow lookup there would stall every feature
    // queued after this one. See ADR 0008.
    if (ffconfig.settings_panel_own_profile_only) {
      const viewedId = extract_id_from_url(window.location.href);
      if (viewedId === null) {
        // No XID on the profile page at all means Torn is showing its own
        // "profile not found" error state, not an implicit self-view.
        return;
      }

      const localIdStr = await getLocalUserId();
      const localId =
        localIdStr !== null ? Number.parseInt(localIdStr, 10) : null;
      // Fail open when the logged-in user's own id can't be determined
      // (localId null/NaN): an opt-in restriction silently hiding the whole
      // panel is worse than it occasionally not applying.
      if (localId !== null && !Number.isNaN(localId) && viewedId !== localId) {
        return;
      }
    }

    const panel = await create_ff_element("ff-settings-panel");
    if (!panel) {
      toast(
        "FFScouter settings failed to load. This may be caused by a conflicting browser extension (e.g. AdBlocker Ultimate).",
        TOAST_LEVEL.ERROR,
      );
      return;
    }

    // Inject data
    panel.apiKey = ffconfig.key || "";
    panel.lowRange = ffconfig.low_ff_range;
    panel.highRange = ffconfig.high_ff_range;
    panel.maxRange = ffconfig.max_ff_range;
    panel.chainButtonEnabled = ffconfig.chain_button_enabled;
    panel.chainLinkType = ffconfig.chain_link_type;
    panel.chainTabType = ffconfig.chain_tab_type;
    panel.chainFFTarget = ffconfig.chain_ff_target;
    panel.chainMinLevel = ffconfig.chain_min_level;
    panel.chainMaxLevel = ffconfig.chain_max_level;
    panel.chainInactive = ffconfig.chain_inactive;
    panel.chainMinFF = ffconfig.chain_min_ff;
    panel.chainMaxFF = ffconfig.chain_max_ff;
    panel.chainFactionless = ffconfig.chain_factionless;
    panel.ffHistoryEnabled = ffconfig.ff_history_enabled;
    panel.factionsColDisplay = ffconfig.factions_col_display;
    panel.warColDisplay = ffconfig.war_col_display;
    panel.miniProfileDisplay = ffconfig.mini_profile_display;
    panel.debugLogs = ffconfig.debug_logs;
    panel.analyticsEnabled = ffconfig.analytics_enabled;
    panel.networkInterceptionEnabled = ffconfig.network_interception_enabled;
    panel.gaugeMarkerType = ffconfig.gauge_marker_type;
    panel.gaugeMarkerScale = ffconfig.gauge_marker_scale;
    panel.gaugeMarkerBorderWidth = ffconfig.gauge_marker_border_width;
    panel.gaugeMarkerJustify = ffconfig.gauge_marker_justify;
    panel.colorScheme = ffconfig.color_scheme;
    panel.warQuickAttackAction = ffconfig.war_quick_attack_action;
    panel.statusAttackLinksEnabled = ffconfig.status_attack_links_enabled;
    panel.debugDisablePdaHttp = ffconfig.debug_disable_pda_http;
    panel.debugForceReactFallback = ffconfig.debug_force_react_fallback;
    panel.settingsPanelOwnProfileOnly =
      ffconfig.settings_panel_own_profile_only;
    panel.factionFilterEnabled = ffconfig.faction_filter_enabled;
    panel.warFilterEnabled = ffconfig.war_filter_enabled;
    panel.statDistributionBadgeEnabled =
      ffconfig.stat_distribution_badge_enabled;
    panel.bountyBoardEnabled = ffconfig.bounty_board_enabled;
    panel.bountyAttackAction = ffconfig.bounty_attack_action;
    panel.odInsuranceEnabled = ffconfig.od_insurance_enabled;
    // isPremium starts as null (Unknown) and is resolved asynchronously after injection

    // Listen for the custom save event
    panel.addEventListener("ff-save", async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      // One update saves every field in one transaction. It fires
      // ff-config-updated when the commit ends, and it sets the logger level.
      try {
        await ffconfig.update({
          key: detail.apiKey,
          low_ff_range: detail.lowRange,
          high_ff_range: detail.highRange,
          max_ff_range: detail.maxRange,
          chain_button_enabled: detail.chainButtonEnabled,
          chain_link_type: detail.chainLinkType,
          chain_tab_type: detail.chainTabType,
          chain_ff_target: detail.chainFFTarget,
          chain_min_level: detail.chainMinLevel,
          chain_max_level: detail.chainMaxLevel,
          chain_inactive: detail.chainInactive,
          chain_min_ff: detail.chainMinFF,
          chain_max_ff: detail.chainMaxFF,
          chain_factionless: detail.chainFactionless,
          ff_history_enabled: detail.ffHistoryEnabled,
          factions_col_display: detail.factionsColDisplay,
          war_col_display: detail.warColDisplay,
          mini_profile_display: detail.miniProfileDisplay,
          debug_logs: detail.debugLogs,
          analytics_enabled: detail.analyticsEnabled,
          network_interception_enabled: detail.networkInterceptionEnabled,
          gauge_marker_type: detail.gaugeMarkerType,
          gauge_marker_scale: detail.gaugeMarkerScale,
          gauge_marker_border_width: detail.gaugeMarkerBorderWidth,
          gauge_marker_justify: detail.gaugeMarkerJustify,
          color_scheme: detail.colorScheme,
          war_quick_attack_action: detail.warQuickAttackAction,
          status_attack_links_enabled: detail.statusAttackLinksEnabled,
          debug_disable_pda_http: detail.debugDisablePdaHttp,
          debug_force_react_fallback: detail.debugForceReactFallback,
          settings_panel_own_profile_only: detail.settingsPanelOwnProfileOnly,
          faction_filter_enabled: detail.factionFilterEnabled,
          war_filter_enabled: detail.warFilterEnabled,
          stat_distribution_badge_enabled: detail.statDistributionBadgeEnabled,
          bounty_board_enabled: detail.bountyBoardEnabled,
          bounty_attack_action: detail.bountyAttackAction,
          od_insurance_enabled: detail.odInsuranceEnabled,
        });
      } catch (err) {
        logger.error("Failed to save settings", err);
        toast("Settings were not saved. Try again.", TOAST_LEVEL.ERROR);
        return;
      }
      document.body.style.setProperty(
        "--ffscouter-marker-scale",
        `${detail.gaugeMarkerScale / 100}`,
      );
      panel.isPremium = await check_key_status.is_premium(true);
      panel.isKeyRegistered = await check_key_status.is_registered(false);
      toast("Settings saved successfully!");
    });

    // Listen for the custom reset event
    panel.addEventListener("ff-reset", async () => {
      try {
        await ffconfig.reset();
      } catch (err) {
        logger.error("Failed to reset settings", err);
        toast("Settings were not reset. Try again.", TOAST_LEVEL.ERROR);
        return;
      }

      // Push defaults back to panel properties to update UI
      panel.apiKey = ffconfig.key || "";
      panel.lowRange = ffconfig.low_ff_range;
      panel.highRange = ffconfig.high_ff_range;
      panel.maxRange = ffconfig.max_ff_range;
      panel.chainButtonEnabled = ffconfig.chain_button_enabled;
      panel.chainLinkType = ffconfig.chain_link_type;
      panel.chainTabType = ffconfig.chain_tab_type;
      panel.chainFFTarget = ffconfig.chain_ff_target;
      panel.chainMinLevel = ffconfig.chain_min_level;
      panel.chainMaxLevel = ffconfig.chain_max_level;
      panel.chainInactive = ffconfig.chain_inactive;
      panel.chainMinFF = ffconfig.chain_min_ff;
      panel.chainMaxFF = ffconfig.chain_max_ff;
      panel.chainFactionless = ffconfig.chain_factionless;
      panel.ffHistoryEnabled = ffconfig.ff_history_enabled;
      panel.factionsColDisplay = ffconfig.factions_col_display;
      panel.warColDisplay = ffconfig.war_col_display;
      panel.miniProfileDisplay = ffconfig.mini_profile_display;
      panel.debugLogs = ffconfig.debug_logs;
      panel.analyticsEnabled = ffconfig.analytics_enabled;
      panel.networkInterceptionEnabled = ffconfig.network_interception_enabled;
      panel.gaugeMarkerType = ffconfig.gauge_marker_type;
      panel.gaugeMarkerScale = ffconfig.gauge_marker_scale;
      panel.gaugeMarkerBorderWidth = ffconfig.gauge_marker_border_width;
      panel.gaugeMarkerJustify = ffconfig.gauge_marker_justify;
      document.body.style.setProperty(
        "--ffscouter-marker-scale",
        `${ffconfig.gauge_marker_scale / 100}`,
      );
      panel.colorScheme = ffconfig.color_scheme;
      panel.warQuickAttackAction = ffconfig.war_quick_attack_action;
      panel.statusAttackLinksEnabled = ffconfig.status_attack_links_enabled;
      panel.debugDisablePdaHttp = ffconfig.debug_disable_pda_http;
      panel.debugForceReactFallback = ffconfig.debug_force_react_fallback;
      panel.settingsPanelOwnProfileOnly =
        ffconfig.settings_panel_own_profile_only;
      panel.factionFilterEnabled = ffconfig.faction_filter_enabled;
      panel.warFilterEnabled = ffconfig.war_filter_enabled;
      panel.statDistributionBadgeEnabled =
        ffconfig.stat_distribution_badge_enabled;
      panel.bountyBoardEnabled = ffconfig.bounty_board_enabled;
      panel.bountyAttackAction = ffconfig.bounty_attack_action;
      panel.odInsuranceEnabled = ffconfig.od_insurance_enabled;

      toast("Settings reset to defaults!");
    });

    // Listen for the custom clear cache event
    panel.addEventListener("ff-clear-cache", async () => {
      try {
        ffscouter.clear_cache();
        clear_v2_data();
        toast("FFScouter cache cleared successfully!");
      } catch (err) {
        logger.error("Failed to delete IndexedDB cache", err);
        toast("Failed to clear cache database", TOAST_LEVEL.ERROR);
      }
    });

    // Listen for the custom save key event (autosave)
    panel.addEventListener("ff-save-key", async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      ffconfig.key = detail.apiKey;
      panel.apiKey = detail.apiKey;
      panel.isPremium = await check_key_status.is_premium(true);
      panel.isKeyRegistered = await check_key_status.is_registered(false);

      toast("API key saved successfully!");
      window.dispatchEvent(new CustomEvent("ff-config-updated"));
    });

    panel.addEventListener("ff-verify", async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail.apiKey) {
        toast("Please enter an API key.", TOAST_LEVEL.ERROR);
        return;
      }
      panel.isPremium = null;
      panel.isKeyRegistered = null;
      let result: FFApiCheckResponse | null;
      try {
        result = await check_key(detail.apiKey);
      } catch (err) {
        panel.isPremium = null;
        panel.isKeyRegistered = null;
        toast(`${err}`, TOAST_LEVEL.ERROR);
        return;
      }
      if (result == null || result.blank) {
        panel.isPremium = null;
        panel.isKeyRegistered = null;
        toast(
          "Problem querying ffscouter.com API. Please wait a few seconds and try again.",
          TOAST_LEVEL.WARNING,
        );
        return;
      }

      let message = `FFScouter not configured. API key (${result.result.key}) not registered.`;
      let level = TOAST_LEVEL.ERROR;
      if (result.result.is_registered) {
        message = `FFScouter successfully configured. API key (${result.result.key}) was registered on ${format_timestamp(result.result.registered_at)} and last used ${format_timestamp(result.result.last_used)}.`;
        level = TOAST_LEVEL.INFO;

        ffconfig.key = detail.apiKey;
        panel.apiKey = detail.apiKey;
        panel.isPremium = result.result.is_premium;
        panel.isKeyRegistered = true;
        check_key_status.clear();
      } else {
        panel.isPremium = false;
        panel.isKeyRegistered = false;
      }
      toast(message, level);
    });

    // Wait for profile wrapper to be available
    const profileWrapper = await wait_for_element(".profile-wrapper", 15_000);
    if (!profileWrapper) {
      logger.error("Could not find profile wrapper for settings panel");
      return;
    }

    profileWrapper.parentNode?.insertBefore(panel, profileWrapper.nextSibling);

    // Deep-link support: other pages can link to `#ff-scouter-api-key` to
    // expand the accordion onto the API Key field. The native browser
    // behavior for fragment-targets inside a closed <details> can't fire
    // here, since this element doesn't exist in the DOM until React commits,
    // well after the browser already processed the URL fragment at
    // navigation time. See ADR 0012 for why this is driven explicitly (and
    // without scrolling) instead.
    if (window.location.hash === "#ff-scouter-api-key") {
      await panel.updateComplete;
      const details = panel.querySelector("details");
      if (details instanceof HTMLDetailsElement) {
        details.open = true;
      }
    }

    // Check key status in the background so it never blocks panel injection.
    // is_registered reads the same cached check-key response is_premium just
    // populated, so this is one API call, not two.
    void check_key_status.is_premium(true).then(async (result) => {
      panel.isPremium = result;
      panel.isKeyRegistered = await check_key_status.is_registered(false);
    });
  },

  httpIntercept: {
    before(_url, _init) {
      // something
      return undefined;
    },

    after(_bodyText, _response, _ctx) {
      // even more things
      return undefined;
    },
  },
} satisfies Feature;
