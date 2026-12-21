// @vitest-environment jsdom

// Torn's faction pages are hash-routed, so the faction feature re-runs its
// page setup on every navigation while the page's lists stay in the DOM.
// Setup that adds an observer each time, without removing the last one,
// makes every later change on the page cost one more callback per click
// (#137). These tests count the observers still watching each list after
// repeated navigations.

import { ffconfig } from "@utils/ffconfig";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import factionFeature from "./index";

const navigationListeners: (() => void)[] = [];

vi.mock("@utils/dom", async (importOriginal) => {
  const original = await importOriginal<typeof import("@utils/dom")>();
  return {
    ...original,
    on_navigation: vi.fn((callback: () => void) => {
      navigationListeners.push(callback);
      return () => {
        const index = navigationListeners.indexOf(callback);
        if (index > -1) navigationListeners.splice(index, 1);
      };
    }),
  };
});

vi.mock("@utils/ffscouter", () => ({
  ffscouter: {
    get: vi.fn(() => new Promise(() => {})),
    get_flights: vi.fn(() => new Promise(() => {})),
    clear_flight_cache: vi.fn(),
    complete: vi.fn(),
  },
}));

vi.mock("@utils/check_key", () => ({
  check_key_status: { is_premium: vi.fn() },
}));

// The node each live (observing, not disconnected) observer watches.
const watching = new Map<MutationObserver, Node>();
const Original = globalThis.MutationObserver;

class CountingObserver extends Original {
  override observe(target: Node, options?: MutationObserverInit) {
    watching.set(this, target);
    super.observe(target, options);
  }
  override disconnect() {
    watching.delete(this);
    super.disconnect();
  }
}

const observers_on = (node: Node) =>
  [...watching.values()].filter((t) => t === node).length;

const settle = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

const navigate = async (times: number) => {
  for (let i = 0; i < times; i++) {
    for (const listener of navigationListeners) listener();
    await settle();
  }
};

beforeEach(async () => {
  document.body.innerHTML = "";
  watching.clear();
  navigationListeners.length = 0;
  await ffconfig.reset();
  vi.stubGlobal("MutationObserver", CountingObserver);
  vi.stubGlobal("location", {
    href: "https://www.torn.com/factions.php?step=your",
    search: "?step=your",
    hash: "",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("navigating within the faction page keeps one observer on the war list", async () => {
  const warList = document.createElement("ul");
  warList.id = "faction_war_list_id";
  document.body.appendChild(warList);

  await factionFeature.run();
  await settle();
  expect(observers_on(warList)).toBe(1);

  await navigate(5);
  expect(observers_on(warList)).toBe(1);
});

test("navigating within the faction page keeps one observer on the chain attacks list", async () => {
  const chainList = document.createElement("div");
  chainList.className = "chain-attacks-list";
  document.body.appendChild(chainList);

  await factionFeature.run();
  await settle();
  expect(observers_on(chainList)).toBe(1);

  await navigate(5);
  expect(observers_on(chainList)).toBe(1);
});
