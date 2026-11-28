// Pilot property tests for the floating placement geometry. Each test
// generates many random viewports, element sizes, anchors, and Keep-out Zones,
// and checks a rule that must hold for all of them.
import { fc, test } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
  type Align,
  type Anchor,
  type AnchoredLayout,
  align_for,
  anchored_layout,
  drop_anchor,
  EDGE_GAP,
  edge_style,
  MIN_ANCHORED_HEIGHT,
  resolve_box,
  type Side,
  type Size,
} from "./floating-drag";
import type { Rect } from "./keep-out-zones";

// ============================================================================
// Arbitraries
// ============================================================================
// Integers only: every real input is whole CSS pixels from
// getBoundingClientRect() or a saved anchor, and integer edges let the
// brute-force oracle try every top position.

const viewport_arb = fc.record({
  width: fc.integer({ min: 200, max: 2000 }),
  height: fc.integer({ min: 200, max: 1500 }),
});

// Heights up to 1600, so some elements are taller than the viewport.
const size_arb = fc.record({
  width: fc.integer({ min: 10, max: 300 }),
  height: fc.integer({ min: 10, max: 1600 }),
});

// Insets up to 2500, so some saved anchors are wider than the viewport.
const anchor_arb: fc.Arbitrary<Anchor> = fc.record({
  side: fc.constantFrom("left" as const, "right" as const),
  inset: fc.integer({ min: 0, max: 2500 }),
  top: fc.integer({ min: -200, max: 2000 }),
});

// A zone before it is clipped to a viewport. Most are full-width strips (the
// chat bar and the header). Some are narrower, like a feature's own zone.
const raw_zone_arb = fc.record({
  top: fc.integer({ min: 0, max: 1500 }),
  height: fc.integer({ min: 1, max: 600 }),
  span: fc.option(
    fc.record({
      left: fc.integer({ min: 0, max: 2000 }),
      width: fc.integer({ min: 1, max: 800 }),
    }),
    { freq: 3 },
  ),
});
type RawZone = typeof raw_zone_arb extends fc.Arbitrary<infer T> ? T : never;

const zones_arb = fc.array(raw_zone_arb, { maxLength: 4 });

// Clips raw zones to a viewport and drops any that end up empty.
function clip_zones(raw: RawZone[], viewport: Size): Rect[] {
  const zones: Rect[] = [];
  for (const z of raw) {
    const top = Math.min(z.top, viewport.height);
    const bottom = Math.min(z.top + z.height, viewport.height);
    const left = Math.min(z.span?.left ?? 0, viewport.width);
    const right = z.span
      ? Math.min(z.span.left + z.span.width, viewport.width)
      : viewport.width;
    if (top < bottom && left < right) zones.push({ left, top, right, bottom });
  }
  return zones;
}

// ============================================================================
// Helpers and the oracle
// ============================================================================

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

function fits(size: Size, viewport: Size): boolean {
  return size.width <= viewport.width && size.height <= viewport.height;
}

function inside(rect: Rect, viewport: Size): boolean {
  return (
    rect.left >= 0 &&
    rect.top >= 0 &&
    rect.right <= viewport.width &&
    rect.bottom <= viewport.height
  );
}

function clear_of(rect: Rect, zones: Rect[]): boolean {
  return zones.every((zone) => !overlaps(rect, zone));
}

// The box a saved anchor names, clamped into the viewport: what resolve_box
// starts from before it escapes the zones.
function clamped_box(anchor: Anchor, size: Size, viewport: Size): Rect {
  const raw_left =
    anchor.side === "left"
      ? anchor.inset
      : viewport.width - anchor.inset - size.width;
  const left = Math.max(0, Math.min(raw_left, viewport.width - size.width));
  const top = Math.max(0, Math.min(anchor.top, viewport.height - size.height));
  return { left, top, right: left + size.width, bottom: top + size.height };
}

// The slow oracle: every top position in the viewport, on the same side edge
// (same left), whose box stays `gap` pixels above and below every zone.
// Returns the one nearest to `rect`, or null when there is no free spot.
// With gap 0, a free spot is any top with no overlap.
function nearest_free(
  rect: Rect,
  viewport: Size,
  zones: Rect[],
  gap: number,
): Rect | null {
  const height = rect.bottom - rect.top;
  let best: Rect | null = null;
  for (let top = 0; top + height <= viewport.height; top++) {
    const moved = { ...rect, top, bottom: top + height };
    const padded = { ...moved, top: top - gap, bottom: top + height + gap };
    if (!clear_of(padded, zones)) continue;
    if (!best || Math.abs(top - rect.top) < Math.abs(best.top - rect.top)) {
      best = moved;
    }
  }
  return best;
}

// The free space around a box that is clear of the zones, in its column: the
// gap from the zone or screen edge above it, and to the one below it.
function space_around(box: Rect, viewport: Size, zones: Rect[]) {
  const column = zones.filter(
    (zone) => zone.left < box.right && box.left < zone.right,
  );
  const above = column
    .filter((zone) => zone.bottom <= box.top)
    .map((zone) => zone.bottom);
  const below = column
    .filter((zone) => zone.top >= box.bottom)
    .map((zone) => zone.top);
  return {
    gap_above: box.top - Math.max(0, ...above),
    gap_below: Math.min(viewport.height, ...below) - box.bottom,
    zone_above: above.length > 0,
    zone_below: below.length > 0,
  };
}

// The zone escape inputs: a box, its zones, and where resolve_box starts from
// and ends up. Mapped, so a counterexample prints the derived values too.
function escape_case_of(
  anchor: Anchor,
  size: Size,
  viewport: Size,
  raw: RawZone[],
) {
  const zones = clip_zones(raw, viewport);
  return {
    size,
    viewport,
    zones,
    start: clamped_box(anchor, size, viewport),
    box: resolve_box(anchor, size, viewport, zones),
  };
}

// The shrunk counterexamples of #61, from a deep run. Pinned through
// `examples`, so every run tries them first: at the default 25 runs, random
// inputs alone almost never reach them.
const CORNER = { side: "left" as const, inset: 0, top: 0 };
const SMALL = { width: 10, height: 10 };
const SCREEN = { width: 200, height: 200 };
// Free tops 183 to 190 fit the element but not the 8px gap.
const THIN_STRIP_AT_EDGE = escape_case_of(CORNER, SMALL, SCREEN, [
  { top: 0, height: 183, span: null },
]);
// Stacked zones: the escape once landed flush against the first zone.
const STACKED_ZONES = escape_case_of(CORNER, SMALL, SCREEN, [
  { top: 0, height: 1, span: null },
  { top: 19, height: 1, span: null },
]);

// ============================================================================
// Properties
// ============================================================================

describe("resolve_box properties", () => {
  test.prop([fc.option(anchor_arb), size_arb, viewport_arb, zones_arb])(
    "1. in-viewport: a box that fits stays inside the viewport",
    (anchor, size, viewport, raw) => {
      const zones = clip_zones(raw, viewport);
      const box = resolve_box(anchor, size, viewport, zones);
      if (fits(size, viewport)) expect(inside(box, viewport)).toBe(true);
    },
  );

  test.prop([anchor_arb, size_arb, viewport_arb, zones_arb])(
    "an element taller than the viewport pins to the top edge",
    (anchor, size, viewport, raw) => {
      const zones = clip_zones(raw, viewport);
      const box = resolve_box(anchor, size, viewport, zones);
      if (size.height > viewport.height) expect(box.top).toBe(0);
    },
  );

  const escape_case = fc
    .tuple(anchor_arb, size_arb, viewport_arb, zones_arb)
    .map((args) => escape_case_of(...args));

  test.prop([escape_case])(
    "2. out of zones: clear of the zones when a spot with the gap exists",
    ({ size, viewport, zones, start, box }) => {
      if (!fits(size, viewport)) return;
      if (nearest_free(start, viewport, zones, EDGE_GAP)) {
        expect(clear_of(box, zones)).toBe(true);
      }
    },
  );

  // A free strip that fits the box but not the gap was once missed (#61,
  // case A).
  test.prop([escape_case], { examples: [[THIN_STRIP_AT_EDGE]] })(
    "2. strict: clear of the zones when any free spot exists",
    ({ size, viewport, zones, start, box }) => {
      if (!fits(size, viewport)) return;
      if (nearest_free(start, viewport, zones, 0)) {
        expect(clear_of(box, zones)).toBe(true);
      }
    },
  );

  test.prop([escape_case])(
    "2. with no free spot at all, it stays put",
    ({ size, viewport, zones, start, box }) => {
      if (!fits(size, viewport)) return;
      if (!nearest_free(start, viewport, zones, 0)) {
        expect(box).toEqual(start);
      }
    },
  );

  test.prop([escape_case])(
    "3. nearest free spot: a move is clear and no farther than the oracle",
    ({ size, viewport, zones, start, box }) => {
      if (!fits(size, viewport) || box.top === start.top) return;
      expect(clear_of(box, zones)).toBe(true);
      const oracle = nearest_free(start, viewport, zones, EDGE_GAP);
      // Distances, not tops: a spot above and a spot below can tie.
      if (oracle) {
        expect(Math.abs(box.top - start.top)).toBeLessThanOrEqual(
          Math.abs(oracle.top - start.top),
        );
      }
    },
  );

  // Rule: a moved box keeps EDGE_GAP from each zone next to it. When the
  // space is too small for that, the gaps that a zone needs share the spare
  // room equally, and a screen edge gets none. Source: #61, which chose the
  // nearest space over the full gap. The gap was once kept from one zone
  // only (case B).
  test.prop([escape_case], {
    examples: [[STACKED_ZONES], [THIN_STRIP_AT_EDGE]],
  })(
    "3. gaps: a moved box keeps the gap, or an equal share of a small space",
    ({ size, viewport, zones, start, box }) => {
      if (!fits(size, viewport) || box.top === start.top) return;
      const space = space_around(box, viewport, zones);
      const need_above = space.zone_above ? EDGE_GAP : 0;
      const need_below = space.zone_below ? EDGE_GAP : 0;
      if (space.gap_above >= need_above && space.gap_below >= need_below) {
        return;
      }
      if (space.zone_above && space.zone_below) {
        expect(Math.abs(space.gap_above - space.gap_below)).toBeLessThanOrEqual(
          1,
        );
      } else if (space.zone_above) {
        expect(space.gap_below).toBe(0);
      } else {
        expect(space.gap_above).toBe(0);
      }
    },
  );

  // Rule: a move lands near the nearest free spot. It can be farther only by
  // the gaps, so by at most 2 * EDGE_GAP. Source: #61, which chose the
  // nearest space over the full gap.
  test.prop([escape_case], { examples: [[STACKED_ZONES]] })(
    "3. near: a move is at most two gaps farther than the nearest free spot",
    ({ size, viewport, zones, start, box }) => {
      if (!fits(size, viewport) || box.top === start.top) return;
      const nearest = nearest_free(start, viewport, zones, 0);
      expect(nearest).not.toBeNull();
      expect(Math.abs(box.top - start.top)).toBeLessThanOrEqual(
        Math.abs((nearest as Rect).top - start.top) + 2 * EDGE_GAP,
      );
    },
  );

  test.prop([anchor_arb, size_arb, viewport_arb, zones_arb])(
    "a box clear of the zones resolves to its saved place",
    (anchor, size, viewport, raw) => {
      const zones = clip_zones(raw, viewport);
      const start = clamped_box(anchor, size, viewport);
      if (!clear_of(start, zones)) return;
      expect(resolve_box(anchor, size, viewport, zones)).toEqual(start);
    },
  );

  test.prop([
    anchor_arb,
    size_arb,
    viewport_arb,
    zones_arb,
    fc.integer({ min: 0, max: 1500 }),
  ])(
    "zones that cover the whole height leave the box where it is",
    (anchor, size, viewport, raw, split) => {
      // Two full-width strips that meet, plus the random zones.
      const at = Math.min(split, viewport.height);
      const zones = [
        { left: 0, right: viewport.width, top: 0, bottom: at },
        {
          left: 0,
          right: viewport.width,
          top: at,
          bottom: viewport.height,
        },
        ...clip_zones(raw, viewport),
      ];
      const start = clamped_box(anchor, size, viewport);
      expect(resolve_box(anchor, size, viewport, zones)).toEqual(start);
    },
  );
});

// A dropped box: any position, including partly off screen.
const dropped_arb = fc
  .record({
    left: fc.integer({ min: -300, max: 2300 }),
    top: fc.integer({ min: -300, max: 1800 }),
    width: fc.integer({ min: 10, max: 300 }),
    height: fc.integer({ min: 10, max: 600 }),
  })
  .map(
    ({ left, top, width, height }): Rect => ({
      left,
      top,
      right: left + width,
      bottom: top + height,
    }),
  );

function size_of(rect: Rect): Size {
  return { width: rect.right - rect.left, height: rect.bottom - rect.top };
}

describe("drop_anchor properties", () => {
  test.prop([
    dropped_arb,
    viewport_arb,
    zones_arb,
    viewport_arb,
    zones_arb,
    fc.boolean(),
  ])(
    "4. resize: a saved anchor stays inside and out of zones in a new viewport",
    (dropped, before, raw_before, after, raw_after, snap) => {
      const size = size_of(dropped);
      if (!fits(size, before) || !fits(size, after)) return;
      const anchor = drop_anchor(
        dropped,
        before,
        clip_zones(raw_before, before),
        snap,
      );
      const zones = clip_zones(raw_after, after);
      const start = clamped_box(anchor, size, after);
      const box = resolve_box(anchor, size, after, zones);
      expect(inside(box, after)).toBe(true);
      if (nearest_free(start, after, zones, EDGE_GAP)) {
        expect(clear_of(box, zones)).toBe(true);
      }
    },
  );

  test.prop([dropped_arb, viewport_arb, zones_arb])(
    "5. round trip: a drop resolves where it landed, apart from clamping and zone escape",
    (dropped, viewport, raw) => {
      const size = size_of(dropped);
      if (!fits(size, viewport)) return;
      const zones = clip_zones(raw, viewport);
      // Without snapping, so the drop keeps its distance from the edge.
      const anchor = drop_anchor(dropped, viewport, zones, false);
      const box = resolve_box(anchor, size, viewport, zones);
      // Same left as the clamped drop, same top as the saved anchor.
      const left = Math.max(
        0,
        Math.min(dropped.left, viewport.width - size.width),
      );
      expect(box).toEqual({
        left,
        top: anchor.top,
        right: left + size.width,
        bottom: anchor.top + size.height,
      });
    },
  );

  test.prop([dropped_arb, viewport_arb])(
    "with no zones, a drop that fits resolves exactly where it was dropped",
    (dropped, viewport) => {
      const size = size_of(dropped);
      if (!fits(size, viewport) || !inside(dropped, viewport)) return;
      const anchor = drop_anchor(dropped, viewport, [], false);
      expect(resolve_box(anchor, size, viewport, [])).toEqual(dropped);
    },
  );
});

// ============================================================================
// The default position and snapping
// ============================================================================

// Where the default anchor sits without a zone in its column: DEFAULT_BOTTOM
// in floating-drag.ts, which is not exported.
const DEFAULT_BOTTOM = 64;

// The right-edge column that the default anchor hangs in.
function default_column(size: Size, viewport: Size): Rect {
  const right = viewport.width - EDGE_GAP;
  return { left: right - size.width, top: 0, right, bottom: viewport.height };
}

describe("default position properties", () => {
  // Rule: with no saved position, the element hangs EDGE_GAP from the right
  // edge, and without a zone in its column it sits DEFAULT_BOTTOM up from the
  // viewport bottom. Source: the default_anchor comment ("Right edge, 8px
  // above the zones on that edge, or DEFAULT_BOTTOM up from the viewport
  // bottom without any"). Precondition: the element fits beside the gap.
  test.prop([size_arb, viewport_arb, zones_arb])(
    "with no saved position, it hangs from the right edge, DEFAULT_BOTTOM up without zones",
    (size, viewport, raw) => {
      if (size.width + EDGE_GAP > viewport.width) return;
      if (size.height > viewport.height) return;
      const zones = clip_zones(raw, viewport);
      const box = resolve_box(null, size, viewport, zones);
      expect(box.right).toBe(viewport.width - EDGE_GAP);
      const column = default_column(size, viewport);
      const free = zones.every((zone) => !overlaps(column, zone));
      if (free && viewport.height - DEFAULT_BOTTOM >= size.height) {
        expect(box.bottom).toBe(viewport.height - DEFAULT_BOTTOM);
      }
    },
  );

  // Torn's chat bar in a common desktop viewport, with the 40x40 Bounty
  // Board Launcher.
  const DESKTOP = { width: 1024, height: 768 };
  const LAUNCHER = { width: 40, height: 40 };
  const CHAT_BAR: RawZone = { top: 728, height: 40, span: null };

  // Rule: a strip across the top of the screen that ends above the default
  // spot does not move the default spot. The default sits "8px above the
  // zones on that edge" (default_anchor comment), and it cannot sit above a
  // strip that starts at the top of the screen. The DEFAULT_BOTTOM comment
  // also puts the default low on the screen, clear of the chat icons. The
  // strip has the shape of Torn's header zone. Preconditions: the element
  // fits, the default box is clear of the zones, and the strip ends at least
  // EDGE_GAP above it.
  // Known bug: https://github.com/xentac/FFScouter/issues/105. Which
  // zones count for the default spot is not decided, so `applies` cannot be
  // written. Remove `.fails` when it is fixed. Keep the example.
  test.fails.prop(
    [size_arb, viewport_arb, zones_arb, fc.integer({ min: 1, max: 1500 })],
    { examples: [[LAUNCHER, DESKTOP, [CHAT_BAR], 80]] },
  )(
    "a header strip above the default spot does not move it",
    (size, viewport, raw, header) => {
      if (!fits(size, viewport)) return;
      const zones = clip_zones(raw, viewport);
      const box = resolve_box(null, size, viewport, zones);
      if (!clear_of(box, zones)) return;
      const bottom = Math.min(header, box.top - EDGE_GAP);
      if (bottom <= 0) return;
      const strip = { left: 0, right: viewport.width, top: 0, bottom };
      expect(resolve_box(null, size, viewport, [...zones, strip])).toEqual(box);
    },
  );
});

describe("snapping properties", () => {
  // Rule: with snapping, a drop moves to the nearer side edge, EDGE_GAP from
  // it, and its vertical position stays free. Source: the `snap` comment in
  // FloatingDragOptions and the EDGE_GAP comment ("Gap kept from a side edge
  // when snapping"). Preconditions: no zones, so only clamping moves the top;
  // the element fits with a gap on both sides; the drop's center is not on
  // the exact middle, where both edges are equally near.
  test.prop([dropped_arb, viewport_arb])(
    "a snapped drop hangs EDGE_GAP from the nearer side edge at its dropped height",
    (dropped, viewport) => {
      const size = size_of(dropped);
      if (!fits(size, viewport)) return;
      if (size.width + 2 * EDGE_GAP > viewport.width) return;
      const left = Math.max(
        0,
        Math.min(dropped.left, viewport.width - size.width),
      );
      const top = Math.max(
        0,
        Math.min(dropped.top, viewport.height - size.height),
      );
      const center2 = 2 * left + size.width;
      if (center2 === viewport.width) return;
      const anchor = drop_anchor(dropped, viewport, [], true);
      const box = resolve_box(anchor, size, viewport, []);
      if (center2 < viewport.width) expect(box.left).toBe(EDGE_GAP);
      else expect(box.right).toBe(viewport.width - EDGE_GAP);
      expect(box.top).toBe(top);
    },
  );
});

// ============================================================================
// Anchored layout: the larger element that opens from a floating box
// ============================================================================

// Either alignment. The caller aligns from where the box rests but lays out
// the box during a drag too, so a box can meet either alignment.
const align_arb = fc.constantFrom<Align>("top", "bottom");

// Either side edge, as a saved anchor holds it.
const side_arb = fc.constantFrom<Side>("left", "right");

// The vertical span of the larger element at its full maxHeight.
function panel_span(layout: AnchoredLayout, viewport: Size) {
  if (layout.top !== undefined) {
    return { top: layout.top, bottom: layout.top + layout.maxHeight };
  }
  const bottom = viewport.height - (layout.bottom ?? 0);
  return { top: bottom - layout.maxHeight, bottom };
}

// The zones the element grows toward: those that start past its fixed edge,
// in any column, since the element's width is not an input.
function zones_toward(box: Rect, align: Align, zones: Rect[]): Rect[] {
  return align === "top"
    ? zones.filter((zone) => zone.top > box.top)
    : zones.filter((zone) => zone.bottom < box.bottom);
}

// The zones on the other side: those wholly behind its fixed edge.
function zones_behind(box: Rect, align: Align, zones: Rect[]): Rect[] {
  return align === "top"
    ? zones.filter((zone) => zone.bottom <= box.top)
    : zones.filter((zone) => zone.top >= box.bottom);
}

// The free room from the fixed edge to the nearest zone it grows toward, or
// to the screen edge.
function free_room(box: Rect, align: Align, viewport: Size, zones: Rect[]) {
  const toward = zones_toward(box, align, zones);
  return align === "top"
    ? Math.min(viewport.height, ...toward.map((zone) => zone.top)) - box.top
    : box.bottom - Math.max(0, ...toward.map((zone) => zone.bottom));
}

// A resting floating box, its zones, and the layout of the larger element
// that opens from it. The side is the saved anchor's, or the default right
// edge. Mapped, so a counterexample prints the box and the layout.
function anchored_case_of(
  anchor: Anchor | null,
  size: Size,
  viewport: Size,
  raw: RawZone[],
  align: Align,
) {
  const zones = clip_zones(raw, viewport);
  const box = resolve_box(anchor, size, viewport, zones);
  const side: Side = anchor?.side ?? "right";
  return {
    size,
    viewport,
    zones,
    box,
    side,
    align,
    room: free_room(box, align, viewport, zones),
    layout: anchored_layout(box, side, align, viewport, zones),
  };
}

const anchored_case = fc
  .tuple(fc.option(anchor_arb), size_arb, viewport_arb, zones_arb, align_arb)
  .map((args) => anchored_case_of(...args));

// The Launcher in the lower half of a desktop viewport, with Torn's header
// and chat bar. It grows up toward the header, away from the chat bar.
const LOW_LAUNCHER = anchored_case_of(
  { side: "right", inset: 8, top: 400 },
  { width: 40, height: 40 },
  { width: 1024, height: 768 },
  [
    { top: 0, height: 80, span: null },
    { top: 728, height: 40, span: null },
  ],
  "bottom",
);
// A short viewport: only 140px from the box's top to the zone below it.
const CRAMPED = anchored_case_of(
  { side: "left", inset: 8, top: 120 },
  { width: 40, height: 40 },
  { width: 1024, height: 300 },
  [{ top: 260, height: 40, span: null }],
  "top",
);

describe("anchored_layout properties", () => {
  // Rule: the larger element is shrunk to stay inside the viewport and clear
  // of the zones it grows toward, but never below MIN_ANCHORED_HEIGHT. When
  // the free room is less than that, it takes MIN_ANCHORED_HEIGHT. Source:
  // the anchored_layout and MIN_ANCHORED_HEIGHT comments. Preconditions: the
  // box fits and is clear of the zones (a box with no free spot stays in a
  // zone).
  test.prop([anchored_case], { examples: [[LOW_LAUNCHER], [CRAMPED]] })(
    "it stays inside the viewport and clear of the zones it grows toward, or takes the minimum",
    ({ size, viewport, zones, box, align, room, layout }) => {
      if (!fits(size, viewport) || !clear_of(box, zones)) return;
      expect(layout.maxHeight).toBeGreaterThanOrEqual(MIN_ANCHORED_HEIGHT);
      if (room < MIN_ANCHORED_HEIGHT) {
        expect(layout.maxHeight).toBe(MIN_ANCHORED_HEIGHT);
        return;
      }
      const span = panel_span(layout, viewport);
      expect(span.top).toBeGreaterThanOrEqual(0);
      expect(span.bottom).toBeLessThanOrEqual(viewport.height);
      for (const zone of zones_toward(box, align, zones)) {
        if (align === "top") expect(span.bottom).toBeLessThanOrEqual(zone.top);
        else expect(span.top).toBeGreaterThanOrEqual(zone.bottom);
      }
    },
  );

  // Rule: only the zones it grows toward shrink it. A zone behind its fixed
  // edge changes nothing. Source: the anchored_layout comment ("clear of the
  // zones it grows toward").
  test.prop([anchored_case], { examples: [[LOW_LAUNCHER]] })(
    "the zones it grows away from do not shrink it",
    ({ viewport, zones, box, side, align }) => {
      const behind = zones_behind(box, align, zones);
      expect(anchored_layout(box, side, align, viewport, behind)).toEqual(
        anchored_layout(box, side, align, viewport, []),
      );
    },
  );

  // A low zone listed first, and a higher one after it.
  const STACKED = {
    box: { left: 976, top: 400, right: 1016, bottom: 440 },
    viewport: { width: 1024, height: 768 },
    zones: [{ left: 0, top: 300, right: 1024, bottom: 320 }],
    extra: [{ left: 0, top: 0, right: 1024, bottom: 80 }],
  };

  // Rule: a zone can only shrink it, so more zones never make it taller.
  // Source: the anchored_layout comment ("shrunk to stay ... clear of the
  // zones"). The new zones come after the old ones, so the order of the zone
  // list must not matter either.
  test.prop(
    [
      fc
        .tuple(anchor_arb, size_arb, viewport_arb, zones_arb, zones_arb)
        .map(([anchor, size, viewport, raw, raw_extra]) => ({
          box: resolve_box(anchor, size, viewport, []),
          viewport,
          zones: clip_zones(raw, viewport),
          extra: clip_zones(raw_extra, viewport),
        })),
      side_arb,
      align_arb,
    ],
    { examples: [[STACKED, "right", "bottom"]] },
  )(
    "more zones never make it taller",
    ({ box, viewport, zones, extra }, side, align) => {
      const before = anchored_layout(box, side, align, viewport, zones);
      const after = anchored_layout(box, side, align, viewport, [
        ...zones,
        ...extra,
      ]);
      expect(after.maxHeight).toBeLessThanOrEqual(before.maxHeight);
    },
  );

  // Rule: the larger element is placed on the anchor's side edge and lined up
  // by `align`: its top edge with the box's top, or its bottom edge with the
  // box's bottom. On the side edge it matches edge_style, so it opens on the
  // same side and at the same height as the Launcher. Sources: the
  // anchored_layout comment, and the Bounty Board Launcher in CONTEXT.md.
  // Any box, as during a drag.
  test.prop([dropped_arb, side_arb, align_arb, viewport_arb, zones_arb])(
    "it lines up with the box on the box's side edge, like the box itself",
    (box, side, align, viewport, raw) => {
      const zones = clip_zones(raw, viewport);
      const layout = anchored_layout(box, side, align, viewport, zones);
      const style = edge_style(box, side, viewport);
      expect(layout.left).toBe(style.left);
      expect(layout.right).toBe(style.right);
      if (align === "top") {
        expect(layout.top).toBe(box.top);
        expect(layout.bottom).toBeUndefined();
      } else {
        expect(viewport.height - (layout.bottom ?? Number.NaN)).toBe(
          box.bottom,
        );
        expect(layout.top).toBeUndefined();
      }
    },
  );
});

describe("align_for properties", () => {
  // Rule: from the lower half it grows upward, from the upper half
  // downward, so it grows toward the side with more room. With no zones, the
  // chosen alignment leaves at least as much height as the other one.
  // Source: the align_for comment. Precondition: the box fits. The example
  // is a tall box across the middle: its top is in the upper half, but most
  // of it is in the lower half, so it has more room above.
  test.prop([fc.option(anchor_arb), size_arb, viewport_arb], {
    examples: [
      [
        { side: "left", inset: 8, top: 300 },
        { width: 40, height: 200 },
        { width: 1024, height: 768 },
      ],
    ],
  })(
    "the chosen alignment leaves at least as much height as the other",
    (anchor, size, viewport) => {
      if (!fits(size, viewport)) return;
      const box = resolve_box(anchor, size, viewport, []);
      const side: Side = anchor?.side ?? "right";
      const chosen = align_for(box, viewport);
      const other: Align = chosen === "top" ? "bottom" : "top";
      expect(
        anchored_layout(box, side, chosen, viewport, []).maxHeight,
      ).toBeGreaterThanOrEqual(
        anchored_layout(box, side, other, viewport, []).maxHeight,
      );
    },
  );
});

describe("edge_style properties", () => {
  // Rule: edge_style places an anchor-sized element at its box, against its
  // side edge: it sets only that side's offset, and the element it places
  // covers the box exactly. Source: the edge_style comment. Any box, as
  // during a drag.
  test.prop([dropped_arb, side_arb, viewport_arb])(
    "an element of the box's size, placed by edge_style, covers the box",
    (box, side, viewport) => {
      const style = edge_style(box, side, viewport);
      const width = box.right - box.left;
      let left: number;
      if (side === "left") {
        expect(style.right).toBeUndefined();
        left = style.left ?? Number.NaN;
      } else {
        expect(style.left).toBeUndefined();
        left = viewport.width - (style.right ?? Number.NaN) - width;
      }
      expect({
        left,
        top: style.top,
        right: left + width,
        bottom: style.top + box.bottom - box.top,
      }).toEqual(box);
    },
  );
});
