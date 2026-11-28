// @vitest-environment jsdom
// Properties for the page parsers in dom.ts. They read player IDs, URL
// parameters, and class names from Torn's page. Torn can change its page at
// any time, so each parser must give a valid value or null for any input.
import { fc, test } from "@fast-check/vitest";
import { afterAll, afterEach, beforeAll, describe, expect, vi } from "vitest";
import { prop_with_known_bugs } from "../tests/known-bugs";
import {
  detect_sort_icon_classes,
  extract_id_from_url,
  get_activity_status,
  get_attack_url,
  get_player_id_in_element,
  getHashParameters,
  torn_page,
} from "./dom";

// get_activity_status logs each unknown label once. Random labels would
// flood the output, so the console is quiet in this file.
beforeAll(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterAll(() => {
  vi.restoreAllMocks();
});
afterEach(() => {
  document.body.replaceChildren();
});

// A player ID read from the page is a positive integer or null. Source: the
// PlayerId type, and the ticket rule that a page parser is total. A number
// above 2^53 cannot name the player it was read from, so it is not valid.
function is_player_id_or_null(id: unknown): boolean {
  return id === null || (Number.isSafeInteger(id) && (id as number) > 0);
}

// ============================================================================
// Arbitraries
// ============================================================================

// Real Torn player IDs are positive and far below 2^31.
const player_id_arb = fc.integer({ min: 1, max: 2 ** 31 - 1 });

// Torn page names, as torn_page callers pass them. "faction" and "factions"
// are both here, so a prefix match between two names would show.
const page_name_arb = fc.constantFrom(
  "profiles",
  "page",
  "factions",
  "faction",
  "loader",
  "bounties",
  "forums",
  "item",
);

// The value of an ID parameter. Mostly a real ID, plus the values that a
// changed page or a hand-typed URL can hold: 0, a negative number, digits
// with text after them, leading space, an empty value, and any text.
const id_value_arb = fc.oneof(
  { weight: 12, arbitrary: player_id_arb.map(String) },
  { weight: 1, arbitrary: fc.constant("0") },
  { weight: 1, arbitrary: player_id_arb.map((n) => `-${n}`) },
  { weight: 1, arbitrary: player_id_arb.map((n) => `${n}abc`) },
  { weight: 1, arbitrary: player_id_arb.map((n) => ` ${n}`) },
  { weight: 1, arbitrary: fc.constant("") },
  { weight: 1, arbitrary: fc.string() },
);

// Parameter names on Torn links. XID and user2ID carry a player ID for
// extract_id_from_url. XID and userId carry one for get_player_id_in_element.
// The others are on Torn links too, but never name the player: ID is a
// faction, NID a company, userID a badge link, sid and step pick the page.
const param_name_arb = fc.constantFrom(
  "XID",
  "user2ID",
  "userId",
  "userID",
  "NID",
  "ID",
  "sid",
  "step",
);

// Parameter names that never carry the player ID of a profile link for
// get_player_id_in_element. Source: CONTEXT.md, "NID=/userID= (never
// matched)" in the status-click scope rules, and user2ID, which is a
// cross-check signal only.
const non_player_param_arb = fc.constantFrom(
  "user2ID",
  "userID",
  "NID",
  "ID",
  "sid",
  "step",
);

const param_arb = fc.record({ name: param_name_arb, value: id_value_arb });

function torn_url(
  page: string,
  params: { name: string; value: string }[],
  hash = "",
): string {
  const search = new URLSearchParams();
  for (const p of params) search.append(p.name, p.value);
  return `https://www.torn.com/${page}.php?${search.toString()}${hash}`;
}

// A URL as the script reads it: mostly an absolute Torn URL with random
// parameters, and a small share of text that is not an absolute URL, such
// as a relative link or any string.
const url_arb = fc.oneof(
  {
    weight: 14,
    arbitrary: fc
      .record({
        page: page_name_arb,
        params: fc.array(param_arb, { maxLength: 4 }),
      })
      .map(({ page, params }) => torn_url(page, params)),
  },
  {
    weight: 1,
    arbitrary: fc
      .record({ page: page_name_arb, id: player_id_arb })
      .map(({ page, id }) => `/${page}.php?XID=${id}`),
  },
  { weight: 1, arbitrary: fc.string() },
);

// The first non-empty ID parameter that extract_id_from_url reads: XID, then
// user2ID. Used only to say which inputs a known bug owns.
function first_id_value(url: string): string | null {
  const search = new URL(url).searchParams;
  for (const name of ["XID", "user2ID"]) {
    const v = search.get(name);
    if (v) return v;
  }
  return null;
}

// ============================================================================
// extract_id_from_url and get_attack_url
// ============================================================================

describe("extract_id_from_url", () => {
  // Rule: for any text, extract_id_from_url gives a positive integer or
  // null, and never throws. Source: the PlayerId | null return type, and the
  // ticket rule that page parsers are total.
  prop_with_known_bugs(
    [url_arb],
    [
      {
        // Owns: text that is not an absolute URL. new URL throws on it.
        issue: "https://github.com/xentac/FFScouter/issues/99",
        example: [""],
        applies: (url) => !URL.canParse(url),
      },
      {
        // Owns: an absolute URL whose first non-empty XID or user2ID value
        // does not start with a positive integer, such as "abc", "0", or
        // "-1". Number.parseInt gives NaN, 0, or a negative number for it.
        issue: "https://github.com/xentac/FFScouter/issues/100",
        example: ["https://www.torn.com/profiles.php?XID=0"],
        applies: (url) => {
          if (!URL.canParse(url)) return false;
          const v = first_id_value(url);
          if (v === null) return false;
          const n = Number.parseInt(v, 10);
          return !(Number.isSafeInteger(n) && n > 0);
        },
      },
    ],
  )("any text gives a positive integer or null", (url) => {
    expect(is_player_id_or_null(extract_id_from_url(url))).toBe(true);
  });

  // Rule: the attack URL for a player reads back as that player, and it is
  // the attack page that the attack feature looks for. Source: the names of
  // get_attack_url and extract_id_from_url, and the torn_page("page",
  // { sid: "attack" }) check in src/features/attack/index.ts.
  test.prop([player_id_arb])(
    "the attack URL for a player reads back as that player",
    (id) => {
      const url = get_attack_url(id);
      expect(extract_id_from_url(url)).toBe(id);
      with_location(url, () => {
        expect(torn_page("page", { sid: "attack" })).toBe(true);
      });
    },
  );

  // Rule: a profile link reads back as its player, whatever other
  // parameters are on the link and in what order. Source: the function name.
  // XID and user2ID are the two parameters that name the player; the
  // others never do.
  test.prop([
    fc.record({
      id: player_id_arb,
      name: fc.constantFrom("XID", "user2ID"),
      page: page_name_arb,
      before: fc.array(
        fc.record({ name: non_player_param_arb, value: id_value_arb }),
        { maxLength: 3 },
      ),
      after: fc.array(
        fc.record({ name: non_player_param_arb, value: id_value_arb }),
        { maxLength: 3 },
      ),
    }),
  ])(
    "a link with one player ID parameter reads back as that player",
    ({ id, name, page, before, after }) => {
      // user2ID is in the non-player names, because get_player_id_in_element
      // does not read it. Here it would be a second ID, so drop it.
      const others = (ps: { name: string; value: string }[]) =>
        ps.filter((p) => p.name !== "user2ID");
      const url = torn_url(page, [
        ...others(before),
        { name, value: String(id) },
        ...others(after),
      ]);
      expect(extract_id_from_url(url)).toBe(id);
    },
  );
});

// ============================================================================
// get_player_id_in_element
// ============================================================================

// Where an anchor sits relative to the element that the script reads.
// "ancestor" wraps the element from two levels up, "parent" is its direct
// parent, "self" is the element itself, and "child" is inside it.
type Place = "ancestor" | "parent" | "self" | "child";

type AnchorSpec = {
  name: string;
  value: string;
  page: string;
};

type ElementSpec = {
  ancestor: AnchorSpec | null;
  parent: AnchorSpec | null;
  self: AnchorSpec | null;
  children: AnchorSpec[];
  siblings: AnchorSpec[];
};

// One link on the page. The href has one parameter, built in the same way
// Torn builds its links.
const anchor_arb: fc.Arbitrary<AnchorSpec> = fc.record({
  name: param_name_arb,
  value: id_value_arb,
  page: page_name_arb,
});

// A link whose one parameter never names the player.
const non_player_anchor_arb: fc.Arbitrary<AnchorSpec> = fc.record({
  name: non_player_param_arb,
  value: id_value_arb,
  page: page_name_arb,
});

// A row of Torn markup around the element: any of its four in-scope places
// can hold a link, and its siblings can hold links to other players.
const element_spec_arb: fc.Arbitrary<ElementSpec> = fc.record({
  ancestor: fc.option(anchor_arb),
  parent: fc.option(anchor_arb),
  self: fc.option(anchor_arb),
  children: fc.array(anchor_arb, { maxLength: 3 }),
  siblings: fc.array(anchor_arb, { maxLength: 3 }),
});

// Links on sibling rows name other players. Their IDs move up by this much,
// so an ID read from a sibling never equals an ID in scope.
const SIBLING_ID_OFFSET = 3_000_000_000;

function make_anchor(spec: AnchorSpec, offset = 0): HTMLAnchorElement {
  const a = document.createElement("a");
  const value = spec.value.replace(/\d+/g, (d) => String(Number(d) + offset));
  a.href = torn_url(spec.page, [{ name: spec.name, value }]);
  a.textContent = "link";
  return a;
}

function wrap(el: HTMLElement, spec: AnchorSpec | null): HTMLElement {
  const outer = spec ? make_anchor(spec) : document.createElement("div");
  outer.appendChild(el);
  return outer;
}

// Nested links are not valid HTML, and the parser never builds them, so a
// row has at most one link on the path from the row down to the element's
// children. This keeps the link at `keep` when it is given, else the
// innermost link around the element, and drops the links nested with it.
function without_nested_links(
  spec: ElementSpec,
  keep: Place | null = null,
): ElementSpec {
  const none = { ancestor: null, parent: null, self: null };
  if (keep === "child") return { ...spec, ...none };
  const around = (["self", "parent", "ancestor"] as const).filter(
    (p) => spec[p] !== null,
  );
  const pick = keep ?? around[0];
  if (pick === undefined) return spec;
  return { ...spec, ...none, [pick]: spec[pick], children: [] };
}

// Builds the row in document.body and returns the element to read and the
// hrefs that are in scope. Scope comes from CONTEXT.md: the element's own
// link, the links inside it, its parent link, and the nearest link around
// it. Sibling rows are never in scope.
function build_element(spec: ElementSpec): {
  element: HTMLElement;
  in_scope: string[];
} {
  const element = spec.self
    ? make_anchor(spec.self)
    : document.createElement("div");
  for (const c of spec.children) element.appendChild(make_anchor(c));
  const parent = wrap(element, spec.parent);
  const middle = document.createElement("div");
  middle.appendChild(parent);
  const top = wrap(middle, spec.ancestor);

  const row = document.createElement("li");
  for (const s of spec.siblings) {
    const cell = document.createElement("div");
    cell.appendChild(make_anchor(s, SIBLING_ID_OFFSET));
    row.appendChild(cell);
  }
  row.appendChild(top);
  for (const s of spec.siblings) {
    const cell = document.createElement("div");
    cell.appendChild(make_anchor(s, SIBLING_ID_OFFSET));
    row.appendChild(cell);
  }
  document.body.appendChild(row);

  const in_scope = [element, ...element.querySelectorAll("a"), parent, top]
    .filter((el): el is HTMLAnchorElement => el instanceof HTMLAnchorElement)
    .map((a) => a.href);
  return { element, in_scope };
}

// The row as a plain spec. The predicate builds the DOM, so a
// counterexample prints the spec.
const player_id_case = element_spec_arb.map((raw) => without_nested_links(raw));

// The player IDs that a profile link in an href names: each run of digits
// after "XID=" or "userId=".
function ids_named_in(href: string): number[] {
  return [...href.matchAll(/(?:XID|userId)=(\d+)/g)].map((m) => Number(m[1]));
}

describe("get_player_id_in_element", () => {
  // Rule: the result is a positive integer or null, and it is a player ID
  // that a profile link in scope names. A link on a sibling row is never
  // read. Source: the PlayerId | null return type, and the status-click
  // scope rules in CONTEXT.md (the only XID=/userId= link in scope is the
  // row's own profile link).
  test.prop([player_id_case])(
    "the result is null or an ID from a profile link in scope",
    (spec) => {
      const { element, in_scope } = build_element(spec);
      const id = get_player_id_in_element(element);
      expect(is_player_id_or_null(id)).toBe(true);
      if (id === null) return;
      expect(in_scope.flatMap(ids_named_in)).toContain(id);
    },
  );

  // Rule: when one link in scope is a profile link for a player, and every
  // other link carries only parameters that never name the player, the
  // result is that player. Source: CONTEXT.md, status-click scope rules:
  // NID= and userID= links are never matched, and a profile link uses XID=
  // or userId=.
  test.prop([
    fc.record({
      id: player_id_arb,
      name: fc.constantFrom("XID", "userId"),
      place: fc.constantFrom<Place>("ancestor", "parent", "self", "child"),
      others: fc.record({
        ancestor: fc.option(non_player_anchor_arb),
        parent: fc.option(non_player_anchor_arb),
        self: fc.option(non_player_anchor_arb),
        children: fc.array(non_player_anchor_arb, { maxLength: 3 }),
        siblings: fc.array(anchor_arb, { maxLength: 3 }),
      }),
    }),
  ])(
    "one profile link in scope gives its player",
    ({ id, name, place, others }) => {
      const link: AnchorSpec = { name, value: String(id), page: "profiles" };
      const spec: ElementSpec = { ...others };
      if (place === "child") spec.children = [...others.children, link];
      else spec[place] = link;
      const { element } = build_element(without_nested_links(spec, place));
      expect(get_player_id_in_element(element)).toBe(id);
    },
  );
});

// ============================================================================
// getHashParameters
// ============================================================================

// The hash forms that the doc comment of getHashParameters handles, as Torn
// writes them: "#/tab=info", "#tab=info", "/tab=info", and the same with a
// "?" after the prefix. The empty prefix is the hash text with no "#".
const hash_prefix_arb = fc.constantFrom("", "#", "/", "#/", "?", "#?", "#/?");

// Any keys and values. At least one pair, because an empty hash makes
// getHashParameters read location.hash.
const pairs_arb = fc.array(fc.tuple(fc.string(), fc.string()), {
  minLength: 1,
  maxLength: 4,
});

describe("getHashParameters", () => {
  // Rule: every hash form gives the same parameters as the query text after
  // the prefix. Source: the doc comment, "Handles various hash formats used
  // in Torn's frontend".
  test.prop([hash_prefix_arb, pairs_arb])(
    "every hash form gives the parameters in the query text",
    (prefix, pairs) => {
      const query = new URLSearchParams(pairs).toString();
      const got = [...getHashParameters(`${prefix}${query}`)];
      expect(got).toEqual([...new URLSearchParams(query)]);
    },
  );
});

// ============================================================================
// torn_page
// ============================================================================

// Sets window.location to the URL for the length of fn. The href, search,
// and hash come from one URL, so they agree as on a real page.
function with_location(href: string, fn: () => void): void {
  const url = new URL(href);
  vi.stubGlobal("location", {
    href: url.href,
    search: url.search,
    hash: url.hash,
  });
  try {
    fn();
  } finally {
    vi.unstubAllGlobals();
  }
}

// A value of a sid, step, or page parameter: any non-empty text. An empty
// value asks for nothing, so torn_page does not check it.
const param_value_arb = fc.string({ minLength: 1, maxLength: 6 });

type PageQuery = { sid?: string; step?: string; page?: string };

// The parameters on the current page. Each one can be absent.
const page_query_arb: fc.Arbitrary<PageQuery> = fc.record(
  {
    sid: param_value_arb,
    step: param_value_arb,
    page: param_value_arb,
  },
  { requiredKeys: [] },
);

// What a caller asks for in one parameter: nothing, the value on the page,
// or some other value. Mostly the value on the page, so that most cases
// expect a match and a wrong read of one parameter shows.
const ask_arb = fc.oneof(
  { weight: 2, arbitrary: fc.constant("none") },
  { weight: 3, arbitrary: fc.constant("same") },
  { weight: 1, arbitrary: fc.constant("other") },
);

const torn_page_case = fc.record({
  page: page_name_arb,
  ask_page: fc.oneof(
    { weight: 3, arbitrary: fc.constant("same") },
    { weight: 1, arbitrary: page_name_arb },
  ),
  query: page_query_arb,
  ask: fc.record({ sid: ask_arb, step: ask_arb, page: ask_arb }),
  other: param_value_arb,
});

describe("torn_page", () => {
  // Rule: torn_page is true only on the asked page, and only when each
  // asked parameter is on the page with the asked value. Source: the
  // function name and the TornPageParams type.
  test.prop([torn_page_case])(
    "the page matches when its name and every asked parameter match",
    ({ page, ask_page, query, ask, other }) => {
      const name = ask_page === "same" ? page : ask_page;
      const params: PageQuery = {};
      let want = name === page;
      for (const key of ["sid", "step", "page"] as const) {
        const on_page = query[key];
        if (ask[key] === "same" && on_page !== undefined) {
          params[key] = on_page;
        } else if (ask[key] === "other" || ask[key] === "same") {
          // "same" with no value on the page asks for a value that is not
          // there.
          const v = on_page === undefined ? other : `${on_page}${other}`;
          params[key] = v;
          want = false;
        }
      }
      const href = torn_url(
        page,
        Object.entries(query).map(([k, v]) => ({ name: k, value: v })),
      );
      with_location(href, () => {
        expect(torn_page(name, params)).toBe(want);
      });
    },
  );

  // Rule: with a hash list, the page matches when the hash equals one entry,
  // or starts with an entry that ends in "*". An empty list matches any
  // hash. Source: the match_hash parameter, and its callers, which pass
  // exact hashes and "#/prefix*" entries.
  test.prop([
    fc.record({
      page: page_name_arb,
      hash: fc.stringMatching(/^[a-z0-9=/&]{0,8}$/).map((h) => `#/${h}`),
      entries: fc.array(
        fc.constantFrom("exact", "prefix", "longer", "longer-prefix"),
        { maxLength: 3 },
      ),
      cut: fc.nat(),
    }),
  ])(
    "the hash matches an exact entry or a starred prefix entry",
    ({ page, hash, entries, cut }) => {
      const prefix = hash.slice(0, cut % (hash.length + 1));
      const list = entries.map((kind) => {
        switch (kind) {
          case "exact":
            return hash;
          case "prefix":
            return `${prefix}*`;
          case "longer":
            return `${hash}x`;
          default:
            return `${hash}x*`;
        }
      });
      const want =
        list.length === 0 ||
        entries.some((kind) => kind === "exact" || kind === "prefix");
      with_location(`${torn_url(page, [])}${hash}`, () => {
        expect(torn_page(page, {}, list)).toBe(want);
      });
    },
  );
});

// ============================================================================
// get_activity_status
// ============================================================================

const STATUSES = ["online", "idle", "offline"] as const;
type Status = (typeof STATUSES)[number];

// A label that is close to Torn's "{name} is {status}" but is not it: an
// unknown state word, a status with text after it, or no " is ".
const near_miss_label_arb = fc.oneof(
  fc
    .record({
      name: fc.string(),
      word: fc.constantFrom("away", "busy", "hospital", "on"),
    })
    .map(({ name, word }) => `${name} is ${word}`),
  fc
    .record({
      name: fc.string(),
      status: fc.constantFrom(...STATUSES),
      tail: fc.constantFrom("x", "!", " now", "line"),
    })
    .map(({ name, status, tail }) => `${name} is ${status}${tail}`),
  fc
    .record({ name: fc.string(), status: fc.constantFrom(...STATUSES) })
    .map(({ name, status }) => `${name} ${status}`),
);

// The status wrap of a member row. Torn writes "{name} is online", with a
// lower-case status today. Capitals are here so that a change of case on
// Torn's side would show. The name is any text, and can itself end in
// " is idle".
const wrap_arb = fc.oneof(
  fc
    .record({
      name: fc.string(),
      status: fc.constantFrom(...STATUSES),
      upper: fc.constantFrom("lower", "first", "all"),
    })
    .map(({ name, status, upper }) => {
      const forms = {
        lower: status,
        first: `${status[0]?.toUpperCase()}${status.slice(1)}`,
        all: status.toUpperCase(),
      };
      const word = forms[upper];
      return {
        label: `${name} is ${word}`,
        want: status as Status | "unknown",
      };
    }),
  near_miss_label_arb.map((label) => ({
    label,
    want: "unknown" as Status | "unknown",
  })),
);

// A member row: an optional status wrap, and decoys before it that carry a
// status in places that are not the status wrap, such as the icon tray.
const activity_row_arb = fc.record({
  wrap: fc.option(wrap_arb),
  hash: fc.stringMatching(/^[A-Za-z0-9]{5}$/),
  decoy: fc.constantFrom(...STATUSES),
});

describe("get_activity_status", () => {
  // Rule: a row whose status wrap reads "{name} is online", "is idle", or
  // "is offline" has that status. Any other label, or a row with no status
  // wrap, is "unknown". Only the userStatusWrap div counts: the icon tray
  // and other labels in the row do not. Source: Activity Status in
  // CONTEXT.md, and the comment on get_activity_status.
  test.prop([activity_row_arb])(
    "a row has the status in its status wrap label, else unknown",
    ({ wrap, hash, decoy }) => {
      const row = document.createElement("li");
      const icons = document.createElement("ul");
      icons.className = "icons";
      const img = document.createElement("img");
      img.alt = decoy;
      icons.appendChild(img);
      const other = document.createElement("div");
      other.className = "honorWrap___abcde";
      other.setAttribute("aria-label", `Someone is ${decoy}`);
      row.append(icons, other);
      if (wrap) {
        const div = document.createElement("div");
        div.className = `userStatusWrap___${hash}`;
        div.setAttribute("aria-label", wrap.label);
        row.appendChild(div);
      }
      expect(get_activity_status(row)).toBe(wrap ? wrap.want : "unknown");
    },
  );
});

// ============================================================================
// detect_sort_icon_classes
// ============================================================================

// Torn's sort icon class sets in the markup today, one for each kind of
// member list. These are the page's classes, so the test lists them.
const TORN_SORT_SETS = [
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
];

// A CSS-module hash, as Torn's build writes it.
const css_hash_arb = fc.stringMatching(/^[A-Za-z0-9_]{5}$/);

// One member list: its sort icon set, the tab class on the icon's header,
// whether the icon is the active one and its direction, other classes on
// the icon, and whether the script's own sort icon from another set comes
// first in the list.
const sort_list_arb = fc.record({
  set: fc.nat({ max: TORN_SORT_SETS.length - 1 }),
  tab: fc.option(css_hash_arb.map((h) => `tab___${h}`)),
  state: fc.constantFrom("none", "asc", "desc"),
  noise: fc.array(
    css_hash_arb.map((h) => `title___${h}`),
    { maxLength: 2 },
  ),
  own_icon_first: fc.boolean(),
});

type SortList = {
  set: number;
  tab: string | null;
  state: "none" | "asc" | "desc";
  noise: string[];
  own_icon_first: boolean;
};

function make_header(sort_icon: string, extra: string[], tab: string | null) {
  const header = document.createElement("div");
  header.className = ["header", ...(tab ? [tab] : [])].join(" ");
  const icon = document.createElement("div");
  icon.className = [sort_icon, ...extra].join(" ");
  header.appendChild(icon);
  return { header, icon };
}

function build_sort_list(spec: SortList): HTMLElement {
  const set = TORN_SORT_SETS[spec.set] as (typeof TORN_SORT_SETS)[number];
  const list = document.createElement("div");
  if (spec.own_icon_first) {
    const other =
      TORN_SORT_SETS[(spec.set + 1) % TORN_SORT_SETS.length] ??
      TORN_SORT_SETS[0];
    const { header, icon } = make_header(other?.sortIcon ?? "", [], null);
    icon.classList.add("ffscouter-sort-icon");
    list.appendChild(header);
  }
  const state = spec.state === "none" ? [] : [set.activeIcon, set[spec.state]];
  const { header } = make_header(
    set.sortIcon,
    [...spec.noise, ...state],
    spec.tab,
  );
  list.appendChild(header);
  return list;
}

describe("detect_sort_icon_classes", () => {
  // Rule: each list gets the sort icon classes of its own icons, even when
  // another list with a different set is on the page, and the script's own
  // sort icon never counts. The tab is the tab___ class of the icon's
  // header, or "" when there is none. Source: Sort Icon Class Detection in
  // CONTEXT.md, and the :not(.ffscouter-sort-icon) scope of the lookup.
  test.prop([sort_list_arb, sort_list_arb])(
    "each list gets the sort icon classes of its own icons",
    (a, b) => {
      const list_a = build_sort_list(a);
      const list_b = build_sort_list(b);
      document.body.append(list_a, list_b);
      for (const [spec, list] of [
        [a, list_a],
        [b, list_b],
      ] as const) {
        expect(detect_sort_icon_classes(list)).toEqual({
          ...TORN_SORT_SETS[spec.set],
          tab: spec.tab ?? "",
        });
      }
    },
  );

  // Rule: a sort icon with any sortIcon___ hash is detected. Source:
  // CONTEXT.md, Torn Sort Icon Classes: "These hashes change on Torn
  // releases and should never be hardcoded." The code keeps a table of
  // three known hashes, and its comment says to update it when Torn
  // changes, so an icon with a new hash gives null.
  // Known bug: https://github.com/xentac/FFScouter/issues/101 (the
  // right behavior is not decided). Remove `.fails` when it is decided and
  // fixed. Keep the example.
  test.fails.prop([css_hash_arb], { examples: [["aaaaa"]] })(
    "a sort icon with any hash is detected",
    (hash) => {
      const list = document.createElement("div");
      const { header } = make_header(`sortIcon___${hash}`, [], null);
      list.appendChild(header);
      document.body.appendChild(list);
      expect(detect_sort_icon_classes(list)?.sortIcon).toBe(
        `sortIcon___${hash}`,
      );
    },
  );
});
