import {
  extract_bs_estimate_human,
  extract_ff,
  extract_source,
} from "./estimate";
import { ffconfig, GaugeMarkerJustify, GaugeMarkerType } from "./ffconfig";
import { ffscouter } from "./ffscouter";
import logger from "./logger";
import {
  FF_ARROW_PATH_D,
  FF_ARROW_VIEWBOX,
  ff_to_percent,
  get_contrast_color,
  get_ff_arrow_colour,
  get_source_marker,
  PREMIUM_ICON_COLOR,
  PREMIUM_ICON_PATH_D,
  SOURCE_MARKER_VIEWBOX,
  type SourceMarker,
  SPY_ICON_COLOR,
  SPY_ICON_HANDLE,
  SPY_ICON_LENS,
  STAT_ICON_GEOMETRY,
  STAT_ICON_LABELS,
  type StatKey,
} from "./strings";
import type { FFDataComplete, PlayerId } from "./types";

const log = logger.child("dom");

const ID_PARAMS = ["XID", "user2ID"];

const XID_TARGET_REGEX = /.*XID=(?<target_id>\d+)/;
const USER_ID_TARGET_REGEX = /.*userId=(?<target_id>\d+)/;
const ACTIVITY_STATUS_REGEX = / is (online|offline|idle)$/i;
const RFC_TOKEN_REGEX = /(?:^|;\s*)rfc_v=([^;]*)/;

// Which shape of host element a Gauge Marker is being attached to — see
// [[Gauge Attach Mode]] in CONTEXT.md / ADR 0006. Governs vertical
// positioning only; the horizontal gauge-track math is shared by both.
export enum GaugeAttachMode {
  HONOR_BAR = "honor-bar",
  FALLBACK = "fallback",
}

export function extract_id_from_url(url: string): PlayerId | null {
  // Text that is not an absolute URL, such as a relative href, names no
  // player. new URL throws on it.
  let search: URLSearchParams;
  try {
    search = new URL(url).searchParams;
  } catch {
    return null;
  }

  for (const param of ID_PARAMS) {
    const v = search.get(param);
    if (!v) continue;
    // A value names a player only when it parses to a positive safe
    // integer. Otherwise try the next parameter. parseInt still reads a
    // prefix, so "12abc" gives 12.
    const id = Number.parseInt(v, 10);
    if (Number.isSafeInteger(id) && id > 0) {
      return id;
    }
  }

  return null;
}

type TornPageParams = {
  sid?: string;
  step?: string;
  page?: string;
};

export function torn_page(
  page: string,
  params: TornPageParams = {},
  match_hash: string[] = [],
) {
  const url_match = window.location.href.startsWith(
    `https://www.torn.com/${page}.php`,
  );
  if (!url_match) {
    return false;
  }

  const search = new URLSearchParams(window.location.search);
  let sid_match = true;
  let step_match = true;
  let page_match = true;
  if (params.sid) {
    const page_sid = search.get("sid");
    sid_match = page_sid !== null && params.sid === page_sid;
  }
  if (params.step) {
    const page_step = search.get("step");
    step_match = page_step !== null && params.step === page_step;
  }
  if (params.page) {
    const page_page = search.get("page");
    page_match = page_page !== null && params.page === page_page;
  }

  if (!sid_match || !step_match || !page_match) {
    return false;
  }

  let hash_match = false;
  if (match_hash.length === 0) {
    hash_match = true;
  } else {
    const hash = window.location.hash;
    for (const h of match_hash) {
      if (h.endsWith("*")) {
        const stripped = h.slice(0, -1);
        if (hash.startsWith(stripped)) {
          hash_match = true;
          break;
        }
      }
      if (hash === h) {
        hash_match = true;
        break;
      }
    }
  }

  return sid_match && step_match && page_match && hash_match;
}

function make_arrow(d: FFDataComplete): SVGElement {
  const fill = get_ff_arrow_colour(d);
  const div = document.createElement("div");
  div.innerHTML = `<svg version="1.2" id="Layer_1" x="0px" y="0px" width="20" height="13" viewBox="${FF_ARROW_VIEWBOX}" xml:space="preserve" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg">
	<path fill-rule="evenodd" fill="${fill}" stroke="#000000" d="${FF_ARROW_PATH_D}" id="path1" style="display:inline;stroke-width:${ffconfig.gauge_marker_border_width};"/>
</svg>`;

  if (!div.firstChild || !(div.firstChild instanceof SVGElement)) {
    throw new Error(
      "Wasn't able to extract just created SVG out of div element",
    );
  }
  const svg = div.firstChild;
  svg.classList.add("ffscouter-arrow");
  return svg;
}

// Builds the outline+solid-fill SVG icon for a SourceMarker (see get_source_marker
// in strings.ts), for use by raw-DOM consumers (this module's Gauge Marker, and
// Mini Profile). Exported so both share one implementation rather than each
// hand-building the same SVG markup; React consumers (Info Line, Settings Panel
// preview) build their own JSX from the same shared geometry constants via
// SourceMarkerIcon (src/ui/source-marker-icon.tsx), since a raw SVGElement can't
// be dropped into JSX directly.
export function make_source_marker_svg(
  marker: SourceMarker,
  className: string,
): SVGElement {
  const div = document.createElement("div");
  const inner =
    marker.icon === "spy"
      ? `<circle cx="${SPY_ICON_LENS.cx}" cy="${SPY_ICON_LENS.cy}" r="${SPY_ICON_LENS.r}" fill="${SPY_ICON_COLOR}" stroke="#000000" stroke-width="1.5" />
         <line x1="${SPY_ICON_HANDLE.x1}" y1="${SPY_ICON_HANDLE.y1}" x2="${SPY_ICON_HANDLE.x2}" y2="${SPY_ICON_HANDLE.y2}" stroke="#000000" stroke-width="2.5" stroke-linecap="round" />`
      : `<path d="${PREMIUM_ICON_PATH_D}" fill="${PREMIUM_ICON_COLOR}" stroke="#000000" stroke-width="1.2" stroke-linejoin="round" />`;

  div.innerHTML = `<svg class="${className}" viewBox="${SOURCE_MARKER_VIEWBOX}" role="img" aria-label="${marker.label}">
    <title>${marker.label}</title>
    ${inner}
  </svg>`;

  if (!div.firstChild || !(div.firstChild instanceof SVGElement)) {
    throw new Error(
      "Wasn't able to extract source marker SVG out of div element",
    );
  }
  return div.firstChild;
}

// Floats over the marker's top-right corner to show which EstimateSource the
// estimate came from — null (no badge) for the ordinary "bss" source.
function make_source_marker_badge(d: FFDataComplete): SVGElement | null {
  const marker = get_source_marker(extract_source(d));
  if (!marker) {
    return null;
  }

  return make_source_marker_svg(marker, "ffscouter-source-marker");
}

// Builds one Stat Distribution Badge icon (see get_stat_distribution_badges in
// strings.ts), sliced from Torn's own gym stat icon sheet. Raw-DOM only, for
// column-population.ts's non-React faction/war cell construction — unlike
// Source Marker, there's no JSX consumer for this badge, so it doesn't need a
// second renderer built off the same STAT_ICON_GEOMETRY constants.
export function make_stat_icon_svg(
  stat: StatKey,
  fill: string,
  className: string,
): SVGElement {
  const geo = STAT_ICON_GEOMETRY[stat];
  const label = STAT_ICON_LABELS[stat];
  const div = document.createElement("div");
  div.innerHTML = `<svg class="${className}" viewBox="${geo.viewBox}" role="img" aria-label="${label}">
    <title>${label}</title>
    <g transform="${geo.transform}"><path d="${geo.d}" fill="${fill}" /></g>
  </svg>`;

  if (!div.firstChild || !(div.firstChild instanceof SVGElement)) {
    throw new Error("Wasn't able to extract stat icon SVG out of div element");
  }
  return div.firstChild;
}

// A bubble's rendered width is a pure function of its text plus the two
// Settings values that feed its box model (scale, border width) — see
// .ffscouter-bubble in styles.css: min-width/padding/font-size are all `em`,
// i.e. relative to font-size, which itself scales with
// --ffscouter-marker-scale. Neither Settings value can change mid-page (both
// require a refresh to take effect — see the note in add_ff_arrow below), so
// the same text always measures to the same width for the lifetime of a
// page. Measuring via a <canvas> 2D context's measureText rather than
// inserting a real DOM element and reading offsetWidth means this never
// touches document layout at all — no forced reflow, however many times or
// however many distinct values get measured — so unlike the offsetWidth
// approach this doesn't need batching to avoid layout thrashing, and the
// in-memory cache below only exists to skip re-running the trig, not to
// avoid an expensive DOM read.
const BUBBLE_FONT_SIZE_PX = 8.5; // matches --ffscouter-bubble-font-size's 8.5px base
const BUBBLE_MIN_WIDTH_EM = 2.5882; // matches .ffscouter-bubble min-width
const BUBBLE_PADDING_EM = 0.4706; // matches .ffscouter-bubble padding, each side
const BUBBLE_FONT_FAMILY = "Geneva, Arial, sans-serif"; // matches .ffscouter-bubble font-family
// Small fixed buffer covering the (typically sub-pixel) difference between
// canvas text shaping and the real layout engine's — cheap insurance for a
// feature whose explicit goal is "never overflow," not "pixel-perfect."
const BUBBLE_WIDTH_SAFETY_PX = 1;

let measure_canvas_ctx: CanvasRenderingContext2D | null | undefined;

function get_measure_canvas_ctx(): CanvasRenderingContext2D | null {
  if (measure_canvas_ctx === undefined) {
    measure_canvas_ctx = document.createElement("canvas").getContext("2d");
  }
  return measure_canvas_ctx;
}

const bubble_width_cache = new Map<string, number>();

function measure_bubble_width(text: string): number {
  const scale = ffconfig.gauge_marker_scale / 100;
  const border_width = ffconfig.gauge_marker_border_width * scale;
  const cache_key = `${text}|${scale}|${border_width}`;

  const cached = bubble_width_cache.get(cache_key);
  if (cached !== undefined) {
    return cached;
  }

  const font_size = BUBBLE_FONT_SIZE_PX * scale;
  const ctx = get_measure_canvas_ctx();
  let text_width = 0;
  if (ctx) {
    ctx.font = `bold ${font_size}px ${BUBBLE_FONT_FAMILY}`;
    text_width = ctx.measureText(text).width;
  }

  const padding = BUBBLE_PADDING_EM * font_size;
  const min_width = BUBBLE_MIN_WIDTH_EM * font_size;
  const width =
    Math.max(min_width, text_width + padding * 2) +
    border_width * 2 +
    BUBBLE_WIDTH_SAFETY_PX;

  bubble_width_cache.set(cache_key, width);
  return width;
}

// Arrows are always exactly --ffscouter-arrow-width (already the CSS
// fallback used when no --ffscouter-marker-actual-width is set), so only
// bubbles need measuring at all.
function measure_marker_width(marker: HTMLElement): number | null {
  const bubble = marker.querySelector<HTMLElement>(".ffscouter-bubble");
  if (!bubble) {
    return null;
  }

  return measure_bubble_width(bubble.textContent ?? "");
}

function make_marker(d: FFDataComplete): HTMLElement {
  const markerType = ffconfig.gauge_marker_type;

  let shape: HTMLElement | SVGElement;
  if (
    markerType === GaugeMarkerType.BUBBLE_FF ||
    markerType === GaugeMarkerType.BUBBLE_ESTIMATE
  ) {
    const fill = get_ff_arrow_colour(d);
    const contrastColor = get_contrast_color(fill);
    const bubble = document.createElement("div");
    bubble.classList.add("ffscouter-bubble");
    bubble.style.backgroundColor = fill;
    bubble.style.color = contrastColor;
    bubble.style.borderWidth = `${
      ffconfig.gauge_marker_border_width * (ffconfig.gauge_marker_scale / 100)
    }px`;

    if (markerType === GaugeMarkerType.BUBBLE_FF) {
      bubble.textContent = extract_ff(d).toFixed(2);
    } else {
      bubble.textContent = extract_bs_estimate_human(d) || "N/A";
    }

    shape = bubble;
  } else {
    shape = make_arrow(d);
  }

  // Wraps the arrow/bubble so the source-marker badge below can anchor to
  // "this marker's own corner" via a shared containing block, regardless of
  // whether the shape is the fixed-width arrow or the variable-width bubble.
  const wrapper = document.createElement("div");
  wrapper.classList.add("ffscouter-marker-wrapper");
  wrapper.appendChild(shape);

  const badge = make_source_marker_badge(d);
  if (badge) {
    wrapper.appendChild(badge);
  }

  return wrapper;
}

export function add_ff_arrow(
  element: HTMLElement,
  featureName: string,
  attachMode: GaugeAttachMode,
) {
  const player_id = get_player_id_in_element(element);
  if (!player_id) {
    return;
  }

  if (
    element.querySelector(".ffscouter-gauge") ||
    element.classList.contains("ffscouter-gauge")
  ) {
    void ffscouter.add_analytics_entry(featureName, player_id, "ignored");
    return;
  }

  ffscouter
    .get(player_id)
    .then((d) => {
      if (d.no_data) {
        return;
      }

      if (
        element.querySelector(".ffscouter-gauge") ||
        element.classList.contains("ffscouter-gauge")
      ) {
        void ffscouter.add_analytics_entry(featureName, player_id, "ignored");
        return;
      }

      // Bubble Position (gauge_marker_justify) only applies to the bubble
      // marker styles — it overrides the same --band-percent/band-side pair
      // ff_to_percent normally drives, forcing the marker to the edge-clamped
      // position a gauge-plotted marker would reach at FF=0%/100%, so the
      // existing anchor/clamp/badge-margin CSS is reused unchanged. See
      // [[Bubble Position]] in CONTEXT.md.
      const isBubbleMarker =
        ffconfig.gauge_marker_type === GaugeMarkerType.BUBBLE_FF ||
        ffconfig.gauge_marker_type === GaugeMarkerType.BUBBLE_ESTIMATE;
      let percent = ff_to_percent(d);
      if (isBubbleMarker) {
        if (ffconfig.gauge_marker_justify === GaugeMarkerJustify.LEFT) {
          percent = 0;
        } else if (ffconfig.gauge_marker_justify === GaugeMarkerJustify.RIGHT) {
          percent = 100;
        }
      }
      element.classList.add("ffscouter-gauge");
      element.style.setProperty("--band-percent", `${percent}`);
      element.setAttribute("data-ffscouter-attach-mode", attachMode);
      element.setAttribute(
        "data-ffscouter-band-side",
        percent > 50 ? "right" : "left",
      );
      document.body.style.setProperty(
        "--ffscouter-marker-scale",
        `${ffconfig.gauge_marker_scale / 100}`,
      );

      const existing = element.querySelector(".ffscouter-marker-wrapper");
      if (existing) {
        existing.remove();
      }

      const marker = element.appendChild(make_marker(d));
      // The horizontal clamp formulas (styles.css) need the marker's real
      // rendered width, not the nominal --ffscouter-arrow-width: a bubble is
      // wider than the arrow and its width varies with content length (e.g.
      // "957m" vs "29.5b"), so a fixed nominal width under-reserves the edge
      // and the bubble overflows past whichever side it's closest to. Arrows
      // skip this entirely (measure_marker_width returns null) since their
      // width is always exactly --ffscouter-arrow-width, which is already
      // the CSS fallback below. measure_marker_width computes the bubble
      // case via canvas text metrics rather than reading this element back
      // out of the DOM, so this never forces a layout — a later live Marker
      // Scale change (Settings save) won't retroactively resize markers
      // already on the page, same as before, but now because
      // measure_bubble_width's cache key includes scale rather than because
      // remeasuring would be expensive.
      const width = measure_marker_width(marker);
      if (width !== null) {
        element.style.setProperty(
          "--ffscouter-marker-actual-width",
          `${width}px`,
        );
      }
      void ffscouter.add_analytics_entry(featureName, player_id, "applied");
    })
    .catch((err: unknown) => {
      log.error(err);
    });
}

function has_href(el: Element | null): el is HTMLAnchorElement {
  return el instanceof HTMLAnchorElement;
}

type TargetIdMatch =
  | {
      target_id?: string;
    }
  | undefined;

function extract_target_id(href: string, r: RegExp) {
  const match = href.match(r);
  const groups = match?.groups as TargetIdMatch;
  if (groups?.target_id) {
    return Number.parseInt(groups.target_id, 10);
  }

  return null;
}

export function get_player_id_in_element(element: Element): PlayerId | null {
  const parent = element.parentElement;

  if (has_href(parent)) {
    const xid = extract_target_id(parent.href, XID_TARGET_REGEX);
    if (xid) {
      return xid;
    }
  }

  const anchors = element.getElementsByTagName("a");

  for (const anchor of anchors) {
    const xid = extract_target_id(anchor.href, XID_TARGET_REGEX);
    if (xid) {
      return xid;
    }
    const userid = extract_target_id(anchor.href, USER_ID_TARGET_REGEX);
    if (userid) {
      return userid;
    }
  }

  if (has_href(element)) {
    const xid = extract_target_id(element.href, XID_TARGET_REGEX);
    if (xid) {
      return xid;
    }
    const userid = extract_target_id(element.href, USER_ID_TARGET_REGEX);
    if (userid) {
      return userid;
    }
  }

  // This might be too risky
  const parent_anchor = element.closest("a");

  if (parent_anchor) {
    const xid = extract_target_id(parent_anchor.href, XID_TARGET_REGEX);
    if (xid) {
      return xid;
    }
    const userid = extract_target_id(parent_anchor.href, USER_ID_TARGET_REGEX);
    if (userid) {
      return userid;
    }
  }

  return null;
}

const seenUnknownActivityLabels = new Set<string>();

// Torn's faction/war member rows expose online/idle/offline state via an
// aria-label ("{name} is online/offline/idle") on a userStatusWrap___* div,
// not via an <img alt> as in pre-2026-06 markup. `.icons` is no longer a safe
// scoping selector for this lookup: it's reused for unrelated row sections
// (e.g. the achievement-icon tray on the regular faction member list), so
// scope directly on the userStatusWrap class instead.
export function get_activity_status(
  row: Element,
): "online" | "idle" | "offline" | "unknown" {
  const wrap = row.querySelector('[class*="userStatusWrap"]');
  const label = wrap?.getAttribute("aria-label") || "";
  const match = label.match(ACTIVITY_STATUS_REGEX);
  const status = match?.[1];

  if (!status) {
    if (!seenUnknownActivityLabels.has(label)) {
      seenUnknownActivityLabels.add(label);
      log.warn(`Unrecognized activity aria-label: "${label}"`);
    }
    return "unknown";
  }

  return status.toLowerCase() as "online" | "idle" | "offline";
}

export function apply_ff_gauge_selector(
  node_list: NodeListOf<HTMLElement>,
  featureName: string,
  attachMode: GaugeAttachMode,
): void {
  for (const node of node_list) {
    add_ff_arrow(node, featureName, attachMode);
  }
}

export function apply_ff_gauge(
  element: Element,
  featureName: string,
  attachMode: GaugeAttachMode,
): void {
  if (!(element instanceof HTMLElement)) {
    return;
  }
  add_ff_arrow(element, featureName, attachMode);
}

/**
 * Waits for an element matching the querySelector to appear in the DOM
 * @param querySelector CSS selector to find the element
 * @param timeout Optional timeout in milliseconds
 * @param options.signal Aborting it stops waiting and resolves null
 * @returns Promise resolving to the found element or null if timeout reached
 */
export async function wait_for_element<T extends Element>(
  querySelector: string,
  timeout: number,
  root?: Node,
  options: { signal?: AbortSignal } = {},
): Promise<T | null> {
  const existingElement = document.querySelector<T>(querySelector);
  if (existingElement) return existingElement;
  const { signal } = options;
  if (signal?.aborted) return null;

  return new Promise<T | null>((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const observer = new MutationObserver(() => {
      const element = document.querySelector<T>(querySelector);
      if (element) {
        cleanup();
        resolve(element);
      }
    });

    const target_root = root ?? document.body;
    observer.observe(target_root, {
      childList: true,
      subtree: true,
    });

    if (timeout) {
      timer = setTimeout(() => {
        cleanup();
        resolve(null);
      }, timeout);
    }

    // Aborting stops the observer and resolves null, so a caller that no
    // longer wants the element doesn't leave a subtree observer running.
    const onAbort = () => {
      cleanup();
      resolve(null);
    };
    signal?.addEventListener("abort", onAbort);

    function cleanup() {
      observer.disconnect();
      if (timer) clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  });
}

export async function wait_for_body(timeout: number): Promise<boolean> {
  const body = await wait_for_element(
    "body",
    timeout,
    document.documentElement,
  );
  return body !== null;
}

const CREATE_ELEMENT_RETRY_DELAYS_MS = [0, 50, 150];

// Per the HTML spec, if a custom element's constructor throws, `create an
// element` (used by document.createElement) reports the exception to the
// console and substitutes a generic fallback element instead of rethrowing —
// so a try/catch around createElement never sees anything to catch. Some
// browser extensions interfere with custom element upgrade in a way that
// makes the very first construction attempt fail this way (observed with
// Adblocker Ultimate breaking Lit's ReactiveElement constructor), so we have
// to check the *result* (is it actually an instance of our class?) rather
// than catching an exception, and retry if it isn't. Returns null if every
// attempt fails, so callers can degrade gracefully instead of leaving the
// page in a broken, half-initialized state.
export async function create_ff_element<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
): Promise<HTMLElementTagNameMap[K] | null> {
  const ctor = customElements.get(tagName);
  for (const delay of CREATE_ELEMENT_RETRY_DELAYS_MS) {
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    const element = document.createElement(tagName);
    if (!ctor || element instanceof ctor) {
      return element;
    }
    log.warn(`<${tagName}> construction produced a fallback element; retrying`);
  }
  log.error(
    `Failed to construct a working <${tagName}> after multiple attempts`,
  );
  return null;
}

export type HandlerFnOptions = {
  target?: HTMLElement;
  added?: HTMLElement;
  removed?: HTMLElement;
};

type NodeMatcherFn = (node: HTMLElement) => boolean;
type HandlerFn = (options: HandlerFnOptions) => void;
type MonitorElementsOptions = {
  target?: boolean;
  added?: boolean;
  removed?: boolean;
};

// Uses querySelector to
export class MonitorElements {
  private node_matcher;
  private handler;
  private root;
  private continuous;
  private options: MonitorElementsOptions = {
    target: false,
    added: false,
    removed: false,
  };

  private started: boolean = false;
  private observer: MutationObserver;

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    node_matcher: NodeMatcherFn,
    handler: HandlerFn,
    root: HTMLElement,
    continuous: boolean,
    options: MonitorElementsOptions,
    _timeout: number,
  ) {
    this.node_matcher = node_matcher;
    this.handler = handler;
    this.root = root;
    this.continuous = continuous;
    this.options = options;

    this.observer = new MutationObserver(async (mutations) => {
      for (const mutation of mutations) {
        if (
          this.options.target &&
          mutation.target instanceof HTMLElement &&
          this.node_matcher(mutation.target)
        ) {
          this.handler({ target: mutation.target });
        }
        if (this.options.added) {
          for (const node of mutation.addedNodes) {
            if (node instanceof HTMLElement && this.node_matcher(node)) {
              this.handler({ added: node });
            }
          }
        }
        if (this.options.removed) {
          for (const node of mutation.removedNodes) {
            if (node instanceof HTMLElement && this.node_matcher(node)) {
              this.handler({ removed: node });
            }
          }
        }
      }
    });
  }

  start = () => {
    if (this.started) {
      return;
    }
    let initial = false;
    for (const child of this.root.childNodes) {
      if (child instanceof HTMLElement && this.node_matcher(child)) {
        this.handler({ added: child });
        initial = true;
      }
    }
    if (!this.continuous && initial) {
      this.started = false;
      return;
    }

    this.observer.observe(this.root, { childList: true });

    this.timer = setInterval(() => {
      if (!this.root.isConnected) {
        this.cleanup();
      }
    }, 10_000);

    this.started = true;
  };

  cleanup = () => {
    this.observer.disconnect();
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.timer = null;
  };
}

/**
 * Gets the RFC verification token from cookies
 * This is used for CSRF protection in Torn API requests
 * @returns The RFC token value or empty string if not found
 */
export function getRFC(): string {
  try {
    const match = document.cookie.match(RFC_TOKEN_REGEX);
    return match?.[1] ? decodeURIComponent(match[1]) : "";
  } catch (e) {
    log.error("Error getting RFC token:", e);
    return "";
  }
}

/**
 * Parses URL hash into URLSearchParams
 * Handles various hash formats used in Torn's frontend
 * @param hash Optional hash string, defaults to current location.hash
 * @returns URLSearchParams object containing the parsed parameters
 */
export function getHashParameters(hash?: string): URLSearchParams {
  // Potentially "borrowed" from TornTools?
  // Really sorry if that's the case, it's been a long time since I made this :(
  let finalHash = hash || location.hash;

  if (finalHash.startsWith("#/")) {
    finalHash = finalHash.slice(2);
  } else if (finalHash.startsWith("#") || finalHash.startsWith("/")) {
    finalHash = finalHash.slice(1);
  }

  if (!finalHash.startsWith("!") && !finalHash.startsWith("?")) {
    finalHash = `?${finalHash}`;
  }

  return new URLSearchParams(finalHash);
}

/**
 * Waits for the page to become idle
 */
export function waitForDocumentReady(): Promise<void> {
  return new Promise((resolve) => {
    if (
      document.readyState === "complete" ||
      document.readyState === "interactive"
    ) {
      resolve();
    } else {
      document.addEventListener("DOMContentLoaded", () => resolve());
    }
  });
}

/**
 * Fetches the ID of the currently logged in user via the user burger dropdown
 * @returns The current user ID or null if not found or malformed
 */
export async function getLocalUserId(): Promise<string | null> {
  const name = await wait_for_element<HTMLAnchorElement>(
    ".settings-menu > .link > a:first-child",
    15_000,
  );

  if (!name?.href) {
    log.debug("Failed to find the XID element.");
    return null;
  }

  try {
    const params = new URL(name.href).searchParams;
    return params.get("XID");
  } catch {
    log.debug("User XID is malformed");
    return null;
  }
}
export function create_info_line() {
  const info_line = document.createElement("div");
  info_line.className = "ffscouter-info-line";
  info_line.style.display = "block";
  info_line.style.clear = "both";
  info_line.style.margin = "5px 0";

  return info_line;
}

// Torn's narrow layout: the 386px/320px Content Wrapper Width buckets (and
// Torn PDA). Only 784px is a real breakpoint; see CONTEXT.md. The check and
// the change listener share one media query, so they can't disagree at a
// fractional (zoomed) width; "not (min-width)" is exactly below 784px.
export const DESKTOP_LAYOUT_MIN_WIDTH = 784;
export const NARROW_LAYOUT_QUERY = `not all and (min-width: ${DESKTOP_LAYOUT_MIN_WIDTH}px)`;

export function is_narrow_layout(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia(NARROW_LAYOUT_QUERY).matches;
  }
  return window.innerWidth < DESKTOP_LAYOUT_MIN_WIDTH;
}

/**
 * Registers a callback for page navigation events (SPA hash/anchor changes and history pops).
 * Automatically delays callback execution using setTimeout to ensure window.location is fully updated.
 * Returns a cleanup function to remove all registered listeners.
 */
export function on_navigation(callback: () => void): () => void {
  // Modern Navigation API (Chromium)
  const nav = (window as any).navigation;
  if (nav) {
    nav.addEventListener("currententrychange", callback);
    return () => {
      nav.removeEventListener("currententrychange", callback);
    };
  }

  const delayedCallback = () => {
    setTimeout(callback, 0);
  };

  // Fallbacks for Firefox, Safari, and other environments
  window.addEventListener("popstate", delayedCallback);
  window.addEventListener("hashchange", delayedCallback);

  return () => {
    window.removeEventListener("popstate", delayedCallback);
    window.removeEventListener("hashchange", delayedCallback);
  };
}

/**
 * Generates the attack URL for a player
 * @param playerId The player ID
 * @returns The attack URL string
 */
export function get_attack_url(playerId: PlayerId | number | string): string {
  return `https://www.torn.com/page.php?sid=attack&user2ID=${playerId}`;
}

/**
 * Navigates to the attack page or opens it in a new tab/window
 * @param playerId The player ID
 * @param options Navigation options (e.g. override tab behavior)
 */
export function open_attack_link(
  playerId: PlayerId | number | string,
  options?: { openInNewTab?: boolean },
): void {
  const url = get_attack_url(playerId);
  const shouldOpenInNewTab =
    options?.openInNewTab !== undefined
      ? options.openInNewTab
      : ffconfig.war_quick_attack_action === "new_tab";

  if (shouldOpenInNewTab) {
    window.open(url, "_blank");
  } else {
    window.location.href = url;
  }
}

export interface SortIconClasses {
  sortIcon: string;
  desc: string;
  asc: string;
  activeIcon: string;
  tab: string;
}

// Hardcoded Torn CSS module class names per page — update if Torn changes their build hash.
// Two sets exist because Torn uses different CSS modules on different pages.
const SORT_ICON_CLASS_SETS: Record<string, Omit<SortIconClasses, "tab">> = {
  sortIcon___wbOOi: {
    sortIcon: "sortIcon___wbOOi",
    activeIcon: "activeIcon___wmLLe",
    desc: "desc___wkA0A",
    asc: "asc___y_atw",
  },
  sortIcon___LNQ9D: {
    sortIcon: "sortIcon___LNQ9D",
    activeIcon: "activeIcon___SwNJj",
    desc: "desc___ZvHWf",
    asc: "asc___YAXFZ",
  },
  sortIcon___pMyNX: {
    sortIcon: "sortIcon___pMyNX",
    activeIcon: "activeIcon___dw8TK",
    desc: "desc___TLpPc",
    asc: "asc___Q3bz5",
  },
};

export function detect_sort_icon_classes(
  root: HTMLElement,
): SortIconClasses | null {
  const existing = root.querySelector(
    "[class*='sortIcon___']:not(.ffscouter-sort-icon)",
  );
  if (!existing) return null;

  const sortIcon =
    Array.from(existing.classList).find((c) => c.startsWith("sortIcon___")) ??
    "";
  const classes = SORT_ICON_CLASS_SETS[sortIcon];
  if (!classes) return null;

  const tab =
    Array.from(existing.parentElement?.classList ?? []).find((c) =>
      c.startsWith("tab___"),
    ) ?? "";

  return { ...classes, tab };
}
