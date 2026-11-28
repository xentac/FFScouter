// @vitest-environment jsdom
// Properties for the suffix-number filters and labels, and for the FF arrow
// palette. Each test generates many inputs and checks a rule that must hold
// for all of them.
import { fc, test } from "@fast-check/vitest";
import { beforeEach, describe, expect } from "vitest";
import { prop_with_known_bugs } from "../tests/known-bugs";
import {
  extract_bs_estimate_human,
  extract_ff,
  extract_last_updated,
} from "./estimate";
import { ColorScheme, ffconfig } from "./ffconfig";
import {
  ff_to_percent,
  format_bs_estimate,
  format_difficulty_text,
  format_duration_human,
  format_ff_score,
  format_short_age,
  format_suffix_number,
  format_timestamp,
  get_contrast_color,
  get_ff_arrow_colour,
  get_palette_for_scheme,
  get_source_marker,
  parse_duration_to_seconds,
  parse_suffix_number,
} from "./strings";
import type {
  EstimateCandidate,
  EstimateSource,
  FFDataComplete,
} from "./types";
import { estimate_with_ff, ff_data_arb } from "./types.arbitraries";

// ============================================================================
// Arbitraries
// ============================================================================

// Counts and prices are whole numbers of 0 or more. Bounty prices and board
// estimates stay far below 10^15.
const count_arb = fc.integer({ min: 0, max: 10 ** 15 });

// The largest unit is "t", so a label stays under 1000 only up to 999t.
const suffixed_count_arb = fc.integer({ min: 1000, max: 999 * 10 ** 12 });

// Values just under a unit boundary, where rounding to 2 decimals carries
// into the next unit. Random integers in a wide range almost never land here.
function near_boundary_arb(units: number[]): fc.Arbitrary<number> {
  return fc
    .record({
      unit: fc.constantFrom(...units),
      below: fc.integer({ min: 1, max: 10 ** 4 }),
    })
    .map(({ unit, below }) => Math.max(1000, unit * 1000 - below));
}

// No unit is larger than t, so just under 1000t a label is "1000t". That
// label is right, and it reads back, but its number is not under 1000.
const below_t_units = [10 ** 3, 10 ** 6, 10 ** 9];
const all_units = [...below_t_units, 10 ** 12];

// Filter text with no digit: mostly the characters that the parser reads
// (separators, suffixes, spaces), and sometimes any text with its digits
// removed. Removing the digits rejects no input, as a filter would.
const no_digit_arb = fc.oneof(
  fc.string({
    unit: fc.constantFrom(",", ".", "k", "m", "b", "t", "K", " "),
    minLength: 1,
  }),
  fc.string().map((text) => text.replace(/\d/g, "")),
);

// Duration filter text: near-valid text ("5m", "-2h 30s") and any text.
// Amounts stay in the range a player types. Text such as "1e308w" gives
// Infinity, but no player types it.
const duration_arb = fc.oneof(
  fc
    .record({
      sign: fc.constantFrom("", "-", "+"),
      amount: fc.oneof(
        fc.nat({ max: 10_000 }),
        fc.double({ min: -1e9, max: 1e9, noNaN: true }),
      ),
      unit: fc.constantFrom("", "s", "m", "h", "d", "w", "ms", "y"),
      rest: fc.constantFrom("", " 30s", " -1m", "m"),
    })
    .map(({ sign, amount, unit, rest }) => `${sign}${amount}${unit}${rest}`),
  fc.string(),
);

// FF data with any FF value, also below 1 and above 5, where the arrow
// clamps.
const any_ff_data_arb = ff_data_arb({
  fair_fight: fc.double({ min: 0, max: 100, noNaN: true }),
});

const SCHEMES = Object.values(ColorScheme);

// The exponent of each suffix: "8.2m" is 8.2e6.
const SUFFIX_EXPONENTS = { k: 3, m: 6, b: 9, t: 12 };

// A stored color scheme: a known one, or any string. A beta build can store
// a scheme that stable does not know.
const stored_scheme_arb = fc.oneof(fc.constantFrom(...SCHEMES), fc.string());

// ============================================================================
// Suffix numbers
// ============================================================================

describe("suffix number properties", () => {
  // Rule: text with no digit is not a number. Source: parse_suffix_number,
  // which the filters use to read a typed limit.
  // "," once parsed to 0 (#63).
  test.prop([no_digit_arb], { examples: [[","]] })(
    "parse_suffix_number returns null for text with no digit",
    (text) => {
      expect(parse_suffix_number(text)).toBeNull();
    },
  );

  // Rule: a value with up to 2 decimals and a suffix parses to its exact
  // value, with no float noise. Source: parse_suffix_number. A stats max of
  // "8.2m" must not hide a target at 8,200,000. Multiplying 8.2 by 1000000
  // once gave 8199999.999999999 (#63).
  test.prop(
    [
      fc.integer({ min: 0, max: 99_999 }),
      fc.constantFrom(...Object.entries(SUFFIX_EXPONENTS)),
    ],
    { examples: [[820, ["m", 6]]] },
  )(
    "a decimal with a suffix parses to its exact value",
    (hundredths, [suffix, exponent]) => {
      const whole = Math.floor(hundredths / 100);
      const fraction = String(hundredths % 100).padStart(2, "0");
      expect(parse_suffix_number(`${whole}.${fraction}${suffix}`)).toBe(
        hundredths * 10 ** (exponent - 2),
      );
    },
  );

  // Rule: thousands separators do not change the value. Source:
  // parse_suffix_number, which accepts "1,000".
  test.prop([count_arb])(
    "a count with thousands separators parses to the same value",
    (n) => {
      expect(parse_suffix_number(n.toLocaleString("en-US"))).toBe(n);
    },
  );

  // Rule: for n from 1000 to just under 1000t, a label uses the largest unit
  // that keeps its number under 1000. Source: format_suffix_number.
  // 999999 once gave "1000k" (#64).
  test.prop([fc.oneof(suffixed_count_arb, near_boundary_arb(below_t_units))], {
    examples: [[999_999]],
  })("the number before the suffix is less than 1000", (n) => {
    const label = format_suffix_number(n);
    expect(label).toMatch(/^[\d.]+[kmbt]$/);
    expect(Number.parseFloat(label)).toBeLessThan(1000);
  });

  // Rule: a label reads back to the same label. Source: format_suffix_number
  // is the inverse of parse_suffix_number. Compare labels, not numbers: a
  // label rounds n, so it reads back as a different number.
  // 999999 once gave "1000k", which reads back as "1m" (#64).
  test.prop([fc.oneof(count_arb, near_boundary_arb(all_units))], {
    examples: [[999_999]],
  })("a suffix label reads back to the same label", (n) => {
    const label = format_suffix_number(n);
    const parsed = parse_suffix_number(label);
    expect(parsed).not.toBeNull();
    expect(format_suffix_number(parsed as number)).toBe(label);
  });

  // Rule: a duration filter is null or a finite count of seconds of 0 or
  // more. Source: parse_duration_to_seconds, which the filters use to read a
  // typed age.
  // "-5m" once parsed to -300 (#63).
  test.prop([duration_arb], { examples: [["-5m"]] })(
    "parse_duration_to_seconds returns null or a finite number of 0 or more",
    (text) => {
      const seconds = parse_duration_to_seconds(text);
      if (seconds === null) return;
      expect(Number.isFinite(seconds)).toBe(true);
      expect(seconds).toBeGreaterThanOrEqual(0);
    },
  );
});

// ============================================================================
// Palette
// ============================================================================

describe("palette properties", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // Rule: any stored color scheme value gives a hex color, and the arrow
  // never throws. Source: get_ff_arrow_colour. A beta build can store a
  // scheme that stable does not know, so the stored value is any string.
  // Setup: storage is empty, so no custom colors apply.
  // An unknown scheme once had no palette, so the arrow threw (#65).
  test.prop([stored_scheme_arb, any_ff_data_arb], {
    examples: [["not-a-scheme", estimate_with_ff(2)]],
  })("any stored color scheme gives a hex arrow color", (scheme, data) => {
    ffconfig.color_scheme = scheme as ColorScheme;
    expect(get_ff_arrow_colour(data)).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

// ============================================================================
// FF gauge position
// ============================================================================

// FF Ranges as the Settings Panel saves them: numbers with a 0.1 step, all
// above 0, and low < high < max (handleSave in src/ui/settings-panel.tsx).
// The panel accepts a low range of 1 and below 1, so those are real input.
// Each range is built from tenths, so a counterexample shrinks to readable
// values such as { low: 0.1, high: 0.2, max: 0.3 }.
const ff_ranges_arb = fc
  .record({
    low_tenths: fc.integer({ min: 1, max: 100 }),
    high_gap: fc.integer({ min: 1, max: 100 }),
    max_gap: fc.integer({ min: 1, max: 200 }),
  })
  .map(({ low_tenths, high_gap, max_gap }) => ({
    low: low_tenths / 10,
    high: (low_tenths + high_gap) / 10,
    max: (low_tenths + high_gap + max_gap) / 10,
  }));

type FFRanges = { low: number; high: number; max: number };

// An FF value from the API. FFScouter's FF starts at 1, but the API value is
// a plain number that the script does not control, so a small share is below
// 1. The rest runs past every saved max range. Some values sit exactly on a
// saved range, where the gauge changes section.
const gauge_ff_arb = fc.oneof(
  { arbitrary: fc.double({ min: 1, max: 40, noNaN: true }), weight: 6 },
  { arbitrary: fc.double({ min: 0, max: 1, noNaN: true }), weight: 1 },
  {
    arbitrary: fc.constantFrom<"low" | "high" | "max">("low", "high", "max"),
    weight: 2,
  },
);

type GaugeCase = { ranges: FFRanges; ff: number; percent: number };

function gauge_percent(ranges: FFRanges, ff: number): number {
  localStorage.clear();
  ffconfig.low_ff_range = ranges.low;
  ffconfig.high_ff_range = ranges.high;
  ffconfig.max_ff_range = ranges.max;
  return ff_to_percent(estimate_with_ff(ff));
}

// Saves the ranges, then places the FF on the gauge. The case keeps the
// percent, so a counterexample prints it next to the inputs.
function gauge_case_of(
  ranges: FFRanges,
  pick: number | "low" | "high" | "max",
): GaugeCase {
  const ff = typeof pick === "number" ? pick : ranges[pick];
  return { ranges, ff, percent: gauge_percent(ranges, ff) };
}

const gauge_case_arb = fc
  .record({ ranges: ff_ranges_arb, pick: gauge_ff_arb })
  .map(({ ranges, pick }) => gauge_case_of(ranges, pick));

// A rise in FF, from none to a large step. Small rises in steps of 0.01 are
// common, so two values often land on both sides of one range or difficulty
// threshold. fc.double alone gives mostly tiny rises, because most doubles
// are near 0.
const ff_rise_arb = fc.oneof(
  fc.integer({ min: 0, max: 200 }).map((n) => n / 100),
  fc.double({ min: 0, max: 20, noNaN: true }),
);

// Two FF values on the same saved ranges, the second at least as high.
const gauge_pair_arb = fc
  .record({
    ranges: ff_ranges_arb,
    pick: gauge_ff_arb,
    rise: ff_rise_arb,
  })
  .map(({ ranges, pick, rise }) => {
    const lower = gauge_case_of(ranges, pick);
    return { lower, higher: gauge_case_of(ranges, lower.ff + rise) };
  });

const DEFAULT_RANGES: FFRanges = { low: 2, high: 4, max: 8 };

// Known bug: an FF below 1 falls outside the gauge, or out of order. It
// owns every case whose (lower) FF is below 1, on any saved ranges.
const FF_BELOW_ONE_ISSUE = "https://github.com/xentac/FFScouter/issues/89";

describe("FF gauge position properties", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // Rule: the gauge position is a finite percent from 0 to 100, for every
  // FF and every set of ranges that the Settings Panel saves. Source: the
  // comment in ff_to_percent ("The percent is 0-33% 33-66% 66%-100%"), and
  // [[Gauge Marker]] in CONTEXT.md, which places the marker on the gauge
  // track at this percent.
  prop_with_known_bugs(
    [gauge_case_arb],
    [
      {
        issue: FF_BELOW_ONE_ISSUE,
        // FF 0.5 on the default ranges sits at -16.5.
        example: [gauge_case_of(DEFAULT_RANGES, 0.5)],
        applies: (c) => c.ff < 1,
      },
    ],
  )("the gauge position is a finite percent from 0 to 100", ({ percent }) => {
    expect(Number.isFinite(percent)).toBe(true);
    expect(percent).toBeGreaterThanOrEqual(0);
    expect(percent).toBeLessThanOrEqual(100);
  });

  // Rule: a higher FF never sits left of a lower FF on the same gauge.
  // Source: [[Gauge Marker]] in CONTEXT.md (the marker shows the FF value at
  // its position), and the ascending sections in the ff_to_percent comment.
  prop_with_known_bugs(
    [gauge_pair_arb],
    [
      {
        issue: FF_BELOW_ONE_ISSUE,
        // Low range 0.5: FF 0.25 sits at 49.5, right of FF 0.5 at 33.
        example: [
          {
            lower: gauge_case_of({ low: 0.5, high: 4, max: 8 }, 0.25),
            higher: gauge_case_of({ low: 0.5, high: 4, max: 8 }, 0.5),
          },
        ],
        applies: ({ lower }) => lower.ff < 1,
      },
    ],
  )("a higher FF never sits left of a lower FF", ({ lower, higher }) => {
    expect(higher.percent).toBeGreaterThanOrEqual(lower.percent);
  });

  // Rule: the saved ranges split the gauge into three sections. FF 1 is at
  // 0, the low range at 33, the high range at 66, and the max range and above
  // at 100. Between two of these points the FF stays inside that section.
  // Source: the comment in ff_to_percent, and [[Gauge Marker Settings]] in
  // CONTEXT.md (the FF Ranges position the marker on the gauge track).
  // Precondition: FF is 1 or more. The first section starts at FF 1, so the
  // rule says nothing below it. The FF-below-1 bug has its own properties
  // above.
  test.prop([gauge_case_arb], {
    examples: [[gauge_case_of(DEFAULT_RANGES, 1)]],
  })(
    "the saved ranges split the gauge at 33 and 66",
    ({ ranges, ff, percent }) => {
      if (ff < 1) return;
      if (ff === 1 && ranges.low > 1) expect(percent).toBe(0);
      if (ff === ranges.low) expect(percent).toBe(33);
      if (ff === ranges.high) expect(percent).toBe(66);
      if (ff >= ranges.max) expect(percent).toBe(100);
      if (ff < ranges.low) {
        expect(percent).toBeLessThanOrEqual(33);
      } else if (ff < ranges.high) {
        expect(percent).toBeGreaterThanOrEqual(33);
        expect(percent).toBeLessThanOrEqual(66);
      } else {
        expect(percent).toBeGreaterThanOrEqual(66);
      }
    },
  );
});

// ============================================================================
// Difficulty text
// ============================================================================

// The difficulty words, from easiest to hardest. Source: the words
// themselves, as the Info Line shows them.
const DIFFICULTY_WORDS = [
  "Extremely easy",
  "Easy",
  "Moderately difficult",
  "Difficult",
  "May be impossible",
];

// Any FF value the API can give, also below 1 and far above 5. Most values
// are below 6 in steps of 0.01, as the FF score shows them, where the
// difficulty words and the palette colors change. fc.double alone gives
// mostly tiny values, because most doubles are near 0.
const any_ff_arb = fc.oneof(
  {
    arbitrary: fc.integer({ min: 0, max: 600 }).map((n) => n / 100),
    weight: 3,
  },
  { arbitrary: fc.double({ min: 0, max: 100, noNaN: true }), weight: 1 },
);

describe("difficulty text properties", () => {
  // Rule: the difficulty is one of the five words, and a higher FF never
  // reads as easier. Source: the words of format_difficulty_text, which the
  // Info Line shows. They name an ascending scale.
  test.prop([any_ff_arb, ff_rise_arb])(
    "a higher FF never reads as an easier fight",
    (ff, rise) => {
      const lower = DIFFICULTY_WORDS.indexOf(
        format_difficulty_text(estimate_with_ff(ff)),
      );
      const higher = DIFFICULTY_WORDS.indexOf(
        format_difficulty_text(estimate_with_ff(ff + rise)),
      );
      expect(lower).toBeGreaterThanOrEqual(0);
      expect(higher).toBeGreaterThanOrEqual(lower);
    },
  );
});

// ============================================================================
// FF score and BS estimate labels
// ============================================================================

const DAY_SEC = 24 * 60 * 60;
// OLD_ESTIMATE_INTERVAL in strings.ts.
const OLD_ESTIMATE_SEC = 14 * DAY_SEC;

// A suffix label as FFScouter sends it in bs_estimate_human.
const bs_human_arb = fc
  .integer({ min: 0, max: 10 ** 12 })
  .map((n) => format_suffix_number(n));

// An age in seconds, up to 60 days, past the 14 days at which an estimate
// is old.
const age_sec_arb = fc.integer({ min: 0, max: 60 * DAY_SEC });

// One candidate estimate, as FFScouter files it in available_estimates.
// Each field can be null, so the resolved estimate falls back to the top
// level field by field.
const candidate_arb = fc.record({
  fair_fight: fc.option(fc.double({ min: 1, max: 50, noNaN: true })),
  bs_estimate: fc.option(fc.integer({ min: 0, max: 10 ** 12 })),
  bs_estimate_human: fc.option(bs_human_arb),
  age_sec: fc.option(age_sec_arb),
});

// An estimate as the API and the cache give it, with ages in seconds in
// place of timestamps. The ages become last_updated at run time, against the
// real clock.
const aged_estimate_arb = fc.record({
  fair_fight: fc.double({ min: 1, max: 50, noNaN: true }),
  bs_estimate_human: bs_human_arb,
  age_sec: age_sec_arb,
  source: fc.constantFrom<EstimateSource>("bss", "premium", "spies"),
  candidate: fc.option(candidate_arb),
});

type AgedEstimate =
  typeof aged_estimate_arb extends fc.Arbitrary<infer T> ? T : never;

function estimate_of(aged: AgedEstimate, now_sec: number): FFDataComplete {
  const data = estimate_with_ff(aged.fair_fight);
  data.bs_estimate_human = aged.bs_estimate_human;
  data.last_updated = now_sec - aged.age_sec;
  data.source = aged.source;
  if (aged.candidate) {
    const { age_sec, ...fields } = aged.candidate;
    const candidate: EstimateCandidate = {
      ...fields,
      last_updated: age_sec === null ? null : now_sec - age_sec,
    };
    data.available_estimates = {
      ...data.available_estimates,
      [aged.source]: candidate,
    };
  }
  return data;
}

describe("FF score and BS estimate label properties", () => {
  // Rule: the FF score shows the FF of the resolved estimate with 2
  // decimals. Source: the name format_ff_score, and [[Estimate Resolution]]
  // in CONTEXT.md: every UI consumer reads estimate fields through
  // extract_ff and the other extract_* functions.
  test.prop([aged_estimate_arb])(
    "the FF score shows the resolved FF to 2 decimals",
    (aged) => {
      const data = estimate_of(aged, Date.now() / 1000);
      const label = format_ff_score(data);
      expect(label).toMatch(/^\d+\.\d{2}\??$/);
      const shown = Number.parseFloat(label);
      expect(Math.abs(shown - extract_ff(data))).toBeLessThanOrEqual(0.0051);
    },
  );

  // Rule: the BS estimate label shows the resolved estimate's human label.
  // Source: the name format_bs_estimate, and [[Estimate Resolution]] in
  // CONTEXT.md.
  test.prop([aged_estimate_arb])(
    "the BS estimate label shows the resolved human label",
    (aged) => {
      const data = estimate_of(aged, Date.now() / 1000);
      expect(format_bs_estimate(data).replace(/\?$/, "")).toBe(
        extract_bs_estimate_human(data),
      );
    },
  );

  // Rule: both labels end in "?" when the resolved estimate is more than 14
  // days old, and not otherwise. Source: OLD_ESTIMATE_INTERVAL (14 days) in
  // strings.ts, which format_ff_score and format_bs_estimate share, and
  // [[Estimate Resolution]] in CONTEXT.md for the age of the resolved
  // estimate.
  // Precondition: the age is not within a minute of 14 days. The labels read
  // the real clock, which moves during the run.
  test.prop([aged_estimate_arb])(
    "both labels mark an estimate older than 14 days with ?",
    (aged) => {
      const now_sec = Date.now() / 1000;
      const data = estimate_of(aged, now_sec);
      const age = now_sec - extract_last_updated(data);
      if (Math.abs(age - OLD_ESTIMATE_SEC) < 60) return;
      const old = age > OLD_ESTIMATE_SEC;
      expect(format_ff_score(data).endsWith("?")).toBe(old);
      expect(format_bs_estimate(data).endsWith("?")).toBe(old);
    },
  );
});

// ============================================================================
// Palettes and contrast
// ============================================================================

const BUILTIN_SCHEMES = SCHEMES.filter((s) => s !== ColorScheme.CUSTOM);

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

// A 6-digit hex color, as the palettes hold them. Upper and lower case:
// a custom palette can store either.
const hex_color_arb = fc
  .record({
    rgb: fc.integer({ min: 0, max: 0xffffff }),
    upper: fc.boolean(),
  })
  .map(({ rgb, upper }) => {
    const hex = `#${rgb.toString(16).padStart(6, "0")}`;
    return upper ? hex.toUpperCase() : hex;
  });

// A stored custom palette: null, a list of hex colors near the valid length
// of 11, or any list of strings. Custom colors have no editor yet, so the
// stored value is whatever an older or newer build wrote.
const custom_colors_arb = fc.oneof(
  fc.constant(null),
  fc.array(hex_color_arb, { minLength: 10, maxLength: 12 }),
  fc.array(fc.string(), { maxLength: 12 }),
);

// One color channel, 0 to 255.
const channel_arb = fc.integer({ min: 0, max: 255 });

// A background color as its three channels.
const rgb_arb = fc.record({ r: channel_arb, g: channel_arb, b: channel_arb });

type Rgb = { r: number; g: number; b: number };

function hex_of({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

describe("palette and contrast properties", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // Rule: every built-in scheme has 11 hex colors, whatever custom colors
  // are stored. Source: the comment on BUILTIN_PALETTES ("Each palette is 11
  // discrete colors") and ADR 0002.
  test.prop([fc.constantFrom(...BUILTIN_SCHEMES), custom_colors_arb])(
    "a built-in scheme gives 11 hex colors and ignores custom colors",
    (scheme, custom) => {
      const palette = get_palette_for_scheme(scheme, custom);
      expect(palette).toHaveLength(11);
      for (const color of palette) expect(color).toMatch(HEX_COLOR);
      expect(palette).toEqual(get_palette_for_scheme(scheme));
    },
  );

  // Rule: the custom scheme shows the custom colors when there are exactly
  // 11 of them, and the classic palette otherwise. Source: ADR 0002 ("if
  // custom is ever active without valid 11-entry data, it falls back to the
  // classic palette"), and the comment on get_palette_for_scheme.
  test.prop([custom_colors_arb])(
    "the custom scheme falls back to classic without 11 custom colors",
    (custom) => {
      const palette = get_palette_for_scheme(ColorScheme.CUSTOM, custom);
      if (custom !== null && custom.length === 11) {
        expect(palette).toEqual(custom);
      } else {
        expect(palette).toEqual(get_palette_for_scheme(ColorScheme.CLASSIC));
      }
    },
  );

  // Rule: on any built-in scheme, a higher FF never takes an earlier color
  // of the palette. FF 1 and below take the first color, FF 5 and above the
  // last. Source: the comment in get_ff_arrow_colour ("where on the 11 step
  // gradient we are from 1.0 - 5.0"), and [[FF Color Scale]] in CONTEXT.md.
  test.prop([fc.constantFrom(...BUILTIN_SCHEMES), any_ff_arb, ff_rise_arb])(
    "a higher FF never takes an earlier palette color",
    (scheme, ff, rise) => {
      ffconfig.color_scheme = scheme;
      const palette = get_palette_for_scheme(scheme);
      const lower = palette.indexOf(get_ff_arrow_colour(estimate_with_ff(ff)));
      const higher = palette.indexOf(
        get_ff_arrow_colour(estimate_with_ff(ff + rise)),
      );
      expect(lower).toBeGreaterThanOrEqual(0);
      expect(higher).toBeGreaterThanOrEqual(lower);
      if (ff <= 1) expect(lower).toBe(0);
      if (ff + rise >= 5) expect(higher).toBe(10);
    },
  );

  // Rule: the text color on a hex background is black or white, and a
  // background at least as bright in every channel never takes white text
  // where a darker one takes black. Source: the comment in
  // get_contrast_color ("black or white based on brightness").
  test.prop([rgb_arb, rgb_arb], {
    examples: [
      [
        { r: 0, g: 0, b: 0 },
        { r: 255, g: 255, b: 255 },
      ],
    ],
  })(
    "a brighter background never takes white text where a darker takes black",
    (dark, lift) => {
      const bright = {
        r: Math.min(255, dark.r + lift.r),
        g: Math.min(255, dark.g + lift.g),
        b: Math.min(255, dark.b + lift.b),
      };
      const on_dark = get_contrast_color(hex_of(dark));
      const on_bright = get_contrast_color(hex_of(bright));
      expect(["black", "white"]).toContain(on_dark);
      expect(["black", "white"]).toContain(on_bright);
      if (on_dark === "black") expect(on_bright).toBe("black");
      // The two ends of the scale take opposite text colors.
      expect(get_contrast_color("#000000")).toBe("white");
      expect(get_contrast_color("#ffffff")).toBe("black");
    },
  );

  // Rule: upper and lower case hex give the same text color. Source: ADR
  // 0002 (custom_colors holds hex strings, in either case), which reach
  // get_contrast_color through the FF Color Scale.
  test.prop([hex_color_arb])(
    "the case of a hex color does not change its text color",
    (color) => {
      expect(get_contrast_color(color.toUpperCase())).toBe(
        get_contrast_color(color.toLowerCase()),
      );
    },
  );
});

// ============================================================================
// Source marker
// ============================================================================

// An estimate source from the API: a known one, or any string. A newer
// FFScouter can send a source that this build does not know.
const any_source_arb = fc.oneof(
  fc.constantFrom("bss", "premium", "spies"),
  fc.string(),
);

describe("source marker properties", () => {
  // Rule: only the spies and premium sources get a marker, and each gets its
  // own icon with a label. The ordinary bss source, and any source this
  // build does not know, get no marker. Source: [[Source Marker]] in
  // CONTEXT.md and the comment on get_source_marker
  // ("absence-of-marker-means-normal").
  test.prop([any_source_arb])(
    "only spies and premium get a marker",
    (source) => {
      const marker = get_source_marker(source as EstimateSource);
      if (source === "spies") {
        expect(marker?.icon).toBe("spy");
      } else if (source === "premium") {
        expect(marker?.icon).toBe("premium");
      } else {
        expect(marker).toBeNull();
        return;
      }
      expect(marker?.label.length).toBeGreaterThan(0);
    },
  );
});

// ============================================================================
// Duration and age text
// ============================================================================

// A count of seconds as the bounty board and flight status give it: a
// remaining time or an age, which can be fractional or already past
// (negative), up to a few days, with some exact unit boundaries. Most are
// under 2 hours, where the minute and second parts change.
const seconds_arb = fc.oneof(
  fc.integer({ min: -100, max: 7200 }),
  fc.double({ min: -100, max: 7200, noNaN: true }),
  fc.integer({ min: -100, max: 5 * DAY_SEC }),
  fc.double({ min: -100, max: 5 * DAY_SEC, noNaN: true }),
  fc.constantFrom(59, 60, 3599, 3600, 3660, 86_400),
);

describe("duration and age text properties", () => {
  // Rule: the duration text reads back to the whole seconds it shows, and
  // its minutes and seconds are under 60. Source: format_duration_human
  // writes text such as "1h2m3s" that parse_duration_to_seconds reads (the
  // pair from #63). A time below 0 shows as 0s, and the fraction of a
  // second is dropped.
  test.prop([seconds_arb, fc.boolean()])(
    "the duration text reads back to its whole seconds",
    (seconds, compact) => {
      const text = format_duration_human(seconds, compact);
      expect(parse_duration_to_seconds(text)).toBe(
        Math.max(0, Math.floor(seconds)),
      );
      const sep = compact ? "" : " ";
      const match = text.match(
        new RegExp(`^(?:(\\d+)h${sep})?(?:(\\d+)m${sep})?(\\d+)s$`),
      );
      expect(match).not.toBeNull();
      const [, , minutes, secs] = match ?? [];
      if (minutes !== undefined) expect(Number(minutes)).toBeLessThan(60);
      expect(Number(secs)).toBeLessThan(60);
    },
  );

  // Rule: the short age is the largest unit of the full duration text for
  // the same age: "2h" for 2h 5m 3s, "5m" for 5m 3s, "3s" for 3s. Source:
  // the comment on format_short_age ("45s", "3m", "2h"), which shortens the
  // same age that format_duration_human writes in full.
  test.prop([seconds_arb])(
    "the short age is the largest unit of the duration text",
    (seconds) => {
      const full = format_duration_human(seconds, false);
      expect(format_short_age(seconds)).toBe(full.split(" ")[0]);
    },
  );
});

// ============================================================================
// Timestamps
// ============================================================================

// A timestamp in seconds, as the check-key response gives registered_at and
// last_used: from 2010 to 2099, with a fraction of a second. The label has a
// 2-digit year, and no API key is older than 2010. The first day is
// skipped, so 2010 holds in every time zone.
const timestamp_arb = fc.double({
  min: Date.UTC(2010, 0, 2) / 1000,
  max: Date.UTC(2099, 11, 31) / 1000,
  noNaN: true,
});

// The local time as an independent formatter writes it.
const local_time_format = new Intl.DateTimeFormat("en-GB", {
  year: "2-digit",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

describe("timestamp properties", () => {
  // Rule: the label is the local time as "HH:MM:SS - DD/MM/YY". Source: the
  // settings message that shows when an API key was registered and last
  // used (src/features/settings/index.ts). The oracle is Intl, which shares
  // no code with format_timestamp.
  test.prop([timestamp_arb])(
    "the label is the local time as HH:MM:SS - DD/MM/YY",
    (ts) => {
      const parts = local_time_format.formatToParts(new Date(ts * 1000));
      const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((p) => p.type === type)?.value;
      expect(format_timestamp(ts)).toBe(
        `${part("hour")}:${part("minute")}:${part("second")} - ${part("day")}/${part("month")}/${part("year")}`,
      );
    },
  );
});
