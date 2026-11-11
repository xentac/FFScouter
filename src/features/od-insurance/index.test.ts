// @vitest-environment jsdom
import { act, waitFor } from "@testing-library/react";
import {
  ECSTASY_PLAN,
  PLANS_RESPONSE,
  UNPAYABLE_PLAN,
  WEEKLY_PLAN,
} from "@utils/__fixtures__/od_insurance";
import { query_od_insurance_plans } from "@utils/api";
import { check_key_status } from "@utils/check_key";
import { torn_page } from "@utils/dom";
import { ffconfig } from "@utils/ffconfig";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import skeleton from "./__fixtures__/torn-markup/2026-11-12/item-category-wrap-skeleton.html?raw";
import drugsPlain from "./__fixtures__/torn-markup/2026-11-12/item-drugs-plain.html?raw";
import drugsTornTools from "./__fixtures__/torn-markup/2026-11-12/item-drugs-torntools.html?raw";
import searchXanaxTornTools from "./__fixtures__/torn-markup/2026-11-12/item-search-xanax-torntools.html?raw";
import feature, { stop_od_insurance } from "./index";

vi.mock("@utils/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@utils/api")>()),
  query_od_insurance_plans: vi.fn(),
}));

vi.mock("@utils/check_key", () => ({
  check_key_status: { auto_od_insurance_payouts: vi.fn() },
}));

vi.mock("@utils/dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@utils/dom")>()),
  torn_page: vi.fn(),
}));

// Replaces one panel of the #category-wrap skeleton with a captured panel,
// the way Torn fills a tab or the search results.
const fill_panel = (html: string) => {
  const panel = document.createElement("div");
  panel.innerHTML = html;
  const ul = panel.querySelector("ul.items-cont") as HTMLElement;
  document.getElementById(ul.id)?.replaceWith(ul);
};

const row_buttons = () =>
  [...document.querySelectorAll("[data-ff-od-slot] button")] as HTMLElement[];

const row_items = () =>
  row_buttons().map((b) => b.closest("li")?.getAttribute("data-item"));

const set_enabled = (enabled: boolean) => {
  ffconfig.od_insurance_enabled = enabled;
  act(() => {
    window.dispatchEvent(new CustomEvent("ff-config-updated"));
  });
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(torn_page).mockImplementation((page) => page === "item");
  vi.mocked(query_od_insurance_plans).mockResolvedValue({
    result: PLANS_RESPONSE,
    blank: false,
  });
  vi.mocked(check_key_status.auto_od_insurance_payouts).mockResolvedValue(
    false,
  );
  document.body.innerHTML = skeleton;
});

afterEach(async () => {
  // reset fires ff-config-updated when its commit ends, so it runs while
  // this test's feature and mocks are still in place.
  await act(() => ffconfig.reset());
  act(() => stop_od_insurance());
  document.body.innerHTML = "";
});

describe("shouldRun", () => {
  test("runs on item.php whatever the toggle says", async () => {
    await expect(feature.shouldRun()).resolves.toBe(true);
    ffconfig.od_insurance_enabled = false;
    await expect(feature.shouldRun()).resolves.toBe(true);
  });

  test("does not run on other pages", async () => {
    vi.mocked(torn_page).mockReturnValue(false);
    await expect(feature.shouldRun()).resolves.toBe(false);
  });
});

describe("rows", () => {
  test("adds buttons to the rows of the covered items only", async () => {
    fill_panel(drugsTornTools);
    await act(() => feature.run());
    await waitFor(() => expect(row_items()).toEqual(["197", "206"]));
  });

  test("a row button opens the plans modal", async () => {
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    await act(async () => row_buttons()[0]?.click());
    expect(document.querySelector("dialog")?.textContent).toContain(
      "2 Hour Ecstasy Insurance",
    );
  });

  test("shows whether the account has automatic OD detection in the modal", async () => {
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    await act(async () => row_buttons()[0]?.click());
    await waitFor(() =>
      expect(document.querySelector("dialog")?.textContent).toContain(
        "Your account is not configured for automatic OD detection.",
      ),
    );
    expect(check_key_status.auto_od_insurance_payouts).toHaveBeenCalled();
  });

  test("shows automatic OD detection as enabled when check-key says so", async () => {
    vi.mocked(check_key_status.auto_od_insurance_payouts).mockResolvedValue(
      true,
    );
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    await act(async () => row_buttons()[0]?.click());
    await waitFor(() =>
      expect(document.querySelector("dialog")?.textContent).toContain(
        "Automatic OD detection is configured for your account.",
      ),
    );
    expect(document.querySelector("dialog")?.textContent).not.toContain(
      "not configured for automatic OD detection",
    );
  });

  test("finds rows that Torn renders later, in search", async () => {
    await act(() => feature.run());
    expect(row_buttons()).toHaveLength(0);
    await act(async () => fill_panel(searchXanaxTornTools));
    await waitFor(() => expect(row_items()).toEqual(["206"]));
  });

  test("drops buttons whose row Torn replaced", async () => {
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    await act(async () => fill_panel(searchXanaxTornTools));
    await act(async () => {
      document.getElementById("drugs-items")?.remove();
    });
    await waitFor(() => expect(row_items()).toEqual(["206"]));
  });

  test("waits for #category-wrap when it is not there yet", async () => {
    document.body.innerHTML = "";
    await act(() => feature.run());
    await act(async () => {
      document.body.innerHTML = skeleton;
      fill_panel(drugsPlain);
    });
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
  });

  test("takes the items from the plans, not from a fixed list", async () => {
    vi.mocked(query_od_insurance_plans).mockResolvedValue({
      result: { ...PLANS_RESPONSE, plans: [WEEKLY_PLAN] },
      blank: false,
    });
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_items()).toEqual(["206"]));
  });

  test("adds no button for a plan whose covered item is not set", async () => {
    const unset = {
      ...ECSTASY_PLAN,
      covered_item: { item_id: null, name: null },
    };
    vi.mocked(query_od_insurance_plans).mockResolvedValue({
      result: { ...PLANS_RESPONSE, plans: [unset, WEEKLY_PLAN] },
      blank: false,
    });
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_items()).toEqual(["206"]));
  });

  test("moves the buttons when a reload changes the covered items", async () => {
    vi.mocked(query_od_insurance_plans).mockResolvedValue({
      result: { ...PLANS_RESPONSE, plans: [WEEKLY_PLAN] },
      blank: false,
    });
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_items()).toEqual(["206"]));

    // The stored list goes stale, so opening the modal asks again.
    localStorage.clear();
    vi.mocked(query_od_insurance_plans).mockResolvedValue({
      result: { ...PLANS_RESPONSE, plans: [ECSTASY_PLAN] },
      blank: false,
    });
    await act(async () => row_buttons()[0]?.click());
    await waitFor(() => expect(row_items()).toEqual(["197"]));
    expect(document.querySelectorAll("[data-ff-od]")).toHaveLength(1);
    expect(document.querySelector("dialog")).not.toBeNull();
  });

  test("adds no buttons when the plans fail to load and none are stored", async () => {
    vi.mocked(query_od_insurance_plans).mockRejectedValue(new Error("down"));
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() =>
      expect(query_od_insurance_plans).toHaveBeenCalledOnce(),
    );
    await act(async () => {});
    expect(row_buttons()).toHaveLength(0);
  });

  test("removes the buttons when no plan is payable", async () => {
    vi.mocked(query_od_insurance_plans).mockResolvedValue({
      result: { ...PLANS_RESPONSE, plans: [UNPAYABLE_PLAN] },
      blank: false,
    });
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() =>
      expect(query_od_insurance_plans).toHaveBeenCalledOnce(),
    );
    await waitFor(() => expect(row_buttons()).toHaveLength(0));
  });
});

describe("toggle", () => {
  test("off at load: nothing is added and nothing is fetched", async () => {
    ffconfig.od_insurance_enabled = false;
    fill_panel(drugsPlain);
    await act(() => feature.run());
    expect(row_buttons()).toHaveLength(0);
    expect(document.getElementById("ffscouter-od-insurance")).toBeNull();
    expect(query_od_insurance_plans).not.toHaveBeenCalled();
  });

  test("turning it on adds the buttons without a reload", async () => {
    ffconfig.od_insurance_enabled = false;
    fill_panel(drugsPlain);
    await act(() => feature.run());
    set_enabled(true);
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
  });

  test("turning it off removes buttons, marks and modal, and stops watching", async () => {
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    await act(async () => row_buttons()[0]?.click());
    expect(document.querySelector("dialog")).not.toBeNull();

    set_enabled(false);
    expect(row_buttons()).toHaveLength(0);
    expect(document.querySelector("[data-ff-od]")).toBeNull();
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.getElementById("ffscouter-od-insurance")).toBeNull();

    await act(async () => fill_panel(searchXanaxTornTools));
    expect(document.querySelector("[data-ff-od-slot]")).toBeNull();
  });

  test("plans that arrive after it turns off change nothing", async () => {
    let resolve_plans: (v: {
      result: typeof PLANS_RESPONSE;
      blank: false;
    }) => void = () => {};
    vi.mocked(query_od_insurance_plans).mockReturnValue(
      new Promise((resolve) => {
        resolve_plans = resolve;
      }),
    );
    fill_panel(drugsPlain);
    await act(() => feature.run());
    set_enabled(false);
    await act(async () =>
      resolve_plans({ result: PLANS_RESPONSE, blank: false }),
    );
    expect(document.querySelector("[data-ff-od-slot]")).toBeNull();
    expect(document.querySelector("[data-ff-od]")).toBeNull();
    expect(document.getElementById("ffscouter-od-insurance")).toBeNull();
  });

  test("Hide OD Insurance in the modal turns the feature off and saves it", async () => {
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    await act(async () => row_buttons()[0]?.click());

    const hide = [...document.querySelectorAll("dialog button")].find(
      (b) => b.textContent === "Hide OD Insurance",
    ) as HTMLElement;
    await act(async () => hide.click());

    expect(ffconfig.od_insurance_enabled).toBe(false);
    expect(row_buttons()).toHaveLength(0);
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.getElementById("ffscouter-od-insurance")).toBeNull();
    expect(document.getElementById("ffscouter-toast")?.textContent).toContain(
      "OD Insurance hidden",
    );

    await act(async () => fill_panel(searchXanaxTornTools));
    expect(document.querySelector("[data-ff-od-slot]")).toBeNull();
  });

  test("toggling back and forth leaves one button per row", async () => {
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await act(() => feature.run());
    for (const enabled of [false, true, false, true]) set_enabled(enabled);
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    expect(document.querySelectorAll("[data-ff-od-slot]")).toHaveLength(2);
    expect(document.querySelectorAll("#ffscouter-od-insurance")).toHaveLength(
      1,
    );
  });
});

describe("Send Helper", () => {
  const helper_region = () =>
    document.querySelector('section[aria-label="OD Insurance Send Helper"]');
  const helper_button = (name: string) =>
    [...(helper_region()?.querySelectorAll("button") ?? [])].find(
      (b) => b.textContent === name || b.getAttribute("aria-label") === name,
    ) as HTMLElement;

  // Opens the modal from a row and picks the 7 Day plan with the helper.
  const pick_weekly = async () => {
    fill_panel(drugsPlain);
    await act(() => feature.run());
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    await act(async () => row_buttons()[0]?.click());
    const weekly = document.querySelector(
      'fieldset[aria-label="7 Day Xanax Insurance"]',
    ) as HTMLElement;
    const pick = [...weekly.querySelectorAll("button")].find(
      (b) => b.textContent === "Buy with helper",
    ) as HTMLElement;
    await act(async () => pick.click());
  };

  test("a pick closes the modal and shows the helper at the first step", async () => {
    await pick_weekly();
    expect(document.querySelector("dialog")).toBeNull();
    expect(helper_button("Open send 1/7")).toBeTruthy();
  });

  test("a press does the shown step on the page", async () => {
    await pick_weekly();
    const send = document.querySelector(
      '#drugs-items > li[data-item="206"] button.option-send',
    ) as HTMLElement;
    const clicked = vi.fn();
    send.addEventListener("click", clicked);
    await act(async () => helper_button("Open send 1/7").click());
    expect(clicked).toHaveBeenCalledOnce();
    expect(helper_button("Fill recipient 2/7")).toBeTruthy();
  });

  test("the X clears the Selected Plan", async () => {
    await pick_weekly();
    await act(async () => helper_button("Cancel the send").click());
    expect(helper_region()).toBeNull();
  });

  test("turning the feature off removes the helper", async () => {
    await pick_weekly();
    set_enabled(false);
    expect(helper_region()).toBeNull();
    set_enabled(true);
    await waitFor(() => expect(row_buttons()).toHaveLength(2));
    expect(helper_region()).toBeNull();
  });
});
