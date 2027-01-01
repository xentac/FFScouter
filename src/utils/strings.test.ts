// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ColorScheme, ffconfig } from "./ffconfig";
import {
  ff_to_percent,
  format_age_phrase,
  format_bs_estimate,
  format_compact_age,
  format_difficulty_text,
  format_duration_human,
  format_ff_score,
  format_relative_time,
  format_short_age,
  format_suffix_number,
  format_timestamp,
  format_top_stats,
  get_contrast_color,
  get_ff_arrow_colour,
  get_ff_colour,
  get_source_marker,
  get_stat_distribution_badges,
  parse_duration_to_seconds,
  parse_suffix_number,
} from "./strings";
import type { FFDataComplete, FFDataDistribution } from "./types";

const HOUR = 60 * 60;
const DAY = HOUR * 24;

// Minimal fixture for tests that only care about `fair_fight` (e.g. color/gauge
// math) — fills the rest of FFDataComplete with inert values.
function ff_only(fair_fight: number): FFDataComplete {
  return {
    player_id: 2,
    no_data: false,
    fair_fight,
    last_updated: 0,
    bs_estimate: 0,
    bs_estimate_human: "",
    bss_public: 0,
    source: "bss",
    premium_insights_available: false,
    available_estimates: {
      bss: {
        bss_public: 0,
        bs_estimate: 0,
        bs_estimate_human: "",
        last_updated: 0,
        fair_fight,
      },
      premium: null,
      spies: null,
    },
    spies: [],
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  // Set current time to a fixed timestamp: 2026-05-20T00:00:00Z
  const date = new Date("2026-05-20T00:00:00Z");
  vi.setSystemTime(date);
});

afterEach(() => {
  vi.useRealTimers();
  ffconfig.color_scheme = ColorScheme.CLASSIC;
  ffconfig.custom_colors = null;
});

test("format_ff_score formats scores with age check", () => {
  const nowSec = Date.now() / 1000;

  const freshData: FFDataComplete = {
    player_id: 1,
    no_data: false,
    fair_fight: 2.3456,
    last_updated: nowSec - 5 * DAY,
    bs_estimate: 1000,
    bs_estimate_human: "1k",
    bss_public: 10,
    source: "bss",
    premium_insights_available: false,
    available_estimates: {
      bss: {
        bss_public: 10,
        bs_estimate: 1000,
        bs_estimate_human: "1k",
        last_updated: nowSec - 5 * DAY,
        fair_fight: 2.3456,
      },
      premium: null,
      spies: null,
    },
    spies: [],
  };
  expect(format_ff_score(freshData)).toEqual("2.35");

  const oldData: FFDataComplete = {
    player_id: 2,
    no_data: false,
    fair_fight: 4.1234,
    last_updated: nowSec - 15 * DAY,
    bs_estimate: 2000,
    bs_estimate_human: "2k",
    bss_public: 20,
    source: "bss",
    premium_insights_available: false,
    available_estimates: {
      bss: {
        bss_public: 20,
        bs_estimate: 2000,
        bs_estimate_human: "2k",
        last_updated: nowSec - 15 * DAY,
        fair_fight: 4.1234,
      },
      premium: null,
      spies: null,
    },
    spies: [],
  };
  expect(format_ff_score(oldData)).toEqual("4.12?");
});

test("format_bs_estimate formats estimates with age check", () => {
  const nowSec = Date.now() / 1000;

  const freshData: FFDataComplete = {
    player_id: 1,
    no_data: false,
    fair_fight: 2.3456,
    last_updated: nowSec - 5 * DAY,
    bs_estimate: 1230000000,
    bs_estimate_human: "1.23b",
    bss_public: 10,
    source: "bss",
    premium_insights_available: false,
    available_estimates: {
      bss: {
        bss_public: 10,
        bs_estimate: 1230000000,
        bs_estimate_human: "1.23b",
        last_updated: nowSec - 5 * DAY,
        fair_fight: 2.3456,
      },
      premium: null,
      spies: null,
    },
    spies: [],
  };
  expect(format_bs_estimate(freshData)).toEqual("1.23b");

  const oldData: FFDataComplete = {
    player_id: 2,
    no_data: false,
    fair_fight: 4.1234,
    last_updated: nowSec - 15 * DAY,
    bs_estimate: 14700000000,
    bs_estimate_human: "14.7b",
    bss_public: 20,
    source: "bss",
    premium_insights_available: false,
    available_estimates: {
      bss: {
        bss_public: 20,
        bs_estimate: 14700000000,
        bs_estimate_human: "14.7b",
        last_updated: nowSec - 15 * DAY,
        fair_fight: 4.1234,
      },
      premium: null,
      spies: null,
    },
    spies: [],
  };
  expect(format_bs_estimate(oldData)).toEqual("14.7b?");
});

test("format_difficulty_text returns correct strings based on fair_fight score", () => {
  const baseData = (ff: number): FFDataComplete => ff_only(ff);

  expect(format_difficulty_text(baseData(0.5))).toEqual("Extremely easy");
  expect(format_difficulty_text(baseData(1.0))).toEqual("Extremely easy");
  expect(format_difficulty_text(baseData(1.5))).toEqual("Easy");
  expect(format_difficulty_text(baseData(2.0))).toEqual("Easy");
  expect(format_difficulty_text(baseData(2.5))).toEqual("Moderately difficult");
  expect(format_difficulty_text(baseData(3.5))).toEqual("Moderately difficult");
  expect(format_difficulty_text(baseData(4.0))).toEqual("Difficult");
  expect(format_difficulty_text(baseData(4.5))).toEqual("Difficult");
  expect(format_difficulty_text(baseData(5.0))).toEqual("May be impossible");
});

test("format_relative_time handles various time differences", () => {
  const nowSec = Date.now() / 1000;

  expect(format_relative_time(nowSec - 0.5 * DAY)).toEqual("");
  expect(format_relative_time(nowSec - 1.2 * DAY)).toEqual("(1 day old)");
  expect(format_relative_time(nowSec - 5 * DAY)).toEqual("(5 days old)");
  expect(format_relative_time(nowSec - 30 * DAY)).toEqual("(30 days old)");
  expect(format_relative_time(nowSec - 45 * DAY)).toEqual("(1 month old)");
  expect(format_relative_time(nowSec - 90 * DAY)).toEqual("(3 months old)");
  expect(format_relative_time(nowSec - 365 * DAY)).toEqual("(1 year old)");
  expect(format_relative_time(nowSec - 800 * DAY)).toEqual("(2 years old)");
});

test("format_age_phrase strips format_relative_time down to the bare age", () => {
  const nowSec = Date.now() / 1000;

  expect(format_age_phrase(nowSec - 0.5 * DAY)).toEqual("");
  expect(format_age_phrase(nowSec - 1.2 * DAY)).toEqual("1 day");
  expect(format_age_phrase(nowSec - 12 * DAY)).toEqual("12 days");
  expect(format_age_phrase(nowSec - 45 * DAY)).toEqual("1 month");
  expect(format_age_phrase(nowSec - 90 * DAY)).toEqual("3 months");
  expect(format_age_phrase(nowSec - 365 * DAY)).toEqual("1 year");
  expect(format_age_phrase(nowSec - 800 * DAY)).toEqual("2 years");
});

test("format_compact_age shortens the units", () => {
  const nowSec = Date.now() / 1000;

  expect(format_compact_age(nowSec - 0.5 * DAY)).toEqual("");
  expect(format_compact_age(nowSec - 1.2 * DAY)).toEqual("1d");
  expect(format_compact_age(nowSec - 24 * DAY)).toEqual("24d");
  expect(format_compact_age(nowSec - 90 * DAY)).toEqual("3mo");
  expect(format_compact_age(nowSec - 800 * DAY)).toEqual("2y");
});

test("a timestamp that isn't a real time has no age", () => {
  for (const bad of [undefined, null, Number.NaN, 0, -5]) {
    expect(format_relative_time(bad as number)).toEqual("");
    expect(format_compact_age(bad as number)).toEqual("");
  }
});

test("get_ff_arrow_colour returns correct hex colors with clamping", () => {
  expect(get_ff_arrow_colour({ player_id: 1, no_data: true })).toEqual(
    "#000000",
  );

  // arrow_gradient3 is used:
  // Low score (1.0) maps to index 0: "#1734e8"
  expect(get_ff_arrow_colour(ff_only(1.0))).toEqual("#1734e8");

  // Clamping below 1
  expect(get_ff_arrow_colour(ff_only(0.5))).toEqual("#1734e8");

  // High score (5.0) maps to index 10: "#e81734"
  expect(get_ff_arrow_colour(ff_only(5.0))).toEqual("#e81734");

  // Clamping above 5
  expect(get_ff_arrow_colour(ff_only(6.0))).toEqual("#e81734");

  // Middle score (3.0) maps to index 5: "#34e817"
  expect(get_ff_arrow_colour(ff_only(3.0))).toEqual("#34e817");

  // get_ff_colour is an alias for get_ff_arrow_colour
  const comp: FFDataComplete = ff_only(3.0);
  expect(get_ff_colour(comp)).toEqual("#34e817");
});

test("get_ff_arrow_colour uses the classic palette for an unknown stored scheme", () => {
  // A beta build can store a scheme that this build does not know.
  ffconfig.color_scheme = "not-a-scheme" as ColorScheme;
  expect(get_ff_arrow_colour(ff_only(1.0))).toEqual("#1734e8");
});

test("get_ff_arrow_colour switches palette based on ffconfig.color_scheme", () => {
  const data = ff_only(1.0);

  ffconfig.color_scheme = ColorScheme.GRAYSCALE;
  expect(get_ff_arrow_colour(data)).toEqual("#f0f0f0");

  ffconfig.color_scheme = ColorScheme.NEON;
  expect(get_ff_arrow_colour(data)).toEqual("#0c50ff");

  ffconfig.color_scheme = ColorScheme.GREEN_YELLOW_RED;
  expect(get_ff_arrow_colour(data)).toEqual("#73bf69");

  ffconfig.color_scheme = ColorScheme.BLUE_YELLOW_RED;
  expect(get_ff_arrow_colour(data)).toEqual("#1f60c4");

  ffconfig.color_scheme = ColorScheme.PLASMA;
  expect(get_ff_arrow_colour(data)).toEqual("#0d0887");

  // no_data still bypasses the palette entirely, regardless of scheme
  expect(get_ff_arrow_colour({ player_id: 1, no_data: true } as any)).toEqual(
    "#000000",
  );
});

test("get_ff_arrow_colour falls back to classic when custom scheme has no valid custom_colors", () => {
  const data = ff_only(1.0);

  ffconfig.color_scheme = ColorScheme.CUSTOM;
  ffconfig.custom_colors = null;
  expect(get_ff_arrow_colour(data)).toEqual("#1734e8"); // classic bucket 0

  ffconfig.custom_colors = ["#fff", "#000"]; // wrong length, still invalid
  expect(get_ff_arrow_colour(data)).toEqual("#1734e8");

  const elevenColors = Array.from({ length: 11 }, (_, i) => `#${i}${i}${i}`);
  ffconfig.custom_colors = elevenColors;
  expect(get_ff_arrow_colour(data)).toEqual(elevenColors[0]);
});

test("get_contrast_color determines black or white based on background brightness", () => {
  expect(get_contrast_color("#ffffff")).toEqual("black");
  expect(get_contrast_color("#000000")).toEqual("white");
  expect(get_contrast_color("#1734e8")).toEqual("white"); // dark blue
  expect(get_contrast_color("#dbe817")).toEqual("black"); // bright yellow-green
});

test("ff_to_percent computes expected percentage relative to configured ranges", () => {
  // CONFIG_DEFAULTS low_ff_range: 2, high_ff_range: 4, max_ff_range: 8
  // low_mid_percent = 33, mid_high_percent = 66
  const data = (ff: number): FFDataComplete => ff_only(ff);

  // Since low_ff_range is 2:
  // If fair_fight is 1.5, percent = ((1.5 - 1) / (2 - 1)) * 33 = 0.5 * 33 = 16.5
  expect(ff_to_percent(data(1.5))).toBeCloseTo(16.5);

  // If fair_fight is 3.0 (exactly halfway between low_ff 2 and high_ff 4)
  // percent = ((3.0 - 2) / (4 - 2)) * (66 - 33) + 33 = 0.5 * 33 + 33 = 49.5
  expect(ff_to_percent(data(3.0))).toBeCloseTo(49.5);

  // If fair_fight is 6.0 (exactly halfway between high_ff 4 and max_ff 8)
  // percent = ((6.0 - 4) / (8 - 4)) * (100 - 66) + 66 = 0.5 * 34 + 66 = 83
  expect(ff_to_percent(data(6.0))).toBeCloseTo(83);

  // If fair_fight is clamped to max_ff 8, it should return 100
  expect(ff_to_percent(data(8.0))).toEqual(100);
  expect(ff_to_percent(data(10.0))).toEqual(100);
});

test("ff_to_percent places an FF below 1 at the left end (#89)", () => {
  const data = (ff: number): FFDataComplete => ff_only(ff);

  // Default ranges 2, 4, 8: FF 0.5 once sat at -16.5.
  expect(ff_to_percent(data(0.5))).toEqual(0);
  expect(ff_to_percent(data(0))).toEqual(0);

  const saved_low = ffconfig.low_ff_range;
  try {
    // Low range 1 once divided by zero.
    ffconfig.low_ff_range = 1;
    expect(ff_to_percent(data(0.5))).toEqual(33);

    // Low range 0.5: FF 0.25 once sat at 49.5, right of FF 0.5 at 33.
    ffconfig.low_ff_range = 0.5;
    const at_quarter = ff_to_percent(data(0.25));
    expect(at_quarter).toEqual(ff_to_percent(data(0.5)));
    expect(at_quarter).toBeGreaterThanOrEqual(0);
    expect(at_quarter).toBeLessThanOrEqual(100);
  } finally {
    ffconfig.low_ff_range = saved_low;
  }
});

test("format_timestamp formats seconds timestamp correctly", () => {
  // Epoch: 1768192440 is 2026-01-12T04:34:00Z (but local timezone dependent)
  // Let's create a local Date and format it to check the implementation logic
  const nowSec = Date.now() / 1000;
  const d = new Date(nowSec * 1000);
  const pad = (n: number) => (n < 10 ? "0" : "") + n;
  const expected = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear() - 2000}`;

  expect(format_timestamp(nowSec)).toEqual(expected);
});

test("parse_suffix_number parses numeric suffixes correctly", () => {
  expect(parse_suffix_number("")).toBeNull();
  expect(parse_suffix_number("   ")).toBeNull();
  expect(parse_suffix_number("abc")).toBeNull();
  expect(parse_suffix_number("1.2.3")).toBeNull();

  expect(parse_suffix_number("123")).toEqual(123);
  expect(parse_suffix_number("12.5")).toEqual(12.5);
  expect(parse_suffix_number(" 456 ")).toEqual(456);

  expect(parse_suffix_number("10k")).toEqual(10000);
  expect(parse_suffix_number("1.5M")).toEqual(1500000);
  expect(parse_suffix_number("2.5 b")).toEqual(2500000000);
  expect(parse_suffix_number("1t")).toEqual(1000000000000);
  expect(parse_suffix_number("0.5k")).toEqual(500);

  expect(parse_suffix_number("10K")).toEqual(10000);
  expect(parse_suffix_number("1.5m")).toEqual(1500000);
  expect(parse_suffix_number("2.5B")).toEqual(2500000000);
  expect(parse_suffix_number("1T")).toEqual(1000000000000);

  expect(parse_suffix_number("1,000")).toEqual(1000);
  expect(parse_suffix_number("1,500k")).toEqual(1500000);
  expect(parse_suffix_number("1,000,000m")).toEqual(1000000000000);
});

test("parse_suffix_number returns null for text that is not a number", () => {
  // No digit.
  expect(parse_suffix_number(",")).toBeNull();
  expect(parse_suffix_number(",k")).toBeNull();
  expect(parse_suffix_number(".")).toBeNull();
  expect(parse_suffix_number("k")).toBeNull();
  // A comma that is not a thousands separator, such as a decimal comma.
  expect(parse_suffix_number("1,5")).toBeNull();
  expect(parse_suffix_number("1,5m")).toBeNull();
  expect(parse_suffix_number("1,0000")).toBeNull();
  expect(parse_suffix_number(",100")).toBeNull();
  expect(parse_suffix_number("100,")).toBeNull();
  expect(parse_suffix_number("1,000.5,5")).toBeNull();
  // A dot with no digit after it.
  expect(parse_suffix_number("5.")).toBeNull();
  expect(parse_suffix_number("5.k")).toBeNull();
});

test("parse_suffix_number gives the exact value of a decimal with a suffix", () => {
  expect(parse_suffix_number("8.2m")).toBe(8_200_000);
  expect(parse_suffix_number("2.99b")).toBe(2_990_000_000);
  expect(parse_suffix_number("1.23t")).toBe(1_230_000_000_000);
  expect(parse_suffix_number("0.1k")).toBe(100);
  expect(parse_suffix_number(".5k")).toBe(500);
  expect(parse_suffix_number("1,234.5k")).toBe(1_234_500);
  // More decimals than the suffix holds give the nearest number.
  expect(parse_suffix_number("1.2345k")).toBe(1234.5);
  expect(parse_suffix_number("0.1")).toBe(0.1);
});

test("format_suffix_number renders numbers with k/m/b/t suffixes", () => {
  expect(format_suffix_number(0)).toEqual("0");
  expect(format_suffix_number(999)).toEqual("999");
  expect(format_suffix_number(1000)).toEqual("1k");
  expect(format_suffix_number(700_000)).toEqual("700k");
  expect(format_suffix_number(1_500_000)).toEqual("1.5m");
  expect(format_suffix_number(2_500_000_000)).toEqual("2.5b");
  expect(format_suffix_number(1_000_000_000_000)).toEqual("1t");

  // Up to 2 decimals, rounded, trailing zeros trimmed.
  expect(format_suffix_number(2_989_885_521)).toEqual("2.99b");
  expect(format_suffix_number(1_204_000)).toEqual("1.2m");
  expect(format_suffix_number(1_999_999)).toEqual("2m");

  // A value that rounds up to 1000 of a unit takes the next unit.
  expect(format_suffix_number(999_999)).toEqual("1m");
  expect(format_suffix_number(999_995_000)).toEqual("1b");
  expect(format_suffix_number(999_995_000_000)).toEqual("1t");
  expect(format_suffix_number(999_994)).toEqual("999.99k");
  // Below 1000, the number shows as is, also when it rounds to 1000.
  expect(format_suffix_number(999.999)).toEqual("999.999");

  // Round-trips through parse_suffix_number within rounding tolerance.
  const parsed = parse_suffix_number(format_suffix_number(2_989_885_521));
  expect(parsed).toEqual(2_990_000_000);
});

test("get_source_marker returns an icon descriptor for spies and premium, and null for bss", () => {
  expect(get_source_marker("spies")).toEqual({
    icon: "spy",
    label: "Faction spy data",
  });
  expect(get_source_marker("premium")).toEqual({
    icon: "premium",
    label: "Premium data",
  });
  expect(get_source_marker("bss")).toBeNull();
});

function dist(
  stats_percentage: FFDataDistribution["stats_percentage"],
): FFDataDistribution {
  return {
    last_updated: 0,
    distribution_human: "",
    stats_percentage,
  };
}

test("get_stat_distribution_badges returns nothing when no stats are defined", () => {
  expect(get_stat_distribution_badges(dist({}))).toEqual([]);
});

test("get_stat_distribution_badges shows a lone badge on the right when there's no close 2nd", () => {
  expect(
    get_stat_distribution_badges(
      dist({ strength: 80, speed: 50, defense: 40, dexterity: 30 }),
    ),
  ).toEqual([{ stat: "strength", percent: 80, position: "right" }]);
});

test("get_stat_distribution_badges shows both badges when the 2nd is within 10 points, higher on the left", () => {
  expect(
    get_stat_distribution_badges(
      dist({ strength: 80, speed: 72, defense: 40, dexterity: 30 }),
    ),
  ).toEqual([
    { stat: "strength", percent: 80, position: "left" },
    { stat: "speed", percent: 72, position: "right" },
  ]);
});

test("get_stat_distribution_badges treats exactly 10 points apart as close", () => {
  expect(
    get_stat_distribution_badges(dist({ strength: 80, speed: 70 })),
  ).toEqual([
    { stat: "strength", percent: 80, position: "left" },
    { stat: "speed", percent: 70, position: "right" },
  ]);
});

test("get_stat_distribution_badges never shows more than 2, even if a 3rd is close to the 2nd", () => {
  const result = get_stat_distribution_badges(
    dist({ strength: 80, speed: 75, defense: 71, dexterity: 10 }),
  );
  expect(result).toHaveLength(2);
  expect(result).toEqual([
    { stat: "strength", percent: 80, position: "left" },
    { stat: "speed", percent: 75, position: "right" },
  ]);
});

test("get_stat_distribution_badges ignores undefined stats when ranking", () => {
  expect(
    get_stat_distribution_badges(
      dist({ strength: undefined, speed: 60, defense: undefined }),
    ),
  ).toEqual([{ stat: "speed", percent: 60, position: "right" }]);
});

test("format_top_stats shows the top 2 stats, highest first, rounded", () => {
  expect(
    format_top_stats(
      dist({ strength: 25.4, speed: 10, defense: 56.6, dexterity: 8 }),
      "",
    ),
  ).toEqual("57% DEF | 25% STR");
});

test("format_top_stats falls back to the server's text", () => {
  const human = { ...dist({}), distribution_human: "DEF (57%)" };
  expect(format_top_stats(human, "")).toEqual("DEF (57%)");
  // Percentages of the wrong type count as missing.
  const bad = { strength: null, speed: "40" } as unknown as { speed: number };
  expect(format_top_stats({ ...human, stats_percentage: bad }, "")).toEqual(
    "DEF (57%)",
  );
  expect(format_top_stats(dist({}), "")).toEqual("");
});

test("parse_duration_to_seconds parses compound and word-form durations", () => {
  expect(parse_duration_to_seconds("")).toBeNull();
  expect(parse_duration_to_seconds("   ")).toBeNull();
  expect(parse_duration_to_seconds("garbage")).toBeNull();

  expect(parse_duration_to_seconds("10m")).toEqual(600);
  expect(parse_duration_to_seconds("1h")).toEqual(3600);
  expect(parse_duration_to_seconds("4h2m15s")).toEqual(4 * HOUR + 2 * 60 + 15);

  expect(parse_duration_to_seconds("2 minutes")).toEqual(120);
  expect(parse_duration_to_seconds("1 hour")).toEqual(3600);
  expect(parse_duration_to_seconds("2 days")).toEqual(2 * DAY);
  expect(parse_duration_to_seconds("1 day 2 hours")).toEqual(DAY + 2 * HOUR);
  expect(parse_duration_to_seconds("1.5h")).toEqual(1.5 * HOUR);
  expect(parse_duration_to_seconds("3 wks")).toEqual(21 * DAY);
  expect(parse_duration_to_seconds("5M")).toEqual(300);
  // A bare number is seconds.
  expect(parse_duration_to_seconds("90")).toEqual(90);
});

test("parse_duration_to_seconds returns null for text that is not a duration", () => {
  // A negative duration.
  expect(parse_duration_to_seconds("-5m")).toBeNull();
  expect(parse_duration_to_seconds("--5m")).toBeNull();
  expect(parse_duration_to_seconds("1h -30m")).toBeNull();
  // Stray text, which the duration library skips.
  expect(parse_duration_to_seconds("5-m")).toBeNull();
  expect(parse_duration_to_seconds("5m m")).toBeNull();
  expect(parse_duration_to_seconds("5 parsecs")).toBeNull();
  // A bare number among units, and units below a second.
  expect(parse_duration_to_seconds("1h 30")).toBeNull();
  expect(parse_duration_to_seconds("500ms")).toBeNull();
  // Too large to be finite.
  expect(parse_duration_to_seconds(`${"9".repeat(400)}w`)).toBeNull();
});

test("format_duration_human compact and spaced forms", () => {
  expect(format_duration_human(3723, true)).toBe("1h2m3s");
  expect(format_duration_human(3723, false)).toBe("1h 2m 3s");
  expect(format_duration_human(59, true)).toBe("59s");
  expect(format_duration_human(-5, true)).toBe("0s");
});

test("format_short_age buckets seconds, minutes and hours", () => {
  expect(format_short_age(45)).toBe("45s");
  expect(format_short_age(60)).toBe("1m");
  expect(format_short_age(3599)).toBe("59m");
  expect(format_short_age(7300)).toBe("2h");
  expect(format_short_age(-3)).toBe("0s");
});
