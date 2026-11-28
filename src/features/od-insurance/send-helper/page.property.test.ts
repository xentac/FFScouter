// @vitest-environment jsdom
// Property tests for the Send Helper's page logic (ADR 0014). Each run builds
// a synthetic item.php page in jsdom from a generated description, then
// checks a rule of the Send Helper against it. The markup follows the
// anonymized captures in ../__fixtures__/torn-markup and the example tests in
// page.test.ts, cut down to the elements that the page logic reads.
import { fc, test } from "@fast-check/vitest";
import { WEEKLY_PLAN } from "@utils/__fixtures__/od_insurance";
import type { PayablePlan } from "@utils/od_insurance";
import { afterEach, describe, expect } from "vitest";
import { prop_with_known_bugs } from "../../../tests/known-bugs";
import {
  type Action,
  apply,
  first_shown,
  type HelperState,
  open_send_form,
  plan_total,
  press,
  recipient_text,
  type SelectedPlan,
  type Shown,
  STEPS,
  type StepId,
  step_list,
  XANAX_ITEM_ID,
} from "./page";

afterEach(() => {
  document.body.innerHTML = "";
});

// ============================================================================
// Arbitraries
// ============================================================================

// A plan message as the service writes it ("insurance:7days"), and now and
// then a short string of letters, colons, spaces, and tabs. The short strings
// hold the empty message and messages with leading, trailing, or repeated
// whitespace. No line breaks: a text input cannot hold one, so no player can
// pay a plan whose message has one.
const message_arb = fc.oneof(
  {
    weight: 8,
    arbitrary: fc
      .stringMatching(/^[a-z0-9]{1,12}$/)
      .map((w) => `insurance:${w}`),
  },
  {
    weight: 1,
    arbitrary: fc.string({
      unit: fc.constantFrom("a", "b", ":", " ", "\t"),
      maxLength: 6,
    }),
  },
);

// Torn player IDs are positive whole numbers, today up to about 4 million.
const player_id_arb = fc.integer({ min: 1, max: 4_000_000 });

// A Selected Plan: the fixture plan with the payment fields varied. Torn
// names are 1 to 16 letters, digits, "_" and "-"; the plans endpoint can also
// give no name. The multiplier is a whole number from 1 to the plan's cap.
// It is drawn as any number and folded into that range in the mapper, so
// the arbitrary needs no chain.
const selected_arb: fc.Arbitrary<SelectedPlan> = fc
  .record({
    recipient_player_id: player_id_arb,
    recipient_name: fc.option(fc.stringMatching(/^[A-Za-z0-9_-]{1,16}$/)),
    xanax_quantity: fc.integer({ min: 1, max: 100 }),
    max_multiplier: fc.integer({ min: 1, max: 50 }),
    pick: fc.nat(),
    message: message_arb,
  })
  .map((r) => {
    const base = WEEKLY_PLAN as PayablePlan;
    const plan: PayablePlan = {
      ...base,
      xanax_quantity: r.xanax_quantity,
      max_multiplier: r.max_multiplier,
      payment: {
        ...base.payment,
        recipient_player_id: r.recipient_player_id,
        recipient_name: r.recipient_name,
        xanax_quantity: r.xanax_quantity,
        message: r.message,
      },
    };
    return { plan, multiplier: 1 + (r.pick % r.max_multiplier) };
  });

// A count of Xanax as the page can show it. Torn shows counts with or
// without thousands commas. Most draws sit on the plan's total or one away
// from it, where "enough" turns into "not enough".
const count_choice_arb = fc.record({
  n: fc.oneof(
    fc.constantFrom("total" as const, "total-1" as const, "total+1" as const),
    fc.integer({ min: 0, max: 6000 }),
  ),
  commas: fc.boolean(),
});
type CountChoice =
  typeof count_choice_arb extends fc.Arbitrary<infer T> ? T : never;

// A value that either comes from the plan or is any other value.
const id_choice_arb = fc.oneof(fc.constant("plan" as const), player_id_arb);
const text_choice_arb = fc.oneof(fc.constant("plan" as const), message_arb);

// The recipient field: the helper's own text, the name in another case
// (the player picks it from Torn's suggestions), another player, or any text.
const recipient_choice_arb = fc.oneof(
  fc.constant("plan" as const),
  fc.constant("plan_lower" as const),
  player_id_arb.map((id) => ({ other_id: id })),
  fc.string({ maxLength: 12 }),
);

// The amount field: digits, with commas now and then, as Torn's money widget
// shows them.
const amount_choice_arb = fc.oneof(
  { weight: 3, arbitrary: count_choice_arb },
  {
    weight: 1,
    arbitrary: fc.string({
      unit: fc.constantFrom("1", "2", "0", ","),
      maxLength: 5,
    }),
  },
);

// A flag that is true (or false) in 4 of 5 draws: most real pages have
// Drugs open, the Xanax row there, and no other form open.
const mostly = (value: boolean) =>
  fc.oneof(
    { weight: 4, arbitrary: fc.constant(value) },
    { weight: 1, arbitrary: fc.constant(!value) },
  );

// The plan's own value in 4 of 5 draws, and any other value in the rest.
const mostly_plan = <T, P>(plan: fc.Arbitrary<P>, other: fc.Arbitrary<T>) =>
  fc.oneof({ weight: 4, arbitrary: plan }, { weight: 1, arbitrary: other });

// Torn's error texts in the send panel. None starts with "You sent".
const error_text_arb = fc.constantFrom(
  "",
  "That player cannot receive items.",
  "You cannot send items to yourself.",
);

// The send panel in the Xanax row, as Torn leaves it. A hidden panel is one
// that the player closed: Torn keeps the old form, confirm, or result in it.
const panel_arb = fc.oneof(
  fc.record({ kind: fc.constant("none" as const) }),
  fc.record({
    kind: fc.constant("form" as const),
    visible: fc.boolean(),
    // The form was open when the player picked this plan.
    stale: fc.boolean(),
    recipient: recipient_choice_arb,
    amount: amount_choice_arb,
    hidden_amount: amount_choice_arb,
    message_visible: fc.boolean(),
    message: text_choice_arb,
  }),
  fc.record({
    kind: fc.constant("confirm" as const),
    visible: fc.boolean(),
    user: id_choice_arb,
    amount: count_choice_arb,
    tag: text_choice_arb,
    has_yes: mostly(true),
  }),
  fc.record({
    kind: fc.constant("result" as const),
    visible: fc.boolean(),
    amount: count_choice_arb,
    id: id_choice_arb,
    message: text_choice_arb,
  }),
  fc.record({
    kind: fc.constant("error" as const),
    visible: fc.boolean(),
    text: error_text_arb,
  }),
);
type PanelSpec = typeof panel_arb extends fc.Arbitrary<infer T> ? T : never;

// The item page around the panel: the layout, whether the Drugs category is
// open, whether the Xanax row is there (a search for another item has none),
// whether a narrow row is open, the Xanax count, and whether another item's
// send form is open.
const page_fields = {
  narrow: fc.boolean(),
  drugs_open: mostly(true),
  tab_empty: mostly(false),
  row: mostly(true),
  row_open: mostly(true),
  have: count_choice_arb,
  other_form: mostly(false),
};
const page_arb = fc.record({ ...page_fields, panel: panel_arb });
type PageSpec = typeof page_arb extends fc.Arbitrary<infer T> ? T : never;

// A page where the Xanax row is visible and nothing else is in the way.
const open_row_page = <P extends PanelSpec>(panel: fc.Arbitrary<P>) =>
  fc.record({
    ...page_fields,
    drugs_open: fc.constant(true),
    row: fc.constant(true),
    row_open: fc.constant(true),
    other_form: fc.constant(false),
    panel,
  });

// A visible send form part way through the send: most fields already hold
// the plan's values, as after the helper's own fills. The random page above
// almost never gets every field right at once, so it seldom reaches the
// late steps (Fill message, Send).
const late_form_arb = fc.record({
  kind: fc.constant("form" as const),
  visible: fc.constant(true),
  stale: mostly(false),
  recipient: mostly_plan(fc.constant("plan" as const), recipient_choice_arb),
  amount: mostly_plan(
    fc.constant({ n: "total" as const, commas: false }),
    amount_choice_arb,
  ),
  hidden_amount: mostly_plan(
    fc.constant({ n: "total" as const, commas: false }),
    amount_choice_arb,
  ),
  message_visible: mostly(true),
  message: mostly_plan(fc.constant("plan" as const), text_choice_arb),
});

// Any page, or a page with a send form part way through.
const send_page_arb = fc.oneof(page_arb, open_row_page(late_form_arb));

// A page with a visible "You sent" result. Each part of the result is the
// plan's own value or another value.
const result_page_arb = open_row_page(
  fc.record({
    kind: fc.constant("result" as const),
    visible: fc.constant(true),
    amount: count_choice_arb,
    id: id_choice_arb,
    message: text_choice_arb,
  }),
);
type ResultPageSpec =
  typeof result_page_arb extends fc.Arbitrary<infer T> ? T : never;

// The 7 Day fixture plan with the message "a ", which ends in a space. The
// shrunk counterexample of #98.
const TRAILING_SPACE_PLAN: SelectedPlan = {
  plan: {
    ...(WEEKLY_PLAN as PayablePlan),
    payment: { ...(WEEKLY_PLAN as PayablePlan).payment, message: "a " },
  },
  multiplier: 1,
};

// A desktop page with a result that matches the plan in every part.
const MATCHING_RESULT_PAGE: ResultPageSpec = {
  narrow: false,
  drugs_open: true,
  tab_empty: false,
  row: true,
  row_open: true,
  have: { n: "total", commas: false },
  other_form: false,
  panel: {
    kind: "result",
    visible: true,
    amount: { n: "total", commas: false },
    id: "plan",
    message: "plan",
  },
};

// The 7 Day fixture plan for 2 Xanax, paid to player 1 with no name.
const TWO_XANAX_PLAN: SelectedPlan = {
  plan: {
    ...(WEEKLY_PLAN as PayablePlan),
    xanax_quantity: 2,
    max_multiplier: 1,
    payment: {
      ...(WEEKLY_PLAN as PayablePlan).payment,
      recipient_player_id: 1,
      recipient_name: null,
      xanax_quantity: 2,
      message: "insurance:a",
    },
  },
  multiplier: 1,
};

// A desktop send form that holds the plan in every field, but the visible
// amount reads "2,". With TWO_XANAX_PLAN, the shrunk counterexample of #109.
const TRAILING_COMMA_FORM_PAGE: PageSpec = {
  narrow: false,
  drugs_open: true,
  tab_empty: false,
  row: true,
  row_open: true,
  have: { n: "total", commas: false },
  other_form: false,
  panel: {
    kind: "form",
    visible: true,
    stale: false,
    recipient: "plan",
    amount: "2,",
    hidden_amount: { n: "total", commas: false },
    message_visible: true,
    message: "plan",
  },
};

// ============================================================================
// Building the page
// ============================================================================

const total_of = plan_total;

function count_of_choice(c: CountChoice, total: number): number {
  if (c.n === "total") return total;
  if (c.n === "total-1") return Math.max(0, total - 1);
  if (c.n === "total+1") return total + 1;
  return c.n;
}

const with_commas = (n: number) => n.toLocaleString("en-US");

function count_text(c: CountChoice, total: number): string {
  const n = count_of_choice(c, total);
  return c.commas ? with_commas(n) : String(n);
}

const amount_text = (
  c: typeof amount_choice_arb extends fc.Arbitrary<infer T> ? T : never,
  total: number,
) => (typeof c === "string" ? c : count_text(c, total));

function recipient_value(
  c: typeof recipient_choice_arb extends fc.Arbitrary<infer T> ? T : never,
  selected: SelectedPlan,
): string {
  if (c === "plan") return recipient_text(selected);
  if (c === "plan_lower") return recipient_text(selected).toLowerCase();
  if (typeof c === "string") return c;
  return `Someone [${c.other_id}]`;
}

const id_of = (c: "plan" | number, selected: SelectedPlan) =>
  c === "plan" ? selected.plan.payment.recipient_player_id : c;
const text_of = (c: string, selected: SelectedPlan) =>
  c === "plan" ? selected.plan.payment.message : c;

// One item row, as in item-drugs-plain.html and item-drugs-narrow.html. In
// the narrow layout the title and the content are accordion parts, and the
// content shows only in an open row.
function row_html(item: number, name: string, narrow: boolean, open: boolean) {
  const header = narrow ? " ui-accordion-header" : "";
  const content = narrow ? " ui-accordion-content" : "";
  const hide = narrow && !open ? ' style="display: none;"' : "";
  return `<li data-item="${item}" data-rowkey="g${item}f0" data-qty="999">
    <div class="thumbnail-wrap"><div class="item-amount qty"></div></div>
    <div class="title-wrap${header}"><div class="title left"><span class="name-wrap"><span class="name">${name}</span></span></div></div>
    <div class="cont-wrap${content}"${hide}>
      <div class="actions right"><ul class="actions-wrap">
        <li class="left send" data-action="send"><span class="icon-h"><button class="option-send wai-btn"></button></span></li>
      </ul></div>
    </div>
  </li>`;
}

// Torn's fresh send form, as in send-form.html.
const FORM_HTML = `<div class="action-wrap send-act">
  <button aria-label="Close" class="close-icon right c-pointer wai-btn"></button>
  <form action="" method="post" act="send">
    <input type="text" class="user-id ac-search" name="userID" value="">
    <input type="text" class="amount input-money" value="1"><input type="hidden" class="amount input-money" name="amount" value="1">
    <a href="#" class="action-message left">Add message</a>
    <div class="message-wrap" style="display: none;"><input type="text" class="message m-top5" name="tag" value=""></div>
    <input type="submit" class="torn-btn" value="SEND">
    <input type="hidden" name="itemID" value="206">
  </form>
</div>`;

const panel_element = (html: string) => {
  const holder = document.createElement("div");
  holder.innerHTML = html;
  return holder.firstElementChild as HTMLElement;
};

// Torn's money widget copies the visible amount into the hidden one on
// input. The tests stand in for it, as page.test.ts does.
function fresh_form(have: number): HTMLElement {
  const wrap = panel_element(FORM_HTML);
  const [visible, hidden] =
    wrap.querySelectorAll<HTMLInputElement>("input.amount");
  visible?.setAttribute("data-max", String(have));
  hidden?.setAttribute("data-max", String(have));
  visible?.addEventListener("input", () => {
    if (hidden) hidden.value = visible.value;
  });
  return wrap;
}

// Torn's confirm, as in send-confirm.html. Torn reads the hidden inputs.
function confirm_panel(
  user: string,
  amount: string,
  tag: string,
  name: string,
  has_yes = true,
): HTMLElement {
  const wrap = panel_element(`<div class="action-wrap send-act msg-active">
    <form action="" method="post" data-confirm="1"><p></p>
      <input type="hidden" name="userID"><input type="hidden" name="tag"><input type="hidden" name="amount">
      <p><a href="#" class="close-act t-gray3 h">Close</a>${has_yes ? ' <a class="next-act m-left10 t-blue h" href="#">Yes</a>' : ""}</p>
    </form></div>`);
  const set = (n: string, v: string) => {
    (wrap.querySelector(`input[name="${n}"]`) as HTMLInputElement).value = v;
  };
  set("userID", user);
  set("tag", tag);
  set("amount", amount);
  const msg = tag === "" ? "" : ` with the message: ${tag}`;
  (wrap.querySelector("p") as HTMLElement).textContent =
    `Are you sure you want to send ${amount}x Xanax to ${name}${msg}?`;
  return wrap;
}

// Torn's result, as in send-result.html and send-result-one.html: "some"
// for one item, and the message as Torn shows it. With no message, the
// result is taken to have no message part, like the confirm.
function result_panel(
  amount: number,
  id: number,
  name: string,
  message: string,
): HTMLElement {
  const count = amount === 1 ? "some " : `<b>${with_commas(amount)}x</b> `;
  const wrap = panel_element(`<div class="action-wrap send-act msg-active">
    <p> You sent ${count}<b>Xanax</b> to <a href="/profiles.php?XID=${id}"></a></p>
    <p> <a href="#" class="close-act t-gray3 h refresh-act">Close</a> </p></div>`);
  const p = wrap.querySelector("p") as HTMLElement;
  (p.querySelector("a") as HTMLElement).textContent = name;
  p.append(message === "" ? " " : ` with the message: ${message} `);
  return wrap;
}

function error_panel(text: string): HTMLElement {
  const wrap = panel_element('<div class="action-wrap send-act"><p></p></div>');
  (wrap.querySelector("p") as HTMLElement).textContent = text;
  return wrap;
}

const xanax_row = () =>
  document.querySelector<HTMLElement>(
    `ul.items-cont > li[data-item="${XANAX_ITEM_ID}"]`,
  );

function put_panel(row: HTMLElement, wrap: HTMLElement) {
  row.querySelector(".send-act")?.remove();
  row.querySelector(".cont-wrap")?.appendChild(wrap);
}

const recipient_name = (selected: SelectedPlan) =>
  selected.plan.payment.recipient_name ?? "Player";

function build_panel(panel: PanelSpec, selected: SelectedPlan, have: number) {
  const total = total_of(selected);
  switch (panel.kind) {
    case "none":
      return null;
    case "form": {
      const wrap = fresh_form(have);
      const field = (sel: string) =>
        wrap.querySelector(sel) as HTMLInputElement;
      field("input.user-id").value = recipient_value(panel.recipient, selected);
      field("input.amount:not([type=hidden])").value = amount_text(
        panel.amount,
        total,
      );
      field('input[type=hidden][name="amount"]').value = amount_text(
        panel.hidden_amount,
        total,
      );
      field("input.message").value = text_of(panel.message, selected);
      if (panel.message_visible) {
        (wrap.querySelector(".message-wrap") as HTMLElement).style.display = "";
      }
      return wrap;
    }
    case "confirm":
      return confirm_panel(
        String(id_of(panel.user, selected)),
        String(count_of_choice(panel.amount, total)),
        text_of(panel.tag, selected),
        recipient_name(selected),
        panel.has_yes,
      );
    case "result":
      return result_panel(
        count_of_choice(panel.amount, total),
        id_of(panel.id, selected),
        recipient_name(selected),
        text_of(panel.message, selected),
      );
    default:
      return error_panel(panel.text);
  }
}

/**
 * Builds the page that a spec describes. Returns the stale form for
 * first_shown: the form, when the spec says it was open at the pick.
 */
function build_page(spec: PageSpec, selected: SelectedPlan): Element | null {
  const total = total_of(selected);
  const have = count_of_choice(spec.have, total);
  const tab_class = spec.tab_empty ? "ui-state-disabled no-items" : "";
  const accordion = spec.narrow ? " ui-accordion" : "";
  const hide = spec.drugs_open ? "" : ' style="display: none;"';
  document.body.innerHTML = `
    <ul class="categories-tabs"><li data-type="Drug" class="${tab_class}"><a href="#" class="drugs-category-icon ui-tabs-anchor"></a></li></ul>
    <ul class="items-cont${accordion}" id="drugs-items"${hide}>
      ${row_html(197, "Ecstasy", spec.narrow, spec.row_open)}
      ${spec.row ? row_html(XANAX_ITEM_ID, "Xanax", spec.narrow, spec.row_open) : ""}
    </ul>`;
  if (spec.other_form) {
    const ecstasy = document.querySelector(
      'li[data-item="197"]',
    ) as HTMLElement;
    put_panel(ecstasy, fresh_form(10));
  }
  const row = xanax_row();
  if (!row) return null;
  (row.querySelector(".item-amount") as HTMLElement).textContent = count_text(
    spec.have,
    total,
  );
  const wrap = build_panel(spec.panel, selected, have);
  if (!wrap) return null;
  put_panel(row, wrap);
  if ("visible" in spec.panel && !spec.panel.visible) {
    wrap.style.display = "none";
  }
  if (spec.panel.kind === "form" && spec.panel.stale) {
    return wrap.querySelector("form");
  }
  return null;
}

// ============================================================================
// Oracles and helpers
// ============================================================================

// Torn reads only the ID inside the trailing brackets of the recipient
// field (ADR 0014).
const bracket_id_oracle = (value: string) => {
  const m = /\[(\d+)\]\s*$/.exec(value);
  return m ? Number(m[1]) : null;
};

// A count that Torn's money widget can show: digits, with commas between
// groups of three or no commas at all.
const widget_count = (value: string) =>
  /^(\d+|\d{1,3}(,\d{3})+)$/.test(value)
    ? Number(value.replaceAll(",", ""))
    : null;

// Text with digits that Torn's money widget does not show, such as "2,".
const off_widget = (value: string) =>
  /\d/.test(value) && widget_count(value) === null;

const shown_display = (el: Element) => {
  for (let e: Element | null = el; e; e = e.parentElement) {
    if ((e as HTMLElement).style?.display === "none") return false;
  }
  return true;
};

const collapse = (s: string) => s.replace(/\s+/g, " ").trim();

// A message that whitespace collapsing changes: leading, trailing, repeated,
// or non-space whitespace.
const irregular = (s: string) => collapse(s) !== s;

const is_send = (a: Action) =>
  a.kind === "click" && a.target.matches('input.torn-btn[value="SEND"]');
const is_yes = (a: Action) =>
  a.kind === "click" && a.target.matches("a.next-act");

const describe_action = (a: Action) =>
  a.kind === "none"
    ? "none"
    : `${a.kind} ${a.target.tagName}.${[...a.target.classList].join(".")}${
        a.kind === "fill" ? ` = ${a.value}` : ""
      }`;

const step_index = (id: StepId) => STEPS.findIndex((s) => s.id === id);

// ============================================================================
// Properties: the page as the only state
// ============================================================================

describe("Send Helper page logic", () => {
  // Rule: the helper clicks SEND only when every field matches the Selected
  // Plan: the recipient's bracketed ID, the visible and the hidden amount,
  // and a visible message box with the plan's exact message. It also needs
  // the form to allow the total. Source: CONTEXT.md "Send Helper" ("Before
  // the final send it makes sure that every field matches", "It does nothing
  // when the player holds fewer Xanax than the total") and ADR 0014 (Torn
  // reads only the bracketed ID).
  prop_with_known_bugs(
    [send_page_arb, selected_arb],
    [
      {
        // The visible or the hidden amount holds digits in a text that
        // Torn's money widget does not show, such as "2," or "1,2". The
        // helper reads an amount from its digits alone, so it reads "2," as
        // 2 and sends. The form's data-max is always plain digits here.
        issue: "https://github.com/xentac/FFScouter/issues/109",
        example: [TRAILING_COMMA_FORM_PAGE, TWO_XANAX_PLAN],
        applies: (spec, selected) =>
          spec.panel.kind === "form" &&
          [spec.panel.amount, spec.panel.hidden_amount].some((c) =>
            off_widget(amount_text(c, total_of(selected))),
          ),
      },
    ],
  )(
    "SEND is clicked only when every field matches the plan",
    (spec, selected) => {
      const stale = build_page(spec, selected);
      const state = first_shown(document, selected, stale);
      const { action } = press(document, selected, state);
      if (!is_send(action)) return;
      const total = total_of(selected);
      const pay = selected.plan.payment;
      const form = action.kind === "click" && action.target.closest("form");
      if (!form) throw new Error("SEND outside a form");
      const field = (sel: string) =>
        form.querySelector(sel) as HTMLInputElement;
      const amount = field("input.amount:not([type=hidden])");
      const message = field("input.message");
      expect(bracket_id_oracle(field("input.user-id").value)).toBe(
        pay.recipient_player_id,
      );
      expect(widget_count(amount.value)).toBe(total);
      expect(widget_count(field('input[name="amount"]').value)).toBe(total);
      expect(shown_display(message)).toBe(true);
      expect(message.value).toBe(pay.message);
      expect(Number(amount.getAttribute("data-max"))).toBeGreaterThanOrEqual(
        total,
      );
    },
  );

  // Rule: on Torn's confirm, the helper clicks Yes exactly when the hidden
  // userID, amount, and tag inputs match the Selected Plan. On a mismatch it
  // closes the confirm. Source: CONTEXT.md "Send Helper" and ADR 0014 ("The
  // final match reads the confirm form's hidden userID, amount, and tag
  // inputs"). Precondition: the confirm is visible and has a Yes link.
  test.prop([
    open_row_page(
      fc.record({
        kind: fc.constant("confirm" as const),
        visible: fc.constant(true),
        user: id_choice_arb,
        amount: count_choice_arb,
        tag: text_choice_arb,
        has_yes: fc.constant(true),
      }),
    ),
    selected_arb,
  ])(
    "Yes is clicked exactly when the confirm matches the plan",
    (spec, selected) => {
      build_page(spec, selected);
      const panel = spec.panel;
      const total = total_of(selected);
      const matches =
        id_of(panel.user, selected) ===
          selected.plan.payment.recipient_player_id &&
        count_of_choice(panel.amount, total) === total &&
        text_of(panel.tag, selected) === selected.plan.payment.message;
      const { action } = press(
        document,
        selected,
        first_shown(document, selected),
      );
      expect(is_yes(action)).toBe(matches);
      if (!matches) {
        expect(
          action.kind === "click" && action.target.matches("a.close-act"),
        ).toBe(true);
      }
    },
  );

  // Rule: a visible "You sent" result counts as success exactly when it
  // sent the plan's total to the plan's recipient with the plan's message.
  // Then the press closes it and the send is finished. Source: CONTEXT.md
  // "Send Helper" ("A visible 'You sent' result that matches the Selected
  // Plan counts as success") and the comment on result_matches.
  prop_with_known_bugs(
    [result_page_arb, selected_arb],
    [
      {
        // The result's message has leading, trailing, repeated, or tab
        // whitespace. The helper collapses the result text before it
        // compares the message, so it misreads such a message.
        issue: "https://github.com/xentac/FFScouter/issues/98",
        example: [MATCHING_RESULT_PAGE, TRAILING_SPACE_PLAN],
        applies: (spec, selected) =>
          irregular(text_of(spec.panel.message, selected)),
      },
    ],
  )(
    "a visible result is a success exactly when it matches the plan",
    (spec, selected) => {
      build_page(spec, selected);
      const panel = spec.panel;
      const total = total_of(selected);
      const pay = selected.plan.payment;
      const matches =
        count_of_choice(panel.amount, total) === total &&
        id_of(panel.id, selected) === pay.recipient_player_id &&
        text_of(panel.message, selected) === pay.message;
      const state = first_shown(document, selected);
      expect(state.shown.step === "close_result").toBe(matches);
      expect(press(document, selected, state).finished).toBe(matches);
    },
  );

  // Rule: if the page is no longer at the step that the helper showed, a
  // press changes nothing and only moves the helper to where the page is.
  // Source: ADR 0014 ("If not, the press only moves the helper to that step
  // and changes nothing"). Precondition: the page moved, so its key differs
  // from the shown key.
  test.prop([send_page_arb, send_page_arb, selected_arb])(
    "a press on a page that moved changes nothing",
    (before, after, selected) => {
      build_page(before, selected);
      const state: HelperState = {
        ...first_shown(document, selected),
        stale_form: null,
      };
      build_page(after, selected);
      const now = first_shown(document, selected).shown;
      if (now.key === state.shown.key) return;
      const result = press(document, selected, state);
      expect(result.action).toEqual({ kind: "none" });
      expect(result.state.shown).toEqual(now);
      expect(result.finished).toBe(false);
    },
  );

  // Rule: a fill makes its step done. After the helper fills a field, the
  // page reads as a later step, so the player never presses the same fill
  // again. Source: CONTEXT.md "Send Helper" ("A fill step counts as done
  // only when the field holds the exact value from the Selected Plan") and
  // ADR 0014 (the press finds the first step that is not done). The test
  // stands in for Torn's money widget, which copies the visible amount into
  // the hidden one. Precondition: the press returns a fill.
  test.prop([send_page_arb, selected_arb])(
    "after a fill the page is at a later step",
    (spec, selected) => {
      const stale = build_page(spec, selected);
      const state = first_shown(document, selected, stale);
      const result = press(document, selected, state);
      if (result.action.kind !== "fill") return;
      apply(result.action);
      const next = first_shown(document, selected).shown;
      expect(next.problem).toBeUndefined();
      expect(step_index(next.step)).toBeGreaterThan(
        step_index(state.shown.step),
      );
    },
  );

  // Rule: the helper does nothing when the player holds fewer Xanax than
  // the total, and holds back for no other count. It may still close a
  // stale form. Source: CONTEXT.md "Send Helper" and ADR 0014 (the count
  // comes from the visible .item-amount or the form's data-max).
  // Precondition: no confirm or result shows; those come after the form
  // allowed the total.
  test.prop([open_row_page(panel_arb), selected_arb])(
    "a press does nothing when the player holds too few Xanax",
    (spec, selected) => {
      const shows_later =
        (spec.panel.kind === "confirm" || spec.panel.kind === "result") &&
        spec.panel.visible;
      if (shows_later) return;
      const stale = build_page(spec, selected);
      const total = total_of(selected);
      const have = count_of_choice(spec.have, total);
      const state = first_shown(document, selected, stale);
      const { action } = press(document, selected, state);
      const too_few = state.shown.problem?.startsWith("Not enough Xanax");
      if (have < total) {
        const closes =
          action.kind === "click" &&
          action.target.matches("button.close-icon, a.close-act");
        expect(action.kind === "none" || closes).toBe(true);
        if (spec.panel.kind === "none" || spec.panel.kind === "form") {
          expect(
            action.kind === "none" ? too_few : state.shown.key === "close_form",
          ).toBe(true);
        }
      } else {
        expect(too_few ?? false).toBe(false);
      }
    },
  );

  // Rule: the helper reads visible elements only. A send panel that the
  // player closed reads the same as no panel at all. Source: ADR 0014
  // ("Every rule reads visible elements only. Torn hides the send panel on
  // Close but keeps the old form, confirm, or 'You sent' result").
  test.prop([send_page_arb, selected_arb])(
    "a closed send panel reads as no panel",
    (spec, selected) => {
      if (spec.panel.kind === "none") return;
      const read = (s: PageSpec) => {
        build_page(s, selected);
        const state = first_shown(document, selected);
        return {
          shown: state.shown,
          action: describe_action(press(document, selected, state).action),
          open_form: open_send_form(document) !== null,
        };
      };
      const closed = read({
        ...spec,
        panel: { ...spec.panel, visible: false },
      });
      const none = read({ ...spec, panel: { kind: "none" } });
      expect(closed).toEqual(none);
    },
  );

  // Rule: page reading is total. For any page, with any of the elements
  // that the helper reads taken away, first_shown and press do not throw,
  // and an Action only targets an element on the page. Source: the guide's
  // rule for functions that read page text, and ADR 0014 (the helper names a
  // problem when the page matches no step).
  test.prop([
    send_page_arb,
    selected_arb,
    fc.subarray([
      ".item-amount",
      ".title-wrap",
      ".cont-wrap",
      "button.option-send",
      "input.user-id",
      "input.amount",
      "input.message",
      "a.action-message",
      "input.torn-btn",
      "button.close-icon",
      "a.close-act",
      "a.next-act",
      "form p",
      "a[href*='XID=']",
      ".name",
      "a.drugs-category-icon",
      "input[name='userID']",
      "input[name='tag']",
    ]),
  ])("reading any page never throws", (spec, selected, drop) => {
    const stale = build_page(spec, selected);
    for (const sel of drop) {
      for (const el of document.querySelectorAll(sel)) el.remove();
    }
    const state = first_shown(document, selected, stale);
    const { action } = press(document, selected, state);
    if (action.kind !== "none") {
      expect(document.contains(action.target)).toBe(true);
    }
  });
});

// ============================================================================
// Properties: the step list and the step numbers
// ============================================================================

// Every step the helper can show, in either layout. Open Xanax row exists
// only in the narrow layout: the page logic sets it only on a row with an
// accordion content.
const shown_arb: fc.Arbitrary<Shown> = fc
  .record({
    step: fc.constantFrom(...STEPS.map((s) => s.id)),
    narrow: fc.boolean(),
  })
  .map(({ step, narrow }) => ({ key: step, step, narrow, label: "" }));

const label_of = (id: StepId) =>
  (STEPS.find((s) => s.id === id) as (typeof STEPS)[number]).label;

// The send steps: 7 on the desktop, 8 in the narrow layout with Open Xanax
// row first. Source: the comment on STEPS and CONTEXT.md "Send Helper".
const send_steps = (narrow: boolean) => (narrow ? 8 : 7);

describe("step_list", () => {
  // Rule: the list shows the send steps in order, with the current step
  // marked once and the steps before it checked. Open Drugs shows only
  // while it is the step, and the Close after a success only then; after a
  // success every send step is checked. Source: the doc comment on
  // step_list, the comment on STEPS, and CONTEXT.md "Send Helper".
  // Precondition: Open Xanax row is a step of the narrow layout only.
  test.prop([shown_arb])(
    "the list marks the current step and checks the ones before it",
    (shown) => {
      if (shown.step === "open_row" && !shown.narrow) return;
      const list = step_list(shown);
      const extra =
        shown.step === "open_drugs" || shown.step === "close_result" ? 1 : 0;
      expect(list).toHaveLength(send_steps(shown.narrow) + extra);
      const current = list.filter((s) => s.current);
      expect(current).toEqual([
        { label: label_of(shown.step), done: false, current: true },
      ]);
      const at = list.findIndex((s) => s.current);
      list.forEach((s, i) => {
        expect(s.done).toBe(i < at);
      });
      const first_send_step = shown.narrow ? "Open Xanax row" : "Open send";
      expect(list[0]?.label).toBe(
        shown.step === "open_drugs" ? "Open Drugs" : first_send_step,
      );
      expect(list.some((s) => s.label === "Open Drugs")).toBe(
        shown.step === "open_drugs",
      );
      expect(list.some((s) => s.label === "Sent! Close")).toBe(
        shown.step === "close_result",
      );
    },
  );

  // Rule: the label's "k/N" agrees with the list. N is the number of send
  // steps in the layout. k is 0 for Open Drugs, N for the Close after a
  // success, and otherwise the place of the current step in the list.
  // Source: the comment on STEPS ("0 only when no Xanax row is visible, 1
  // to 7 for the send, and the Close after a success") and CONTEXT.md. This
  // holds for the step a page is at and for the step a press moves to.
  // Precondition: a label with a problem shows the problem, not a count.
  test.prop([send_page_arb, selected_arb])(
    "the label's step count agrees with the step list",
    (spec, selected) => {
      const stale = build_page(spec, selected);
      const state = first_shown(document, selected, stale);
      const after = press(document, selected, state).state;
      for (const shown of [state.shown, after.shown]) {
        if (shown.problem !== undefined) continue;
        const m = /^(.+) (\d+)\/(\d+)$/.exec(shown.label);
        expect(m?.[1]).toBe(label_of(shown.step));
        const n = send_steps(shown.narrow);
        const list = step_list(shown);
        const done = list.filter((s) => s.done).length;
        let k = done + 1;
        if (shown.step === "open_drugs") k = 0;
        if (shown.step === "close_result") k = n;
        expect([Number(m?.[2]), Number(m?.[3])]).toEqual([k, n]);
      }
    },
  );
});

// ============================================================================
// A whole send against a stand-in for Torn
// ============================================================================

// A stand-in for Torn's answers to clicks, from the captures and the
// example tests. Torn answers after a moment, so the answers wait in a
// queue until flush().
function torn_stand_in(selected: SelectedPlan, start_have: number) {
  let have = start_have;
  const queue: (() => void)[] = [];
  const clicks: string[] = [];
  const row = () => xanax_row() as HTMLElement;
  const answer = (el: HTMLElement): (() => void) | null => {
    if (el.matches("a.drugs-category-icon")) {
      return () => {
        (document.getElementById("drugs-items") as HTMLElement).style.display =
          "";
      };
    }
    if (el.matches(".title-wrap.ui-accordion-header")) {
      return () => {
        const c = row().querySelector(":scope > .cont-wrap") as HTMLElement;
        c.style.display = c.style.display === "none" ? "" : "none";
      };
    }
    if (el.matches("button.option-send")) {
      return () => put_panel(row(), fresh_form(have));
    }
    if (el.matches("a.action-message")) {
      return () => {
        const w = el.parentElement?.querySelector(
          ".message-wrap",
        ) as HTMLElement;
        w.style.display = w.style.display === "none" ? "" : "none";
      };
    }
    if (el.matches('input.torn-btn[value="SEND"]')) {
      const form = el.closest("form") as HTMLFormElement;
      const v = (sel: string) =>
        (form.querySelector(sel) as HTMLInputElement).value;
      const message = form.querySelector("input.message") as HTMLInputElement;
      const user = String(bracket_id_oracle(v("input.user-id")) ?? "");
      const amount = v('input[type=hidden][name="amount"]');
      const tag = shown_display(message) ? message.value : "";
      return () =>
        put_panel(
          row(),
          confirm_panel(user, amount, tag, recipient_name(selected)),
        );
    }
    if (el.matches("a.next-act")) {
      const form = el.closest("form") as HTMLFormElement;
      const v = (n: string) =>
        (form.querySelector(`input[name="${n}"]`) as HTMLInputElement).value;
      return () => {
        const amount = Number(v("amount"));
        have -= amount;
        (row().querySelector(".item-amount") as HTMLElement).textContent =
          String(have);
        put_panel(
          row(),
          result_panel(
            amount,
            Number(v("userID")),
            recipient_name(selected),
            v("tag"),
          ),
        );
      };
    }
    if (el.matches("a.close-act, button.close-icon")) {
      return () => {
        (row().querySelector(".send-act") as HTMLElement).style.display =
          "none";
      };
    }
    return null;
  };
  const on_click = (e: Event) => {
    const el = e.target as HTMLElement;
    clicks.push(el.className);
    e.preventDefault();
    const reply = answer(el);
    if (reply) queue.push(reply);
  };
  document.addEventListener("click", on_click, true);
  return {
    clicks,
    flush: () => {
      for (let f = queue.shift(); f; f = queue.shift()) f();
    },
    stop: () => document.removeEventListener("click", on_click, true),
  };
}

// The start of a send: the layout, whether Drugs and the narrow row are
// open, and how many Xanax above the total the player holds.
const start_arb = fc.record({
  narrow: fc.boolean(),
  drugs_open: fc.boolean(),
  row_open: fc.boolean(),
  spare: fc.integer({ min: 0, max: 1000 }),
});

type Start = typeof start_arb extends fc.Arbitrary<infer T> ? T : never;

// A desktop page with Drugs open and exactly enough Xanax.
const DESKTOP_START: Start = {
  narrow: false,
  drugs_open: true,
  row_open: true,
  spare: 0,
};

// Every step of the longest send: Open Drugs, Open Xanax row, and the 8
// steps from Open send to the Close after a success.
const MAX_STEPS = 10;

describe("a whole send", () => {
  // Rule: from a fresh page, pressing the helper and letting Torn answer
  // finishes the send. Each press makes at most one change on the page, and
  // a press that only moves the label is followed by one that changes the
  // page. Source: ADR 0014 ("Each press of the helper makes at most one
  // change on the page") and CONTEXT.md "Send Helper" (the steps, and the
  // success that clears the Selected Plan).
  prop_with_known_bugs(
    [start_arb, selected_arb],
    [
      {
        // The plan's message has leading, trailing, repeated, or tab
        // whitespace. Torn's result then never matches, so the send never
        // finishes. Same cause as the result property's known bug.
        issue: "https://github.com/xentac/FFScouter/issues/98",
        example: [DESKTOP_START, TRAILING_SPACE_PLAN],
        applies: (_start, selected) => irregular(selected.plan.payment.message),
      },
    ],
  )(
    "pressing through a send finishes it, one change at a time",
    (start, selected) => {
      const have = total_of(selected) + start.spare;
      build_page(
        {
          narrow: start.narrow,
          drugs_open: start.drugs_open,
          tab_empty: false,
          row: true,
          row_open: start.row_open,
          have: { n: have, commas: false },
          other_form: false,
          panel: { kind: "none" },
        },
        selected,
      );
      const torn = torn_stand_in(selected, have);
      const values = () =>
        [
          ...document.querySelectorAll<HTMLInputElement>(
            "input:not([type=hidden])",
          ),
        ].map((i) => i.value);
      try {
        let state = first_shown(document, selected);
        let idle = false;
        for (let presses = 0; presses < 2 * MAX_STEPS; presses++) {
          torn.clicks.length = 0;
          const before = values();
          const result = press(document, selected, state);
          apply(result.action);
          const after = values();
          const changes =
            torn.clicks.length + after.filter((v, i) => v !== before[i]).length;
          expect(changes).toBeLessThanOrEqual(1);
          if (changes === 0) {
            expect(idle).toBe(false);
          }
          idle = changes === 0;
          if (result.finished) return;
          torn.flush();
          state = result.state;
        }
        throw new Error(`not finished after ${2 * MAX_STEPS} presses`);
      } finally {
        torn.stop();
      }
    },
  );
});
