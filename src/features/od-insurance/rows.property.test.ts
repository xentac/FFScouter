// @vitest-environment jsdom
// Property tests for the OD Insurance row button slots on item.php. Each run
// builds item panels from a generated description, with the shapes of the
// anonymized captures in __fixtures__/torn-markup, and checks a rule of
// add_row_slots and remove_row_slots.
import { fc, test } from "@fast-check/vitest";
import { afterEach, describe, expect } from "vitest";
import { add_row_slots, OD_ROW_MARK, remove_row_slots } from "./rows";

afterEach(() => {
  document.body.innerHTML = "";
});

// ============================================================================
// Arbitraries
// ============================================================================

// Item IDs from a small set, so the rows and the covered IDs often overlap:
// Cannabis (196), Ecstasy (197), Xanax (206), and two other items.
const item_id_arb = fc.constantFrom(1, 2, 196, 197, 206);

// One item row. Most rows have Torn's .title > .name-wrap. A row can also
// have a .name-wrap outside a .title, or no .name-wrap: Torn's markup can
// change, and the slot then has no place. TornTools adds a price at the end
// of .name-wrap. Each row can hold the Trash action, an li.dump with the same
// data-item.
const row_arb = fc.record({
  item_id: item_id_arb,
  name_wrap: fc.oneof(
    { weight: 4, arbitrary: fc.constant("in_title" as const) },
    { weight: 1, arbitrary: fc.constant("loose" as const) },
    { weight: 1, arbitrary: fc.constant("none" as const) },
  ),
  tt_price: fc.boolean(),
  dump: fc.boolean(),
});
type RowSpec = typeof row_arb extends fc.Arbitrary<infer T> ? T : never;

// An item panel: a ul.items-cont (a category or the search panel), or now
// and then another list with item rows, which gets no slots.
const panel_arb = fc.record({
  items_cont: fc.oneof(
    { weight: 4, arbitrary: fc.constant(true) },
    { weight: 1, arbitrary: fc.constant(false) },
  ),
  rows: fc.array(row_arb, { maxLength: 5 }),
});
const page_arb = fc.array(panel_arb, { maxLength: 3 });

// The covered item IDs from the payable plans: none, one, or several, with
// repeats when two plans cover the same item.
const covered_arb = fc.array(item_id_arb, { maxLength: 4 });

// ============================================================================
// Building the page
// ============================================================================

function row_html(row: RowSpec): string {
  const price = row.tt_price
    ? '<span class="tt-item-price"><span>$9,674</span></span>'
    : "";
  const name = `<span class="name-wrap"><span class="qty bold d-hide">x5</span><span class="name">Item</span><span class="qty bold t-hide">x5</span>${price}</span>`;
  const title =
    row.name_wrap === "in_title"
      ? `<div class="title left">${name}</div>`
      : `<div class="title left"></div>${row.name_wrap === "loose" ? name : ""}`;
  const dump = row.dump
    ? `<li class="left dump" data-item="${row.item_id}"><button class="option-dump"></button></li>`
    : "";
  return `<li data-item="${row.item_id}" data-category="Drug"><div class="title-wrap">${title}</div><div class="cont-wrap"><div class="actions right"><ul class="actions-wrap"><li class="left send" data-action="send"></li>${dump}</ul></div></div></li>`;
}

function build_page(
  panels: typeof page_arb extends fc.Arbitrary<infer T> ? T : never,
): void {
  document.body.innerHTML = panels
    .map(
      (p, i) =>
        `<ul id="panel-${i}" class="${p.items_cont ? "items-cont " : ""}tab-menu-cont">${p.rows.map(row_html).join("")}</ul>`,
    )
    .join("");
}

// ============================================================================
// Oracle
// ============================================================================

// The rows that must get a slot, found by walking the DOM: each li that is a
// direct child of a ul.items-cont, whose data-item is a covered ID, and that
// has a .name-wrap directly inside a .title. Source: CONTEXT.md "OD
// Insurance" (ul.items-cont > li[data-item="<covered item ID>"], in every
// panel) and the comments in rows.ts.
function covered_rows(ids: readonly number[]): Element[] {
  const wanted = new Set(ids.map(String));
  const rows: Element[] = [];
  for (const ul of document.getElementsByTagName("ul")) {
    if (!ul.classList.contains("items-cont")) continue;
    for (const li of ul.children) {
      if (li.tagName !== "LI") continue;
      if (!wanted.has(li.getAttribute("data-item") ?? "")) continue;
      if (name_wrap_of(li)) rows.push(li);
    }
  }
  return rows;
}

function name_wrap_of(row: Element): Element | null {
  for (const el of row.getElementsByClassName("name-wrap")) {
    if (el.parentElement?.classList.contains("title")) return el;
  }
  return null;
}

// ============================================================================
// Properties
// ============================================================================

describe("add_row_slots", () => {
  // Rule: each covered row gets exactly one slot, and nothing else does. The
  // slot sits inside the row's .name-wrap: just before TornTools' price when
  // the price is there, and at the end otherwise. Only the covered rows get
  // the row mark. Source: CONTEXT.md "OD Insurance" and the doc comment on
  // add_row_slots.
  test.prop([page_arb, covered_arb])(
    "each covered row gets one slot, in its name-wrap, before any price",
    (panels, ids) => {
      build_page(panels);
      const slots = add_row_slots(document, ids);
      const rows = covered_rows(ids);
      expect(slots.map((s) => s.closest("li[data-item]"))).toEqual(rows);
      expect(document.querySelectorAll("[data-ff-od-slot]")).toHaveLength(
        rows.length,
      );
      expect([...document.querySelectorAll(`[${OD_ROW_MARK}]`)]).toEqual(rows);
      slots.forEach((slot, i) => {
        const name = name_wrap_of(rows[i] as Element) as Element;
        expect(slot.parentElement).toBe(name);
        const price = [...name.children].find((c) =>
          c.classList.contains("tt-item-price"),
        );
        expect(slot.nextElementSibling).toBe(price ?? null);
      });
    },
  );

  // Rule: a second scan finds every covered row marked and adds nothing.
  // Source: the comment on OD_ROW_MARK ("Set on a row once it has a slot, so
  // a rescan skips it").
  test.prop([page_arb, covered_arb])(
    "a second scan adds no slot",
    (panels, ids) => {
      build_page(panels);
      add_row_slots(document, ids);
      const once = document.body.innerHTML;
      expect(add_row_slots(document, ids)).toEqual([]);
      expect(document.body.innerHTML).toBe(once);
    },
  );

  // Rule: add_row_slots is total over the covered IDs. Any list of numbers,
  // empty or not, whole or not, gives slots only on rows whose data-item is
  // one of the numbers, and never throws. Source: CONTEXT.md "OD Insurance"
  // (the script reads the IDs from the plans and has no list of its own) and
  // the OdInsuranceCoveredItem type, whose item ID is any number.
  test.prop([
    page_arb,
    fc.array(fc.oneof(item_id_arb, fc.integer(), fc.double()), {
      maxLength: 4,
    }),
  ])("any covered IDs give slots only on their rows", (panels, ids) => {
    build_page(panels);
    const slots = add_row_slots(document, ids);
    expect(slots.map((s) => s.closest("li[data-item]"))).toEqual(
      covered_rows(ids),
    );
  });
});

describe("remove_row_slots", () => {
  // Rule: remove_row_slots undoes add_row_slots. The page is as it was
  // before the scan, so a later scan starts over. Source: the doc comment on
  // remove_row_slots ("Removes every slot and row mark, so a later scan
  // starts over"). Precondition: the page had no slots before the scan,
  // which holds for item.php as Torn serves it.
  test.prop([page_arb, covered_arb])(
    "removing the slots restores the page",
    (panels, ids) => {
      build_page(panels);
      const before = document.body.innerHTML;
      add_row_slots(document, ids);
      remove_row_slots(document);
      expect(document.body.innerHTML).toBe(before);
    },
  );
});
