import {
  type FactionFilterBoxHandle,
  type FactionFilterSnapshot,
  FFFactionFilterBox,
  getFilterBoxHandle,
} from "@ui/faction-filter-box";
import { check_key_status } from "@utils/check_key";
import {
  apply_ff_gauge_selector,
  GaugeAttachMode,
  getLocalUserId,
  on_navigation,
  torn_page,
  wait_for_element,
} from "@utils/dom";
import { type FactionsColDisplay, ffconfig } from "@utils/ffconfig";
import logger from "@utils/logger";
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { type Feature, StartTime } from "../feature";
import { apply_ff_columns, poll_traveling_flights } from "./column-population";
import {
  apply_filters_and_sort,
  is_applying,
  update_header_sort_indicator,
} from "./filter-sort-engine";
import { watch_native_reorder } from "./native-reorder-watcher";

const log = logger.child("feature:faction");

const FEATURE_NAME = "faction";

// ============================================================================
// SHARED ELEMENT-LIFECYCLE HELPERS
// Generic "wait for a condition inside a root, then run setup" and "run cleanup
// once a previously-connected element leaves the DOM" helpers. Both the standard
// members/chain-attack flow (SECTION 3) and the Ranked War flow (SECTION 4)
// otherwise wire up the same MutationObserver + isConnected-poll boilerplate
// independently per list shape.
// ============================================================================
function cleanup_when_detached(el: HTMLElement, dispose: () => void) {
  const cleanupInterval = setInterval(() => {
    if (!el.isConnected) {
      clearInterval(cleanupInterval);
      dispose();
    }
  }, 10_000);
}

function run_when_ready(
  root: HTMLElement,
  isReady: () => boolean,
  onReady: () => void,
) {
  if (isReady()) {
    onReady();
    return;
  }

  const loadObserver = new MutationObserver((_mutations, obs) => {
    if (isReady()) {
      obs.disconnect();
      onReady();
    }
  });
  loadObserver.observe(root, { childList: true, subtree: true });
  cleanup_when_detached(root, () => loadObserver.disconnect());
}

// ============================================================================
// FILTER BOX MOUNTING HELPERS
// ============================================================================

// Re-exported so feature tests can import it from the feature module.
export { getFilterBoxHandle };

// Torn's faction/war tabs are hash-routed, so process_page() re-runs on every
// tab switch and mountFilterBox is called again against a brand-new
// membersList/factionWar element each time. Without tracking the previous
// root per mode and unmounting it here, window's resize/ff-config-updated
// listeners (faction-filter-box.tsx) keep the abandoned component instance
// alive indefinitely, pinning the entire previous list's DOM subtree via the
// onFilterChange closure captured below. See ADR 0010.
const filterBoxRoots = new Map<"faction" | "war", Root>();

function mountFilterBox(
  mode: "faction" | "war",
  onFilterChange: (snapshot: FactionFilterSnapshot) => void,
): HTMLElement {
  filterBoxRoots.get(mode)?.unmount();

  const container = document.createElement("div");
  // When the mode's Settings toggle is off, mount the box hidden instead of
  // skipping it: both FF/Est sort triggers (the box's Sort button and native
  // header clicks) need a live handle, and losing sort with the box was ruled
  // out. Filtering is neutralized via the filteringDisabled prop below.
  const filteringDisabled =
    mode === "war"
      ? !ffconfig.war_filter_enabled
      : !ffconfig.faction_filter_enabled;
  container.style.display = filteringDisabled ? "none" : "contents";
  container.setAttribute("data-ff-filter-box", "true");
  container.setAttribute("data-mode", mode);

  const ref: { current: FactionFilterBoxHandle | null } = { current: null };
  // Set true once the component's mount effect completes (after its initial
  // loadState dispatch). Until then, imperative calls are buffered so they
  // aren't clobbered by that initial dispatch — and reads return defaults.
  let ready = false;
  // Track hasLastActionData/hasUntilData locally so we can seed them before
  // React mounts.
  let hasLastActionDataProp = false;
  let hasUntilDataProp = false;
  // Operations invoked before the component is ready, replayed in order once
  // onReady fires. createRoot commits asynchronously, so feature code / tests
  // that call handle methods right after mounting would otherwise be lost.
  const pending: Array<(h: FactionFilterBoxHandle) => void> = [];

  const runOrBuffer = (fn: (h: FactionFilterBoxHandle) => void) => {
    if (ready && ref.current) {
      fn(ref.current);
    } else {
      pending.push(fn);
    }
  };

  const onReady = () => {
    ready = true;
    if (ref.current && pending.length > 0) {
      for (const fn of pending) fn(ref.current);
      pending.length = 0;
    }
  };

  // A stable handle proxy that delegates to the mounted instance (buffering
  // until it is ready). Feature code and tests access this via
  // getFilterBoxHandle(container).
  const handle: FactionFilterBoxHandle = {
    get ready() {
      return ready;
    },
    get sortBy() {
      return ready ? (ref.current?.sortBy ?? "none") : "none";
    },
    get activity() {
      return ready && ref.current
        ? ref.current.activity
        : { online: true, idle: true, offline: true };
    },
    get hasLastActionData() {
      return ready && ref.current
        ? ref.current.hasLastActionData
        : hasLastActionDataProp;
    },
    get hasUntilData() {
      return ready && ref.current ? ref.current.hasUntilData : hasUntilDataProp;
    },
    setSortBy: (val) => runOrBuffer((h) => h.setSortBy(val)),
    getFilterSnapshot: () =>
      ready && ref.current
        ? ref.current.getFilterSnapshot()
        : {
            sortBy: "none",
            filterEnabled: !filteringDisabled,
            activity: { online: true, idle: true, offline: true },
            status: {
              okay: true,
              traveling: true,
              hospital: true,
              jail: true,
              abroad: true,
              federal: true,
              fallen: true,
            },
            outSoon: false,
            levelMin: null,
            levelMax: null,
            ffMin: null,
            ffMax: null,
            statsMin: null,
            statsMax: null,
            lastActionMinSec: null,
            lastActionMaxSec: null,
          },
    setHasLastActionData: (val) => {
      hasLastActionDataProp = val;
      runOrBuffer((h) => h.setHasLastActionData(val));
    },
    setHasUntilData: (val) => {
      hasUntilDataProp = val;
      runOrBuffer((h) => h.setHasUntilData(val));
    },
    setFilterState: (patch) => runOrBuffer((h) => h.setFilterState(patch)),
    dispatchChange: () => runOrBuffer((h) => h.dispatchChange()),
  };

  (container as unknown as { __ffHandle: FactionFilterBoxHandle }).__ffHandle =
    handle;

  const root = createRoot(container);
  filterBoxRoots.set(mode, root);
  root.render(
    createElement(FFFactionFilterBox, {
      mode,
      onFilterChange,
      ref,
      initialHasLastActionData: hasLastActionDataProp,
      initialHasUntilData: hasUntilDataProp,
      filteringDisabled,
      onReady,
    }),
  );

  return container;
}

// Detects whether TWSE is present (see CONTEXT.md's "TWSE Presence Detection")
// by scanning for at least one row carrying data-twse-last-action-timestamp,
// and pushes the result onto the shared filter box as a property — mirroring
// how `mode` is set today. War mode shares one filter box across both
// .enemy-faction/.your-faction lists, so the scan covers the whole war box,
// not just the one list passed in. The Out Soon checkbox gets its own
// dedicated flag rather than reusing the last-action signal — each gate
// watches the data its feature actually consumes, so independently-toggled
// TWSE features can't strand a control (see CONTEXT.md's "TWSE Hospital
// Until Data").
function update_twse_presence_flags(list: HTMLElement) {
  const scope = list.closest(".faction-war") || list;
  const boxEl = (
    list.closest(".faction-war") || list.parentNode
  )?.querySelector("[data-ff-filter-box]");
  const handle = getFilterBoxHandle(boxEl);
  if (!handle) return;
  handle.setHasLastActionData(
    !!scope.querySelector("[data-twse-last-action-timestamp]"),
  );
  handle.setHasUntilData(
    !!scope.querySelector(".enemy[data-until], .your[data-until]"),
  );
}

// Watches a list for the status/activity attribute changes Torn's own JS makes
// in response to state-change events, debounces via rAF, and reapplies the
// current filter/sort state on top of Torn's reordering. Also watches for TWSE
// setting data-twse-last-action-timestamp or data-until on a row (TWSE runs
// as an independent script, so it may not have annotated rows yet by the time
// this watcher is set up) and re-runs update_twse_presence_flags on the same
// rAF pass — safe to combine with our own row-reordering since that only
// performs childList mutations (appendChild), never attribute changes, so it
// can't retrigger this attributes-only observer. The 30s flight-poll tick
// below is a fallback for the rarer case where TWSE adds an attribute via a
// brand new row element (a childList mutation this observer doesn't watch)
// rather than annotating an existing one. Torn moving rows (a childList
// mutation) is handled by the separate watch_native_reorder observer. Used by
// both the standard members flow (observeTarget is the .table-body, since
// standard lists have one) and the Ranked War flow (observeTarget is the list
// itself).
function setup_reapply_watcher(
  list: HTMLElement,
  observeTarget: Element,
  getColDisplay: () => FactionsColDisplay,
) {
  update_twse_presence_flags(list);

  let rafPending = false;
  const attributeObserver = new MutationObserver((mutations) => {
    if (is_applying(list)) return;

    let shouldReapply = false;
    for (const m of mutations) {
      if (m.type === "attributes") {
        if (
          m.attributeName === "aria-label" &&
          m.target instanceof HTMLElement &&
          m.target.closest('[class*="userStatusWrap"]')
        ) {
          shouldReapply = true;
          break;
        }
        if (
          m.attributeName === "class" &&
          m.target instanceof HTMLElement &&
          m.target.closest(".status")
        ) {
          shouldReapply = true;
          break;
        }
        if (
          m.attributeName === "data-twse-last-action-timestamp" ||
          m.attributeName === "data-until"
        ) {
          shouldReapply = true;
          break;
        }
      }
    }

    if (shouldReapply && !rafPending) {
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        update_twse_presence_flags(list);
        const boxEl = (
          list.closest(".faction-war") || list.parentNode
        )?.querySelector("[data-ff-filter-box]");
        const handle = getFilterBoxHandle(boxEl);
        if (handle?.activity) {
          apply_filters_and_sort(list, {
            ...handle.getFilterSnapshot(),
            colDisplay: getColDisplay(),
          });
        }
      });
    }
  });

  attributeObserver.observe(observeTarget, {
    attributes: true,
    attributeFilter: [
      "class",
      "aria-label",
      "data-twse-last-action-timestamp",
      "data-until",
    ],
    subtree: true,
  });

  const stopNativeReorderWatch = watch_native_reorder(list, () => {
    const handle = getFilterBoxHandle(
      (list.closest(".faction-war") || list.parentNode)?.querySelector(
        "[data-ff-filter-box]",
      ),
    );
    if (!handle?.ready) return null;
    return { ...handle.getFilterSnapshot(), colDisplay: getColDisplay() };
  });

  const flightInterval = setInterval(() => {
    void poll_traveling_flights(list).catch((err) => {
      log.error("Failed to poll traveling flights", err);
    });
    update_twse_presence_flags(list);
    // Out Soon membership changes purely by time passing (a hidden row's
    // timer crossing the threshold produces no DOM event we observe), so
    // while the box is checked this tick also re-applies filters/sort — at
    // most ~30s stale, immaterial at a 5-minute horizon. Unchecked, the
    // tick's behavior is unchanged.
    const handle = getFilterBoxHandle(
      (list.closest(".faction-war") || list.parentNode)?.querySelector(
        "[data-ff-filter-box]",
      ),
    );
    if (handle?.ready) {
      const snapshot = handle.getFilterSnapshot();
      if (snapshot.filterEnabled !== false && snapshot.outSoon) {
        apply_filters_and_sort(list, {
          ...snapshot,
          colDisplay: getColDisplay(),
        });
      }
    }
  }, 30000);

  cleanup_when_detached(list, () => {
    clearInterval(flightInterval);
    attributeObserver.disconnect();
    stopNativeReorderWatch();
  });
}

// ============================================================================
// SECTION 3: STANDARD MEMBERS & CHAIN ATTACK PAGES FLOW
// Setup, observation, and initialization functions for standard faction member list
// pages. Monitors additions and status updates to dynamically keep columns and filters updated.
// ============================================================================
function inject_filter_box(membersList: HTMLElement) {
  const parent = membersList.parentNode;
  if (!parent) return;

  if (parent.querySelector("[data-ff-filter-box]")) return;

  const container = mountFilterBox("faction", (snapshot) => {
    apply_filters_and_sort(membersList, {
      ...snapshot,
      colDisplay: ffconfig.factions_col_display,
    });
    update_header_sort_indicator(membersList, snapshot.sortBy);
  });
  parent.insertBefore(container, membersList);
}

export function initialize_features(membersList: HTMLElement) {
  // Guards against re-entry (e.g. repeated SPA navigation events re-finding an
  // already-initialized list), which would otherwise race inject_filter_box's
  // check-then-await-then-insert and inject a second filter box.
  if (membersList.hasAttribute("data-ffscouter-initialized")) return;
  membersList.setAttribute("data-ffscouter-initialized", "true");

  inject_filter_box(membersList);
  setup_header_click(membersList, ".table-header", "[role='button']");
  apply_ff_columns(membersList).catch((err: unknown) => {
    log.error(err);
  });

  const target = membersList.querySelector(".table-body") || membersList;
  setup_reapply_watcher(
    membersList,
    target,
    () => ffconfig.factions_col_display,
  );
}

function setup_faction_features(membersList: HTMLElement) {
  run_when_ready(
    membersList,
    () =>
      !!membersList.querySelector(".table-body")?.querySelector(".table-row"),
    () => initialize_features(membersList),
  );
}

// The roots that already have a load observer from monitor_member_list,
// and the war lists that already have a descriptions observer. Faction
// pages are hash-routed: process_page() re-runs on every navigation while
// these elements stay in the DOM, so without this each click would add one
// more observer to the same element (#137).
const watched_member_roots = new WeakSet<HTMLElement>();
const watched_war_lists = new WeakSet<Element>();

const monitor_member_list = (
  root: HTMLElement = document.body,
  _dynamic = false,
) => {
  const membersList = root.classList.contains("members-list")
    ? root
    : (root.querySelector(".members-list") as HTMLElement);

  if (membersList) {
    setup_faction_features(membersList);
  } else {
    // Check elements on page load dynamically
    apply_ff_members_list(root);

    if (watched_member_roots.has(root)) return;
    watched_member_roots.add(root);

    const loadObserver = new MutationObserver((mutations, obs) => {
      const foundList = root.classList.contains("members-list")
        ? root
        : (root.querySelector(".members-list") as HTMLElement);
      if (foundList) {
        obs.disconnect();
        watched_member_roots.delete(root);
        setup_faction_features(foundList);
      } else {
        let shouldUpdate = false;
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (
              node instanceof HTMLElement &&
              (node.querySelector(".honor-text-wrap") ||
                node.querySelector(".member"))
            ) {
              shouldUpdate = true;
              break;
            }
          }
          if (shouldUpdate) break;
        }
        if (shouldUpdate) {
          apply_ff_members_list(root);
        }
      }
    });

    loadObserver.observe(root, { childList: true, subtree: true });
    cleanup_when_detached(root, () => {
      loadObserver.disconnect();
      watched_member_roots.delete(root);
    });
  }
};

const apply_ff_members_list = (root: HTMLElement = document.body) => {
  const membersList = root.classList.contains("members-list")
    ? root
    : (root.querySelector(".members-list") as HTMLElement);

  if (membersList) {
    setup_faction_features(membersList);
    return;
  }
  apply_ff_gauge_selector(
    root.querySelectorAll(".honor-text-wrap"),
    FEATURE_NAME,
    GaugeAttachMode.HONOR_BAR,
  );
  apply_ff_gauge_selector(
    root.querySelectorAll(".member"),
    FEATURE_NAME,
    GaugeAttachMode.FALLBACK,
  );
  for (const l of root.querySelectorAll(".members-list, .chain-attacks-list")) {
    if (l instanceof HTMLElement) {
      apply_ff_members_list(l);
    }
  }
};

// ============================================================================
// SECTION 4: RANKED WAR PAGES FLOW (SIDE-BY-SIDE LISTS)
// Dynamic loader and event observers for side-by-side Ranked War faction tables.
// Sets up a single, borderless configuration panel and binds it to both tables, waiting
// for asynchronous rows (li.enemy, li.your) to load.
// ============================================================================
function setup_header_click(
  list: HTMLElement,
  headerAreaSelector: string,
  nativeTabSelector: string,
) {
  if (list.hasAttribute("data-ffscouter-header-click")) return;
  list.setAttribute("data-ffscouter-header-click", "true");

  list.addEventListener(
    "click",
    (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target.closest(headerAreaSelector)) return;

      const scope = list.closest(".faction-war") ?? list.parentElement;
      const handle = getFilterBoxHandle(
        scope?.querySelector("[data-ff-filter-box]"),
      );
      if (!handle) return;

      if (target.closest(".ffscouter-header")) {
        e.preventDefault();
        e.stopPropagation();
        const newSort = handle.sortBy === "ff-desc" ? "ff-asc" : "ff-desc";
        handle.setSortBy(newSort);
      } else if (
        target.closest(nativeTabSelector) &&
        handle.sortBy !== "none"
      ) {
        handle.setSortBy("none");
      }
    },
    { capture: true },
  );
}

export function setup_war_features(factionWar: HTMLElement) {
  run_when_ready(
    factionWar,
    () =>
      factionWar.querySelectorAll(".enemy-faction, .your-faction").length > 0,
    () =>
      initialize_war_features(
        factionWar,
        Array.from(
          factionWar.querySelectorAll(".enemy-faction, .your-faction"),
        ) as HTMLElement[],
      ),
  );
}

function initialize_war_features(
  factionWar: HTMLElement,
  lists: HTMLElement[],
) {
  // Guards against re-entry (e.g. the descriptions-mutation observer and the
  // existing_descriptions check in process_page both firing for one page load),
  // which would otherwise race the filter-box check-then-await-then-insert below.
  if (factionWar.hasAttribute("data-ffscouter-initialized")) return;
  factionWar.setAttribute("data-ffscouter-initialized", "true");

  // Inject single filter box at the top of the war box (factionWar)
  if (!factionWar.querySelector("[data-ff-filter-box][data-mode='war']")) {
    const container = mountFilterBox("war", (snapshot) => {
      const currentLists = Array.from(
        factionWar.querySelectorAll(".enemy-faction, .your-faction"),
      ) as HTMLElement[];
      const colDisplay = ffconfig.war_col_display;
      for (const list of currentLists) {
        apply_filters_and_sort(list, { ...snapshot, colDisplay });
        update_header_sort_indicator(list, snapshot.sortBy);
      }
    });
    factionWar.insertBefore(container, factionWar.firstChild);
  }

  for (const list of lists) {
    setup_war_list(list);
  }
}

function setup_war_list(list: HTMLElement) {
  run_when_ready(
    list,
    () => !!list.querySelector(".enemy, .your"),
    () => initialize_war_list(list),
  );
}

function initialize_war_list(list: HTMLElement) {
  setup_header_click(list, ".white-grad", "[class*='tab___']");
  apply_ff_columns(list).catch((err: unknown) => {
    log.error(err);
  });

  setup_reapply_watcher(list, list, () => ffconfig.war_col_display);
}

// ============================================================================
// SECTION 5: ENTRY POINTS & PAGE EVENT ROUTER
// The main page navigation observer, selector router, and extension hooks for Torn Factions step page loads.
// ============================================================================
const process_page = () => {
  wait_for_element(".members-list", 10_000)
    .then((node) => {
      if (node instanceof HTMLElement) {
        log.debug("Found members-list!");
        monitor_member_list(node);
      }
    })
    .catch((err: unknown) => {
      log.error(err);
    });

  wait_for_element(".chain-attacks-list", 10_000)
    .then((node) => {
      if (node instanceof HTMLElement) {
        log.debug("Found chain-attacks-list!");
        monitor_member_list(node, true);
      }
    })
    .catch((err: unknown) => {
      log.error(err);
    });

  // TODO: Support #faction-info and #faction-main swapping on personal faction page

  wait_for_element("#faction_war_list_id", 10_000)
    .then(async (node) => {
      if (!node) {
        return;
      }
      log.debug("Found faction_war_list_id");
      if (!watched_war_lists.has(node)) {
        watched_war_lists.add(node);
        watch_war_descriptions(node);
      }

      const existing_descriptions = node.querySelector(".descriptions");
      if (existing_descriptions) {
        const faction_war = await wait_for_element(
          " .faction-war",
          10_000,
          existing_descriptions,
        );
        if (faction_war instanceof HTMLElement) {
          setup_war_features(faction_war);
        }
      }
    })
    .catch((err: unknown) => {
      log.error(err);
    });
};

// Sets up war features each time Torn adds the war descriptions to the war
// list. process_page calls it once per war list element.
function watch_war_descriptions(node: Element) {
  const descriptions_observer = new MutationObserver(async (mutations) => {
    // MutationObserver callbacks aren't awaited by the browser, so a
    // rejection here would otherwise surface as an unhandled promise
    // rejection instead of being routed through our logger.
    try {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (
            node instanceof HTMLElement &&
            node.classList.contains("descriptions")
          ) {
            log.debug(
              "Observed mutation that included adding descriptions",
              node,
            );
            // Set up war features serially: keeps each mutation's wait
            // ordered and avoids spawning redundant waiters/setup work for
            // one mutation batch.
            // react-doctor-disable-next-line react-doctor/async-await-in-loop
            const faction_war = await wait_for_element(".faction-war", 10_000);
            if (faction_war instanceof HTMLElement) {
              setup_war_features(faction_war);
            }
          }
        }
      }
    } catch (err) {
      log.error(err);
    }
  });
  descriptions_observer.observe(node, { childList: true });
  log.debug(
    `Set up descriptions observer on <${node.tagName.toLowerCase()}> .${[...node.classList].join(".")}`,
  );
}

export function should_run_faction(): boolean {
  if (torn_page("factions", { step: "profile" })) {
    return true;
  }
  if (
    torn_page("factions", { step: "your" }) &&
    (window.location.hash === "" ||
      window.location.hash === "#" ||
      window.location.hash === "#/" ||
      window.location.hash.startsWith("#/war/") ||
      window.location.hash === "#/tab=info")
  ) {
    return true;
  }
  return false;
}

// ============================================================================
// SECTION 5b: MISSING/INVALID API KEY NOTICE
// A dismissible banner nudging users with no configured API key (or a
// present-but-known-invalid one) toward the Settings Panel on their profile
// page. Dismissal is tracked in module state rather than ffconfig: faction
// pages are hash-routed (process_page() re-runs per hash change without a
// full reload), so a plain in-memory flag survives switching tabs within the
// same faction view but naturally resets on the next real page load. See ADR
// 0012 for how the linked Settings Panel reveals the API Key field.
// ============================================================================
const API_KEY_NOTICE_ID = "ffscouter-api-key-notice";

let apiKeyNoticeDismissed = false;
// Serializes concurrent update_api_key_notice() calls (e.g. a hash change
// firing while the previous check is still awaiting check_key_status) so two
// in-flight calls can't both pass the "not already showing" check and insert
// duplicate banners.
let apiKeyNoticeQueue: Promise<void> = Promise.resolve();

function remove_api_key_notice() {
  document.getElementById(API_KEY_NOTICE_ID)?.remove();
}

function build_api_key_notice(message: string): HTMLElement {
  const banner = document.createElement("div");
  banner.id = API_KEY_NOTICE_ID;
  banner.style.cssText = [
    "background: var(--ffscouter-glow-color, #4caf50)",
    "color: #fff",
    "padding: 10px 16px",
    "font-size: 14px",
    "display: flex",
    "align-items: center",
    "justify-content: space-between",
    "gap: 12px",
    "z-index: 9999",
    "box-sizing: border-box",
    "width: 100%",
  ].join(";");

  const msg = document.createElement("span");
  const link = document.createElement("a");
  link.textContent = "FFScouter Settings";
  link.style.cssText =
    "color: #fff; font-weight: bold; text-decoration: underline;";
  // No href until getLocalUserId() resolves below: an <a> without href isn't
  // rendered as a link by default, so this reads as plain text in the
  // meantime rather than a dead/misleading link.
  msg.append(message, link, " on your profile page.");

  getLocalUserId()
    .then((id) => {
      if (id) {
        link.href = `https://www.torn.com/profiles.php?XID=${id}#ff-scouter-api-key`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
    })
    .catch((err: unknown) => {
      log.error(err);
    });

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Dismiss");
  closeBtn.style.cssText = [
    "background: none",
    "border: none",
    "color: #fff",
    "font-size: 20px",
    "font-weight: bold",
    "cursor: pointer",
    "padding: 0",
    "line-height: 1",
    "flex-shrink: 0",
  ].join(";");
  closeBtn.onclick = () => {
    apiKeyNoticeDismissed = true;
    banner.remove();
  };

  banner.appendChild(msg);
  banner.appendChild(closeBtn);
  return banner;
}

async function update_api_key_notice_impl() {
  if (!should_run_faction() || apiKeyNoticeDismissed) {
    remove_api_key_notice();
    return;
  }
  if (document.getElementById(API_KEY_NOTICE_ID)) {
    return;
  }

  let message: string;
  if (!ffconfig.key) {
    message =
      "FFScouter needs your API key to show Fair Fight data here. Enter it in ";
  } else {
    // Fails open on a null (unknown/error) result: a transient API hiccup
    // should never accuse the user of having a bad key.
    const registered = await check_key_status.is_registered();
    if (registered !== false) {
      return;
    }
    message = "Your FFScouter API key isn't registered. Check it in ";
  }

  // Re-check after the await above: navigation, dismissal, or another queued
  // call may have changed things while we were waiting on the key check.
  if (!should_run_faction() || apiKeyNoticeDismissed) {
    remove_api_key_notice();
    return;
  }
  if (document.getElementById(API_KEY_NOTICE_ID)) {
    return;
  }

  const wrapper = await wait_for_element(".content-wrapper", 10_000);
  if (!wrapper) {
    return;
  }

  if (!should_run_faction() || apiKeyNoticeDismissed) {
    remove_api_key_notice();
    return;
  }
  if (document.getElementById(API_KEY_NOTICE_ID)) {
    return;
  }

  wrapper.prepend(build_api_key_notice(message));
}

function update_api_key_notice() {
  apiKeyNoticeQueue = apiKeyNoticeQueue
    .then(update_api_key_notice_impl)
    .catch((err: unknown) => {
      log.error(err);
    });
}

export default {
  name: "Faction page FF display",
  description: "Shows FF arrows on both your faction and other faction pages.",
  executionTime: StartTime.DocumentBody,

  async shouldRun() {
    // Run on the faction pages
    return torn_page("factions");
  },

  async run() {
    on_navigation(() => {
      if (should_run_faction()) {
        process_page();
      }
      update_api_key_notice();
    });

    window.addEventListener("ff-config-updated", () => {
      if (should_run_faction()) {
        const lists = document.querySelectorAll(
          ".members-list, .chain-attacks-list, .enemy-faction, .your-faction",
        );
        for (const list of lists) {
          if (list instanceof HTMLElement) {
            apply_ff_columns(list).catch((err: unknown) => {
              log.error(err);
            });
          }
        }
      }
      update_api_key_notice();
    });

    if (should_run_faction()) {
      process_page();
    }
    update_api_key_notice();
  },
} satisfies Feature;
