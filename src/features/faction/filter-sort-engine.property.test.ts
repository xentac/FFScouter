// @vitest-environment jsdom
// Properties for the faction member list filter and sort engine. Each run
// builds a synthetic member list in jsdom from a generated list spec: a
// standard faction list or a Ranked War list, with any FF value, estimate,
// level, activity, status, Out Soon timer, last action, and TornTools extra
// rows. The rules come from CONTEXT.md (Native Reorder, Sort State, Out Soon
// Filter, Last Action Range Filter, TornTools Extra Rows, Active-Filter Flag,
// Sort Icon Class Detection) and from the comments in filter-sort-engine.ts.
import { fc, test } from "@fast-check/vitest";
import { OUT_SOON_THRESHOLD_SECONDS } from "@ui/faction-filter-box";
import { FactionsColDisplay } from "@utils/ffconfig";
import { afterEach, beforeEach, expect } from "vitest";
import { type KnownBug, prop_with_known_bugs } from "../../tests/known-bugs";
import {
  apply_filters_and_sort,
  is_applying,
  resolve_row_container,
  update_header_sort_indicator,
} from "./filter-sort-engine";

// ============================================================================
// The clock
// ============================================================================

// A fixed Torn Clock. The engine reads window.getCurrentTimestamp() first, as
// it does on a real Torn page, so the tests need no fake timers.
const NOW_SEC = 1_790_000_000;

beforeEach(() => {
  document.body.innerHTML = "";
  (window as unknown as Record<string, unknown>)["getCurrentTimestamp"] = () =>
    NOW_SEC * 1000;
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>)["getCurrentTimestamp"];
});

// ============================================================================
// Arbitraries
// ============================================================================

const STATUSES = [
  "okay",
  "traveling",
  "hospital",
  "jail",
  "abroad",
  "federal",
  "fallen",
] as const;
type Status = (typeof STATUSES)[number];

const TT_CLASSES = ["tt-last-action", "tt-stats-estimate"] as const;

type RowSpec = {
  id: number;
  // The rank of this row in a second, shuffled DOM order.
  shuffle_key: number;
  activity: "online" | "idle" | "offline" | "no-wrap" | "odd-label";
  status: Status;
  // Torn puts the status name on the cell itself, or on a child of it.
  status_on: "cell" | "child";
  level: number;
  // null leaves the attribute unset.
  ff: string | null;
  est: string | null;
  until: string | null;
  last_action: string | null;
  tt: (typeof TT_CLASSES)[number][];
};

type ListKind = "standard" | "war" | "war-flat";

// A text that is not a number, put on one row of some lists. String(NaN) is
// "NaN", which column-population writes if an estimate is ever NaN.
type Poison = {
  index: number;
  key: "ff" | "est";
  text: string;
};

type ListSpec = {
  kind: ListKind;
  war_class: "enemy" | "your";
  rows: RowSpec[];
  poison: Poison | null;
};

// FF values as column-population writes them: String(number), or "" for a
// player with no data. A small set of values makes ties common, so the
// player-ID tie-break is tested often.
const ff_arb = fc.oneof(
  fc.constant(null),
  fc.constant(""),
  fc.constantFrom("1", "2", "2.5", "3"),
  fc.double({ min: 1, max: 10, noNaN: true }).map(String),
);

// Battle stat estimates are whole numbers. Ties again come from a small set.
const est_arb = fc.oneof(
  fc.constant(null),
  fc.constant(""),
  fc.constantFrom("1000", "250000", "1000000"),
  fc.integer({ min: 0, max: 10 ** 11 }).map(String),
);

// TWSE's data-until: the exit time in epoch seconds, "0" for no timer, or
// missing. The offsets cross the 5-minute Out Soon threshold from both sides,
// and reach into the past. A few texts that do not parse stand in for any
// other value.
const until_arb = fc.oneof(
  fc.constant(null),
  fc.constantFrom("0", "", "soon", "NaN"),
  fc
    .integer({ min: -600, max: 1200 })
    .map((offset) => String(NOW_SEC + offset)),
  fc
    .integer({ min: -1, max: 1 })
    .map((d) => String(NOW_SEC + OUT_SOON_THRESHOLD_SECONDS + d)),
);

// TWSE's data-twse-last-action-timestamp: a past Torn Clock time, "0" for
// unknown, or missing. Ages run up to 10 days.
const last_action_arb = fc.oneof(
  fc.constant(null),
  fc.constantFrom("0", ""),
  fc
    .integer({ min: 0, max: 10 * 24 * 3600 })
    .map((age) => String(NOW_SEC - age)),
);

// One member row. Player IDs are whole numbers, made unique per list below.
// Levels are 1 to 100, as Torn shows them.
const row_arb: fc.Arbitrary<RowSpec> = fc.record({
  id: fc.integer({ min: 1, max: 4_000_000 }),
  shuffle_key: fc.integer(),
  activity: fc.constantFrom(
    "online",
    "idle",
    "offline",
    "no-wrap",
    "odd-label",
  ),
  status: fc.constantFrom(...STATUSES),
  status_on: fc.constantFrom("cell", "child"),
  level: fc.integer({ min: 1, max: 100 }),
  ff: ff_arb,
  est: est_arb,
  until: until_arb,
  last_action: last_action_arb,
  tt: fc.array(fc.constantFrom(...TT_CLASSES), { maxLength: 2 }),
});

// A whole list. At most 7 rows keeps jsdom fast at 10000 runs. One list in
// about nine gets a non-numeric value on one row: a per-row chance would put
// one in most lists.
const list_arb: fc.Arbitrary<ListSpec> = fc.record({
  kind: fc.constantFrom("standard", "war", "war-flat"),
  war_class: fc.constantFrom("enemy", "your"),
  rows: fc.uniqueArray(row_arb, { selector: (r) => r.id, maxLength: 7 }),
  poison: fc.oneof(
    { arbitrary: fc.constant(null), weight: 8 },
    {
      arbitrary: fc.record({
        index: fc.nat(),
        key: fc.constantFrom("ff" as const, "est" as const),
        text: fc.constantFrom("NaN", "abc", "-", "N/A"),
      }),
      weight: 1,
    },
  ),
});

type Filters = Parameters<typeof apply_filters_and_sort>[1];

// A Min or Max input: empty half the time, as most players leave most
// bounds empty. With every bound set, almost every row hides, and a rule
// about one filter is then masked by the others.
const bound_arb = <T>(arb: fc.Arbitrary<T>) =>
  fc.option(arb, { nil: null, freq: 2 });

// A checkbox: checked three times in four, as the Filter Box starts with
// every box checked. With random boxes, most rows hide on status alone.
const box_arb = fc.integer({ min: 0, max: 3 }).map((n) => n > 0);

const activity_arb = fc.record({
  online: box_arb,
  idle: box_arb,
  offline: box_arb,
});

const status_arb = fc.record({
  okay: box_arb,
  traveling: box_arb,
  hospital: box_arb,
  jail: box_arb,
  abroad: box_arb,
  federal: box_arb,
  fallen: box_arb,
});

// A Filter Box snapshot without its Sort State. The bounds are what the
// parsed Min/Max inputs give: null for an empty or unparseable input.
// filterEnabled is unset in faction snapshots from old code, and false when
// the Filter Box is disabled.
const filter_fields = {
  filterEnabled: fc.constantFrom(undefined, true, false),
  colDisplay: fc.constantFrom(
    FactionsColDisplay.FAIR_FIGHT,
    FactionsColDisplay.BATTLE_STATS,
    FactionsColDisplay.NONE,
  ),
  activity: activity_arb,
  status: status_arb,
  levelMin: bound_arb(fc.integer({ min: 1, max: 100 })),
  levelMax: bound_arb(fc.integer({ min: 1, max: 100 })),
  ffMin: bound_arb(fc.double({ min: 0, max: 12, noNaN: true })),
  ffMax: bound_arb(fc.double({ min: 0, max: 12, noNaN: true })),
  statsMin: bound_arb(fc.integer({ min: 0, max: 10 ** 11 })),
  statsMax: bound_arb(fc.integer({ min: 0, max: 10 ** 11 })),
  lastActionMinSec: bound_arb(fc.integer({ min: 0, max: 10 * 24 * 3600 })),
  lastActionMaxSec: bound_arb(fc.integer({ min: 0, max: 10 * 24 * 3600 })),
  outSoon: fc.boolean(),
};

// Any snapshot.
const filters_arb: fc.Arbitrary<Filters> = fc.record({
  ...filter_fields,
  sortBy: fc.constantFrom("ff-asc", "ff-desc", "none"),
});

// A snapshot with sorting on, for the sort rules.
const sorting_filters_arb: fc.Arbitrary<Filters> = fc.record({
  ...filter_fields,
  sortBy: fc.constantFrom("ff-asc", "ff-desc"),
});

// ============================================================================
// The DOM builder
// ============================================================================

// The rows with the poison applied, as they go into the DOM.
function rows_of(spec: ListSpec): RowSpec[] {
  const rows = spec.rows.map((r) => ({ ...r }));
  const { poison } = spec;
  if (poison && rows.length > 0) {
    const row = rows[poison.index % rows.length] as RowSpec;
    row[poison.key] = poison.text;
  }
  return rows;
}

function el(tag: string, className?: string): HTMLElement {
  const e = document.createElement(tag);
  if (className) e.className = className;
  return e;
}

// One row, with the markup that the engine reads (see filter-sort-engine.test.ts):
// the activity wrap, the profile link, the level cell, and the status cell.
function build_row(spec: ListSpec, row: RowSpec): HTMLElement {
  const war = spec.kind !== "standard";
  const r = el(war ? "li" : "div", war ? spec.war_class : "table-row");
  r.id = `p${row.id}`;
  if (war) r.dataset["player_id"] = String(row.id);
  if (row.ff !== null) r.dataset["ffValue"] = row.ff;
  if (row.est !== null) r.dataset["estValue"] = row.est;
  if (row.until !== null) r.dataset["until"] = row.until;
  if (row.last_action !== null)
    r.dataset["twseLastActionTimestamp"] = row.last_action;

  const member = el("div", "member");
  if (row.activity !== "no-wrap") {
    const icons = el("span", "icons");
    const wrap = el("div", "userStatusWrap___abc");
    wrap.setAttribute(
      "aria-label",
      row.activity === "odd-label"
        ? "Player status"
        : `Player ${row.id} is ${row.activity}`,
    );
    icons.appendChild(wrap);
    member.appendChild(icons);
  }
  const link = el("a");
  link.setAttribute("href", `/profiles.php?XID=${row.id}`);
  link.textContent = `Player ${row.id}`;
  member.appendChild(link);
  r.appendChild(member);

  const level = el("div", war ? "level" : "lvl");
  level.textContent = String(row.level);
  r.appendChild(level);

  const status = el("div", "status");
  if (row.status_on === "cell") {
    status.classList.add(row.status);
  } else {
    status.appendChild(el("span", row.status));
  }
  status.appendChild(document.createTextNode(row.status));
  r.appendChild(status);
  return r;
}

type Built = {
  // The element that apply_filters_and_sort takes.
  list: HTMLElement;
  // The element that holds the rows.
  container: HTMLElement;
};

// Builds the list into the document, with the rows in the given order:
// - standard: .members-list > .table-body > .table-row
// - war: .enemy-faction > ul.members-list > li.enemy|li.your
// - war-flat: ul.enemy-faction > li.enemy|li.your
// TornTools extra rows follow their player row as siblings.
function build_list(spec: ListSpec, rows: RowSpec[]): Built {
  let list: HTMLElement;
  let container: HTMLElement;
  if (spec.kind === "standard") {
    list = el("div", "members-list");
    container = el("div", "table-body");
    list.appendChild(container);
  } else if (spec.kind === "war") {
    list = el("div", "enemy-faction");
    container = el("ul", "members-list");
    list.appendChild(container);
  } else {
    list = el("ul", "enemy-faction");
    container = list;
  }
  for (const row of rows) {
    container.appendChild(build_row(spec, row));
    for (const tt of row.tt) container.appendChild(el("div", tt));
  }
  document.body.appendChild(list);
  return { list, container };
}

function is_row(e: Element): boolean {
  return (
    e.classList.contains("table-row") ||
    e.classList.contains("enemy") ||
    e.classList.contains("your")
  );
}

function player_rows(b: Built): HTMLElement[] {
  return Array.from(b.container.children).filter(is_row) as HTMLElement[];
}

const order_of = (b: Built) => player_rows(b).map((r) => r.id);

const hidden = (e: Element) => e.hasAttribute("data-ffscouter-hidden");

function hidden_by_id(b: Built): Map<string, boolean> {
  return new Map(player_rows(b).map((r) => [r.id, hidden(r)]));
}

function row_spec_by_dom_id(rows: RowSpec[]): Map<string, RowSpec> {
  return new Map(rows.map((r) => [`p${r.id}`, r]));
}

// The row's sort key as the active Column Display Mode picks it.
function sort_text(row: RowSpec, filters: Filters): string | null {
  return filters.colDisplay === FactionsColDisplay.BATTLE_STATS
    ? row.est
    : row.ff;
}

// ============================================================================
// Known bugs
// ============================================================================

type ListCase = [ListSpec, Filters];

// The bug owns the lists that sort while one row's sort value is not empty
// and is not a number.
const NAN_SORT_ISSUE = "https://github.com/xentac/FFScouter/issues/97";

function has_nan_sort_value(spec: ListSpec, filters: Filters): boolean {
  if (filters.sortBy === "none") return false;
  return rows_of(spec).some((row) => {
    const text = sort_text(row, filters);
    return !!text && Number.isNaN(Number.parseFloat(text));
  });
}

function nan_sort_bug(example: ListCase): KnownBug<ListCase> {
  return {
    issue: NAN_SORT_ISSUE,
    example,
    applies: has_nan_sort_value,
  };
}

const FF_ASC: Filters = {
  sortBy: "ff-asc",
  colDisplay: FactionsColDisplay.FAIR_FIGHT,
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
  levelMin: null,
  levelMax: null,
  ffMin: null,
  ffMax: null,
};

function simple_row(id: number, ff: string | null, shuffle_key = 0): RowSpec {
  return {
    id,
    shuffle_key,
    activity: "online",
    status: "okay",
    status_on: "cell",
    level: 1,
    ff,
    est: null,
    until: null,
    last_action: null,
    tt: [],
  };
}

function simple_list(rows: RowSpec[]): ListSpec {
  return { kind: "war", war_class: "enemy", rows, poison: null };
}

// ============================================================================
// Properties: rows are moved, never lost
// ============================================================================

// Rule: the engine only hides rows and reorders them. It never removes,
// adds, or duplicates a row or a TornTools extra row, and it returns true
// exactly when the order of the rows changed.
// Source: CONTEXT.md "Native Reorder" and "Torn Row Reordering" (rows only
// move), and the engine's header comment "Returns whether any rows were
// moved".
test.prop([list_arb, filters_arb])(
  "rows are only reordered or hidden, never lost or duplicated",
  (spec, filters) => {
    const b = build_list(spec, rows_of(spec));
    const before = Array.from(b.container.children);
    const order_before = order_of(b);

    const moved = apply_filters_and_sort(b.list, filters);

    const after = Array.from(b.container.children);
    expect(after).toHaveLength(before.length);
    expect(new Set(after)).toEqual(new Set(before));
    expect(moved).toBe(order_of(b).join() !== order_before.join());
  },
);

// Rule: a TornTools extra row stays directly after its own player row (with
// only other extra rows between), and it is hidden exactly when that row is.
// Source: CONTEXT.md "TornTools Extra Rows": the sort path re-attaches them
// after each player row; hide_row and show_row toggle them with the row.
test.prop([list_arb, filters_arb])(
  "TornTools extra rows stay after their player row and share its hidden state",
  (spec, filters) => {
    const b = build_list(spec, rows_of(spec));
    // Each extra row's owner is the nearest player row before it.
    const owner_of = () => {
      const owners = new Map<Element, Element | null>();
      let owner: Element | null = null;
      for (const child of Array.from(b.container.children)) {
        if (is_row(child)) owner = child;
        else owners.set(child, owner);
      }
      return owners;
    };
    const owners_before = owner_of();

    apply_filters_and_sort(b.list, filters);

    const owners_after = owner_of();
    for (const [tt, owner] of owners_before) {
      expect(owners_after.get(tt)).toBe(owner);
      expect(hidden(tt)).toBe(owner ? hidden(owner) : false);
    }
  },
);

// Rule: the row container holds every player row, in each list shape.
// Source: resolve_row_container's comment, "supports standard lists and
// Ranked War lists".
test.prop([list_arb])("the resolved row container holds every row", (spec) => {
  const b = build_list(spec, rows_of(spec));
  const container = resolve_row_container(b.list);
  for (const row of b.list.querySelectorAll(".table-row, .enemy, .your")) {
    expect(row.parentElement).toBe(container);
  }
});

// ============================================================================
// Properties: sorting
// ============================================================================

// Rule: the sorted order does not depend on the order the rows start in.
// Torn's own reorder by war score must not reshuffle rows.
// Source: CONTEXT.md "Native Reorder": "Rows tied on the sort value are
// ordered by player ID so a Native Reorder can't reshuffle them".
// Known bug: a non-numeric sort value (see nan_sort_bug).
prop_with_known_bugs(
  [list_arb, sorting_filters_arb],
  [
    nan_sort_bug([
      simple_list([
        simple_row(1, "1", 0),
        simple_row(4, "", 0),
        simple_row(2, "2", 0),
        simple_row(3, "NaN", -1),
      ]),
      FF_ASC,
    ]),
  ],
)("the sorted order does not depend on the starting order", (spec, filters) => {
  const rows = rows_of(spec);
  const a = build_list(spec, rows);
  const shuffled = [...rows].sort((x, y) => x.shuffle_key - y.shuffle_key);
  const b = build_list(spec, shuffled);

  apply_filters_and_sort(a.list, filters);
  apply_filters_and_sort(b.list, filters);

  expect(order_of(b)).toEqual(order_of(a));
});

// Rule: rows with values are in the direction of the Sort State, and rows
// with equal values, or with no value at all, are in player-ID order.
// Precondition: the rule does not say where rows with no value go relative
// to rows with a value, so only pairs of the same kind are checked.
// Source: CONTEXT.md "Sort State" and "Native Reorder", and the engine's
// comment "Ties are broken by player ID".
// Known bug: a non-numeric sort value (see nan_sort_bug).
prop_with_known_bugs(
  [list_arb, sorting_filters_arb],
  [
    nan_sort_bug([
      simple_list([
        simple_row(1, null),
        simple_row(2, "1"),
        simple_row(3, "1"),
        simple_row(5, "NaN"),
        simple_row(4, "2"),
        simple_row(6, "1"),
        simple_row(7, null),
      ]),
      FF_ASC,
    ]),
  ],
)(
  "rows are in sort direction, with ties in player-ID order",
  (spec, filters) => {
    const rows = rows_of(spec);
    const b = build_list(spec, rows);
    apply_filters_and_sort(b.list, filters);

    const by_id = row_spec_by_dom_id(rows);
    const sorted = order_of(b).map((id) => by_id.get(id) as RowSpec);
    const keyed = sorted.map((row) => {
      const text = sort_text(row, filters);
      return { id: row.id, value: text ? Number.parseFloat(text) : null };
    });
    for (let i = 0; i < keyed.length; i++) {
      for (let j = i + 1; j < keyed.length; j++) {
        const x = keyed[i] as { id: number; value: number | null };
        const y = keyed[j] as { id: number; value: number | null };
        // A value that is not a number is neither kind: the rule says
        // nothing about where it goes. The known bug is about the rows
        // around it.
        if (Number.isNaN(x.value) || Number.isNaN(y.value)) continue;
        if (x.value === null && y.value === null) {
          expect(x.id).toBeLessThan(y.id);
        } else if (x.value !== null && y.value !== null) {
          if (x.value === y.value) {
            expect(x.id).toBeLessThan(y.id);
          } else if (filters.sortBy === "ff-asc") {
            expect(x.value).toBeLessThan(y.value);
          } else {
            expect(x.value).toBeGreaterThan(y.value);
          }
        }
      }
    }
  },
);

// Rule: a second call with the same filters changes nothing. It makes no
// childList mutation, returns false, keeps the order and the hidden rows,
// and the list is no longer marked as applying.
// Source: the engine's comment "a re-sort triggered by our own reorder ...
// makes no further mutations and can't loop", and the re-entrancy guard
// comment on isApplying.
// Known bug: a non-numeric sort value (see nan_sort_bug).
prop_with_known_bugs(
  [list_arb, filters_arb],
  [
    nan_sort_bug([
      simple_list([
        simple_row(1, "1.5"),
        simple_row(2, "1"),
        simple_row(3, "NaN"),
        simple_row(4, "1"),
      ]),
      FF_ASC,
    ]),
  ],
)("a second call with the same filters changes nothing", (spec, filters) => {
  const b = build_list(spec, rows_of(spec));
  apply_filters_and_sort(b.list, filters);
  expect(is_applying(b.list)).toBe(false);
  const html = b.list.outerHTML;

  const observer = new MutationObserver(() => {});
  observer.observe(b.list, { childList: true, subtree: true });
  const moved = apply_filters_and_sort(b.list, filters);
  const records = observer.takeRecords();
  observer.disconnect();

  expect(moved).toBe(false);
  expect(records).toEqual([]);
  expect(b.list.outerHTML).toBe(html);
  expect(is_applying(b.list)).toBe(false);
});

// Rule: with Sort State "none", the engine leaves Torn's order alone and
// reports no move.
// Source: CONTEXT.md "Sort State": "none" means "Torn's native sort is
// uninterrupted".
test.prop([list_arb, filters_arb])(
  "sort none never moves a row",
  (spec, filters) => {
    const b = build_list(spec, rows_of(spec));
    const before = Array.from(b.container.children);

    const moved = apply_filters_and_sort(b.list, {
      ...filters,
      sortBy: "none",
    });

    expect(moved).toBe(false);
    expect(Array.from(b.container.children)).toEqual(before);
  },
);

// Rule: data-ffscouter-active-filter is set exactly when FFScouter sorts by
// FF/Est. The range filters do not count.
// Source: CONTEXT.md "Active-Filter Flag": "Do not fix this to account for
// range filters".
test.prop([list_arb, filters_arb])(
  "the active-filter flag is set exactly when FFScouter sorts",
  (spec, filters) => {
    const b = build_list(spec, rows_of(spec));
    apply_filters_and_sort(b.list, filters);
    expect(b.container.getAttribute("data-ffscouter-active-filter")).toBe(
      filters.sortBy === "none" ? null : "true",
    );
  },
);

// ============================================================================
// Properties: filtering
// ============================================================================

// Rule: a disabled Filter Box hides nothing, and the list still sorts as it
// does with the Filter Box enabled.
// Source: CONTEXT.md "Filter Box" and ADR 0009: disabled forces
// filterEnabled: false in every snapshot, and the FF/Est sort still works.
test.prop([list_arb, filters_arb])(
  "a disabled Filter Box shows every row and still sorts",
  (spec, filters) => {
    const rows = rows_of(spec);
    const toggled = build_list(spec, rows);
    // A call with filters on first, so some rows start hidden.
    apply_filters_and_sort(toggled.list, { ...filters, filterEnabled: true });
    apply_filters_and_sort(toggled.list, { ...filters, filterEnabled: false });
    expect(
      toggled.list.querySelectorAll("[data-ffscouter-hidden]"),
    ).toHaveLength(0);

    // From the same start, the order is the same with the box off or on.
    const off = build_list(spec, rows);
    const on = build_list(spec, rows);
    apply_filters_and_sort(off.list, { ...filters, filterEnabled: false });
    apply_filters_and_sort(on.list, { ...filters, filterEnabled: true });
    expect(order_of(off)).toEqual(order_of(on));
  },
);

// How to loosen a filter: check more boxes, lower a Min, raise a Max, or
// clear a bound. A group with every box unchecked shows everything (the
// all-unchecked guard), so a box is added only to a group that already has
// one checked. In the status group, Out Soon counts as a box.
const loosen_arb = fc.record({
  activity: activity_arb,
  status: status_arb,
  outSoon: fc.boolean(),
  clear: fc.record({
    levelMin: fc.boolean(),
    levelMax: fc.boolean(),
    ffMin: fc.boolean(),
    ffMax: fc.boolean(),
    statsMin: fc.boolean(),
    statsMax: fc.boolean(),
    lastActionMinSec: fc.boolean(),
    lastActionMaxSec: fc.boolean(),
  }),
  // How far each bound moves, as a share of that range's span, so a small
  // move lands near the row values of every range.
  by: fc.double({ min: 0, max: 1, noNaN: true }),
});

// The span of each range's values, for the loosen step.
const SPAN = {
  level: 100,
  ff: 12,
  stats: 10 ** 11,
  lastAction: 10 * 24 * 3600,
};

type Loosen = typeof loosen_arb extends fc.Arbitrary<infer T> ? T : never;

function or_group<T extends Record<string, boolean>>(a: T, b: T): T {
  if (!Object.values(a).some(Boolean)) return a;
  return Object.fromEntries(
    Object.entries(a).map(([k, v]) => [k, v || (b[k] as boolean)]),
  ) as T;
}

function loosen(f: Filters, l: Loosen): Filters {
  const status_group = { ...f.status, outSoon: !!f.outSoon };
  const looser_status = or_group(status_group, {
    ...l.status,
    outSoon: l.outSoon,
  });
  const { outSoon, ...status } = looser_status;
  type Bound = number | null | undefined;
  const lower = (v: Bound, clear: boolean, span: number) =>
    clear || v === null || v === undefined ? null : v - l.by * span;
  const raise = (v: Bound, clear: boolean, span: number) =>
    clear || v === null || v === undefined ? null : v + l.by * span;
  const c = l.clear;
  return {
    ...f,
    activity: or_group(f.activity, l.activity),
    status,
    outSoon,
    levelMin: lower(f.levelMin, c.levelMin, SPAN.level),
    levelMax: raise(f.levelMax, c.levelMax, SPAN.level),
    ffMin: lower(f.ffMin, c.ffMin, SPAN.ff),
    ffMax: raise(f.ffMax, c.ffMax, SPAN.ff),
    statsMin: lower(f.statsMin, c.statsMin, SPAN.stats),
    statsMax: raise(f.statsMax, c.statsMax, SPAN.stats),
    lastActionMinSec: lower(
      f.lastActionMinSec,
      c.lastActionMinSec,
      SPAN.lastAction,
    ),
    lastActionMaxSec: raise(
      f.lastActionMaxSec,
      c.lastActionMaxSec,
      SPAN.lastAction,
    ),
  };
}

// Rule: a looser filter never hides a row that the stricter filter shows.
// Each range is "Min <= value <= Max", each checkbox adds the rows of its
// state, and Out Soon is a widening term on the status filter.
// Source: CONTEXT.md "Last Action Range Filter" ("the same direction as the
// Level/FF/Stats ranges") and "Out Soon Filter" ("a widening term on the
// status filter, never a restriction").
test.prop([list_arb, filters_arb, loosen_arb])(
  "a looser filter never hides a row that a stricter one shows",
  (spec, filters, l) => {
    const b = build_list(spec, rows_of(spec));
    apply_filters_and_sort(b.list, filters);
    const strict = hidden_by_id(b);
    apply_filters_and_sort(b.list, loosen(filters, l));
    const loose = hidden_by_id(b);
    for (const [id, was_hidden] of strict) {
      if (!was_hidden)
        expect({ id, hidden: loose.get(id) }).toEqual({
          id,
          hidden: false,
        });
    }
  },
);

const other_bounds_arb = fc.record({
  ffMin: bound_arb(fc.double({ min: 0, max: 12, noNaN: true })),
  ffMax: bound_arb(fc.double({ min: 0, max: 12, noNaN: true })),
  statsMin: bound_arb(fc.integer({ min: 0, max: 10 ** 11 })),
  statsMax: bound_arb(fc.integer({ min: 0, max: 10 ** 11 })),
  lastActionMinSec: bound_arb(fc.integer({ min: 0, max: 10 * 24 * 3600 })),
  lastActionMaxSec: bound_arb(fc.integer({ min: 0, max: 10 * 24 * 3600 })),
});

// Rule: a row with no FF, no estimate, or no last action passes that range
// filter. Changing that range's bounds never changes whether the row hides.
// "No data" is a missing or empty attribute ("" is what column-population
// writes for a player with no data), and "0" for the last action.
// Source: CONTEXT.md "Last Action Range Filter": "A row whose own
// last-action value is the 0 sentinel ... always passes this filter, the
// same graceful fallback already used for rows missing FF/Stats data".
test.prop([list_arb, filters_arb, other_bounds_arb])(
  "a row with no data for a range is never hidden by that range",
  (spec, filters, other) => {
    const rows = rows_of(spec);
    const by_id = row_spec_by_dom_id(rows);
    const b = build_list(spec, rows);
    apply_filters_and_sort(b.list, filters);
    const base = hidden_by_id(b);

    const ranges = [
      {
        keys: ["ffMin", "ffMax"] as const,
        no_data: (r: RowSpec) => !r.ff,
      },
      {
        keys: ["statsMin", "statsMax"] as const,
        no_data: (r: RowSpec) => !r.est,
      },
      {
        keys: ["lastActionMinSec", "lastActionMaxSec"] as const,
        no_data: (r: RowSpec) => !r.last_action || r.last_action === "0",
      },
    ];
    for (const { keys, no_data } of ranges) {
      const changed: Filters = {
        ...filters,
        [keys[0]]: other[keys[0]],
        [keys[1]]: other[keys[1]],
      };
      apply_filters_and_sort(b.list, changed);
      for (const [id, now_hidden] of hidden_by_id(b)) {
        if (no_data(by_id.get(id) as RowSpec)) {
          expect({ id, range: keys[0], hidden: now_hidden }).toEqual({
            id,
            range: keys[0],
            hidden: base.get(id),
          });
        }
      }
    }
  },
);

// The neutral filters: every activity, no bounds, the Filter Box on.
const ONLY_OUT_SOON: Omit<Filters, "sortBy" | "colDisplay"> = {
  filterEnabled: true,
  activity: { online: true, idle: true, offline: true },
  status: {
    okay: false,
    traveling: false,
    hospital: false,
    jail: false,
    abroad: false,
    federal: false,
    fallen: false,
  },
  outSoon: true,
  levelMin: null,
  levelMax: null,
  ffMin: null,
  ffMax: null,
};

// Rule: with every status unchecked and Out Soon checked, a row shows exactly
// when its own status is hospital or jail and its known exit time is within
// the threshold (a past exit time counts). An unknown exit time (missing, 0,
// or unparseable) is never admitted, and data-until alone is never enough.
// Source: CONTEXT.md "Out Soon Filter" and the Out Soon comment in the engine.
test.prop([list_arb, fc.constantFrom("ff-asc", "ff-desc", "none" as const)])(
  "Out Soon alone shows exactly the hospital and jail rows that leave soon",
  (spec, sortBy) => {
    const rows = rows_of(spec);
    const by_id = row_spec_by_dom_id(rows);
    const b = build_list(spec, rows);
    apply_filters_and_sort(b.list, {
      ...ONLY_OUT_SOON,
      sortBy,
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
    });
    for (const [id, is_hidden] of hidden_by_id(b)) {
      const row = by_id.get(id) as RowSpec;
      const known = row.until !== null && /^\d+$/.test(row.until);
      const until = known ? Number(row.until) : 0;
      const soon =
        (row.status === "hospital" || row.status === "jail") &&
        until !== 0 &&
        until - NOW_SEC <= OUT_SOON_THRESHOLD_SECONDS;
      expect({ id, shown: !is_hidden }).toEqual({ id, shown: soon });
    }
  },
);

// ============================================================================
// Properties: the re-entrancy guard
// ============================================================================

// Rule: while a call runs on a list, that list reports is_applying, and a
// nested call on it does nothing and returns false. Another list is not
// marked. After the call, the list is not marked.
// Source: the comment on isApplying, "Per-list re-entrancy guard to prevent
// layout loop on DOM mutation sorting".
test.prop([list_arb, list_arb, filters_arb])(
  "a nested call on the same list is ignored, and only that list is marked",
  (spec, other_spec, filters) => {
    const b = build_list(spec, rows_of(spec));
    const other = build_list(other_spec, rows_of(other_spec));
    const seen: { self: boolean; other: boolean; nested: boolean }[] = [];
    const html_before_nested: string[] = [];
    // The engine always writes the Active-Filter Flag on the row container,
    // so hooking those two calls runs code in the middle of every call.
    // A broken guard would recurse through the hook, so the hook runs once
    // per depth only.
    let depth = 0;
    const hook = () => {
      if (depth > 0) return;
      depth++;
      html_before_nested.push(b.list.outerHTML);
      const nested = apply_filters_and_sort(b.list, {
        ...filters,
        sortBy: filters.sortBy === "ff-asc" ? "ff-desc" : "ff-asc",
        filterEnabled: false,
      });
      seen.push({
        self: is_applying(b.list),
        other: is_applying(other.list),
        nested,
      });
      depth--;
      expect(b.list.outerHTML).toBe(html_before_nested.at(-1));
    };
    const set = b.container.setAttribute.bind(b.container);
    const remove = b.container.removeAttribute.bind(b.container);
    b.container.setAttribute = (name: string, value: string) => {
      hook();
      set(name, value);
    };
    b.container.removeAttribute = (name: string) => {
      hook();
      remove(name);
    };

    apply_filters_and_sort(b.list, filters);

    expect(seen).toEqual([{ self: true, other: false, nested: false }]);
    expect(is_applying(b.list)).toBe(false);
  },
);

// ============================================================================
// Properties: the header sort indicator
// ============================================================================

// Torn Sort Classes: the hashed class sets that detect_sort_icon_classes
// knows, copied from SORT_ICON_CLASS_SETS in src/utils/dom.ts.
const SORT_CLASS_SETS = [
  {
    sortIcon: "sortIcon___wbOOi",
    activeIcon: "activeIcon___wmLLe",
    desc: "desc___wkA0A",
    asc: "asc___y_atw",
  },
  {
    sortIcon: "sortIcon___LNQ9D",
    activeIcon: "activeIcon___SwNJj",
    desc: "desc___ZvHWf",
    asc: "asc___YAXFZ",
  },
  {
    sortIcon: "sortIcon___pMyNX",
    activeIcon: "activeIcon___dw8TK",
    desc: "desc___TLpPc",
    asc: "asc___Q3bz5",
  },
] as const;

type SortBy = "ff-asc" | "ff-desc" | "none";

// A list's header: our .ffscouter-header next to a Torn header cell with a
// native sort icon from one of the class sets, or no native icon at all.
// A second list, earlier in the document, uses a different class set, as a
// War List and a standard list can be on one page.
const header_case_arb = fc.record({
  set: fc.option(fc.integer({ min: 0, max: 2 }), { nil: null }),
  other_offset: fc.integer({ min: 1, max: 2 }),
  calls: fc.array(fc.constantFrom<SortBy>("ff-asc", "ff-desc", "none"), {
    minLength: 1,
    maxLength: 6,
  }),
});

function build_header_list(set: number | null): {
  list: HTMLElement;
  header: HTMLElement;
} {
  const list = el("div");
  const titles = el("div", "table-header");
  if (set !== null) {
    const native = el("div", "tab___abc");
    native.appendChild(el("div", SORT_CLASS_SETS[set]?.sortIcon));
    titles.appendChild(native);
  }
  const header = el("div", "level ffscouter-header");
  titles.appendChild(header);
  list.appendChild(titles);
  document.body.appendChild(list);
  return { list, header };
}

// Rule: after any sequence of calls, the header shows only the last Sort
// State: data-ffscouter-sort is "asc" or "desc", or absent for "none"; there
// is at most one FFScouter sort icon; the icon has this list's own Torn Sort
// Classes, with exactly the one direction class of the last call; "none"
// removes the icon.
// Source: CONTEXT.md "Sort State", "Torn Sort Classes", and "Sort Icon Class
// Detection" (classes are scoped to the list being updated), and the
// comment "data attribute drives the :has() CSS rule".
test.prop([header_case_arb])(
  "the header sort indicator shows only the last sort, with this list's classes",
  ({ set, other_offset, calls }) => {
    const other_set = ((set ?? 0) + other_offset) % 3;
    build_header_list(other_set);
    const { list, header } = build_header_list(set);
    const own = set === null ? null : (SORT_CLASS_SETS[set] ?? null);
    const foreign = SORT_CLASS_SETS[
      other_set
    ] as (typeof SORT_CLASS_SETS)[number];

    for (const sortBy of calls) {
      update_header_sort_indicator(list, sortBy);

      const icons = header.querySelectorAll(".ffscouter-sort-icon");
      if (sortBy === "none") {
        expect(header.hasAttribute("data-ffscouter-sort")).toBe(false);
        expect(icons).toHaveLength(0);
        continue;
      }
      const dir = sortBy === "ff-asc" ? "asc" : "desc";
      expect(header.getAttribute("data-ffscouter-sort")).toBe(dir);
      if (own === null) {
        expect(icons).toHaveLength(0);
        continue;
      }
      expect(icons).toHaveLength(1);
      const icon = icons[0] as Element;
      expect(icon.classList.contains(own.sortIcon)).toBe(true);
      expect(icon.classList.contains(own[dir])).toBe(true);
      expect(icon.classList.contains(own[dir === "asc" ? "desc" : "asc"])).toBe(
        false,
      );
      for (const c of Object.values(foreign)) {
        expect(icon.classList.contains(c)).toBe(false);
      }
    }
  },
);
