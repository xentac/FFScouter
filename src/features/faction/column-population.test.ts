// @vitest-environment jsdom

import * as fs from "node:fs";
import * as path from "node:path";
import { check_key_status } from "@utils/check_key";
import {
  FactionsColDisplay,
  ffconfig,
  WarQuickAttackAction,
} from "@utils/ffconfig";
import { ffscouter } from "@utils/ffscouter";
import type { FFDataComplete, PlayerId } from "@utils/types";
import { beforeEach, expect, test, vi } from "vitest";
import { apply_ff_columns, poll_traveling_flights } from "./column-population";

vi.mock("@utils/ffscouter", () => {
  return {
    ffscouter: {
      get: vi.fn(),
      get_flights: vi.fn(),
      clear_flight_cache: vi.fn(),
      complete: vi.fn(),
    },
  };
});

vi.mock("@utils/check_key", () => {
  return {
    check_key_status: {
      is_premium: vi.fn(),
    },
  };
});

beforeEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  localStorage.clear();
});

// Minimal FFDataComplete fixture for tests that only assert on FF/estimate
// rendering, not on any other field.
function mock_ff_data(
  fair_fight: number,
  bs_estimate: number,
  bs_estimate_human: string,
): FFDataComplete {
  return {
    player_id: 111 as PlayerId,
    no_data: false,
    fair_fight,
    last_updated: Date.now() / 1000,
    bs_estimate,
    bs_estimate_human,
    bss_public: 1,
    source: "bss",
    premium_insights_available: false,
    available_estimates: {
      bss: {
        bss_public: 1,
        bs_estimate,
        bs_estimate_human,
        last_updated: Date.now() / 1000,
        fair_fight,
      },
      premium: null,
      spies: null,
    },
    spies: [],
  };
}

test("apply_ff_columns injects FF column header and cells when configured to FAIR_FIGHT", async () => {
  ffconfig.factions_col_display = FactionsColDisplay.FAIR_FIGHT;

  vi.mocked(ffscouter.get).mockImplementation(async (id) => {
    if (id === 111) {
      return {
        player_id: 111,
        no_data: false,
        fair_fight: 2.5,
        last_updated: Date.now() / 1000,
        bs_estimate: 1000000,
        bs_estimate_human: "1M",
        bss_public: 1,
        source: "bss",
        premium_insights_available: false,
        available_estimates: {
          bss: {
            bss_public: 1,
            bs_estimate: 1000000,
            bs_estimate_human: "1M",
            last_updated: Date.now() / 1000,
            fair_fight: 2.5,
          },
          premium: null,
          spies: null,
        },
        spies: [],
      };
    }
    return {
      player_id: id as PlayerId,
      no_data: true,
    };
  });

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-header">
      <li class="member">Member</li>
      <li class="lvl">Lvl</li>
    </ul>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
      </li>
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=222">Player 222</a></div>
        <div class="lvl">60</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  await apply_ff_columns(container);

  const header = container.querySelector(".ffscouter-header");
  expect(header).not.toBeNull();
  expect(header?.textContent).toBe("FF");

  const cells = container.querySelectorAll(".ffscouter-cell");
  expect(cells.length).toBe(2);

  const cell0 = cells[0] as HTMLElement;
  const cell1 = cells[1] as HTMLElement;
  expect(cell0.textContent).toBe("2.50");
  expect(cell0.style.backgroundColor).not.toBe("");

  expect(cell1.textContent).toBe("-");
});

test("apply_ff_columns injects Est column header and cells with distribution tooltip when configured to BATTLE_STATS", async () => {
  ffconfig.factions_col_display = FactionsColDisplay.BATTLE_STATS;

  vi.mocked(ffscouter.get).mockImplementation(async (id) => {
    if (id === 111) {
      return {
        player_id: 111,
        no_data: false,
        fair_fight: 4.5,
        last_updated: Date.now() / 1000,
        bs_estimate: 2000000,
        bs_estimate_human: "2M",
        bss_public: 1,
        source: "bss",
        premium_insights_available: true,
        available_estimates: {
          bss: {
            bss_public: 1,
            bs_estimate: 2000000,
            bs_estimate_human: "2M",
            last_updated: Date.now() / 1000,
            fair_fight: 4.5,
          },
          premium: null,
          spies: null,
        },
        spies: [],
        distribution: {
          last_updated: Date.now() / 1000,
          distribution_human: "Strength: 50%, Speed: 20%",
          stats_percentage: {},
        },
      };
    }
    return {
      player_id: id as PlayerId,
      no_data: true,
    };
  });

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-header">
      <li class="member">Member</li>
      <li class="lvl">Lvl</li>
    </ul>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  await apply_ff_columns(container);

  const header = container.querySelector(".ffscouter-header");
  expect(header).not.toBeNull();
  expect(header?.textContent).toBe("Est");

  const cells = container.querySelectorAll(".ffscouter-cell");
  expect(cells.length).toBe(1);

  const cell0 = cells[0] as HTMLElement;
  expect(cell0.textContent).toBe("2M");
  expect(cell0.title).toContain("Top Stats: Strength: 50%, Speed: 20%");
});

test("apply_ff_columns shows the distribution tooltip and stat badges in FAIR_FIGHT mode too, not just BATTLE_STATS", async () => {
  ffconfig.factions_col_display = FactionsColDisplay.FAIR_FIGHT;

  vi.mocked(ffscouter.get).mockImplementation(async (id) => {
    if (id === 111) {
      return {
        player_id: 111,
        no_data: false,
        fair_fight: 2.5,
        last_updated: Date.now() / 1000,
        bs_estimate: 1000000,
        bs_estimate_human: "1M",
        bss_public: 1,
        source: "bss",
        premium_insights_available: false,
        available_estimates: {
          bss: {
            bss_public: 1,
            bs_estimate: 1000000,
            bs_estimate_human: "1M",
            last_updated: Date.now() / 1000,
            fair_fight: 2.5,
          },
          premium: null,
          spies: null,
        },
        spies: [],
        distribution: {
          last_updated: Date.now() / 1000,
          distribution_human: "Strength: 80%, Speed: 75%",
          stats_percentage: { strength: 80, speed: 75 },
        },
      };
    }
    return { player_id: id as PlayerId, no_data: true };
  });

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-header">
      <li class="member">Member</li>
      <li class="lvl">Lvl</li>
    </ul>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  await apply_ff_columns(container);

  const cell = container.querySelector(".ffscouter-cell") as HTMLElement;
  expect(cell.title).toContain("Top Stats: Strength: 80%, Speed: 75%");

  // strength (80) and speed (75) are within 10 points, so both show —
  // higher (strength) on the left, lower (speed) on the right.
  const badges = cell.querySelectorAll(".ffscouter-stat-badge");
  expect(badges.length).toBe(2);
  expect(badges[0]?.classList.contains("ffscouter-stat-badge--left")).toBe(
    true,
  );
  expect(badges[0]?.getAttribute("aria-label")).toBe("Strength");
  expect(badges[1]?.classList.contains("ffscouter-stat-badge--right")).toBe(
    true,
  );
  expect(badges[1]?.getAttribute("aria-label")).toBe("Speed");
});

test("apply_ff_columns hides stat badges (but keeps the tooltip) when stat_distribution_badge_enabled is off", async () => {
  ffconfig.factions_col_display = FactionsColDisplay.FAIR_FIGHT;
  ffconfig.stat_distribution_badge_enabled = false;

  vi.mocked(ffscouter.get).mockResolvedValue({
    player_id: 111 as PlayerId,
    no_data: false,
    fair_fight: 2.5,
    last_updated: Date.now() / 1000,
    bs_estimate: 1000000,
    bs_estimate_human: "1M",
    bss_public: 1,
    source: "bss",
    premium_insights_available: false,
    available_estimates: {
      bss: {
        bss_public: 1,
        bs_estimate: 1000000,
        bs_estimate_human: "1M",
        last_updated: Date.now() / 1000,
        fair_fight: 2.5,
      },
      premium: null,
      spies: null,
    },
    spies: [],
    distribution: {
      last_updated: Date.now() / 1000,
      distribution_human: "Strength: 80%",
      stats_percentage: { strength: 80 },
    },
  });

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-header">
      <li class="member">Member</li>
      <li class="lvl">Lvl</li>
    </ul>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  await apply_ff_columns(container);

  const cell = container.querySelector(".ffscouter-cell") as HTMLElement;
  expect(cell.title).toContain("Top Stats: Strength: 80%");
  expect(cell.querySelectorAll(".ffscouter-stat-badge").length).toBe(0);
});

test("faction features react to ff-config-updated events", async () => {
  ffconfig.factions_col_display = FactionsColDisplay.FAIR_FIGHT;

  vi.mocked(ffscouter.get).mockResolvedValue(mock_ff_data(3.2, 4000000, "4M"));

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-header">
      <li class="member">Member</li>
      <li class="lvl">Lvl</li>
    </ul>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  // Initialize and check starting state
  await apply_ff_columns(container);
  const header = container.querySelector(".ffscouter-header");
  const cell = container.querySelector(".ffscouter-cell");
  expect(header?.textContent).toBe("FF");
  expect(cell?.textContent).toBe("3.20");

  // Mock global feature registration or listen to updates directly as Faction Feature does
  const onConfigUpdated = () => {
    apply_ff_columns(container);
  };
  window.addEventListener("ff-config-updated", onConfigUpdated);

  try {
    // Switch display setting and fire updated event
    ffconfig.factions_col_display = FactionsColDisplay.BATTLE_STATS;
    window.dispatchEvent(new CustomEvent("ff-config-updated"));

    // Give microtasks time to run
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(header?.textContent).toBe("Est");
    expect(cell?.textContent).toBe("4M");
  } finally {
    window.removeEventListener("ff-config-updated", onConfigUpdated);
  }
});

test("apply_ff_columns removes elements when configured to NONE but populates datasets for sorting", async () => {
  ffconfig.factions_col_display = FactionsColDisplay.NONE;

  vi.mocked(ffscouter.get).mockResolvedValue(mock_ff_data(3.5, 5000000, "5M"));

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-header">
      <li class="member">Member</li>
      <li class="lvl">Lvl</li>
    </ul>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  // Apply with NONE first: should not inject header or cell, but should set dataset values
  await apply_ff_columns(container);

  const header = container.querySelector(".ffscouter-header");
  const cell = container.querySelector(".ffscouter-cell");
  expect(header).toBeNull();
  expect(cell).toBeNull();

  const row = container.querySelector(".table-row") as HTMLElement;
  expect(row.dataset["ffValue"]).toBe("3.5");
  expect(row.dataset["estValue"]).toBe("5000000");

  // Now change config to FAIR_FIGHT to inject elements
  ffconfig.factions_col_display = FactionsColDisplay.FAIR_FIGHT;
  await apply_ff_columns(container);

  expect(container.querySelector(".ffscouter-header")).not.toBeNull();
  expect(container.querySelector(".ffscouter-cell")).not.toBeNull();

  // Switch back to NONE: elements should be removed from the DOM
  ffconfig.factions_col_display = FactionsColDisplay.NONE;
  await apply_ff_columns(container);

  expect(container.querySelector(".ffscouter-header")).toBeNull();
  expect(container.querySelector(".ffscouter-cell")).toBeNull();
  // Dataset values should still remain populated for sorting/filtering
  expect(row.dataset["ffValue"]).toBe("3.5");
  expect(row.dataset["estValue"]).toBe("5000000");
});

test("apply_ff_columns supports configurable display via real DOM elements when members-list is inside .faction-war", async () => {
  // Configured to display FAIR_FIGHT war columns by default
  ffconfig.war_col_display = FactionsColDisplay.FAIR_FIGHT;
  ffconfig.war_quick_attack_action = WarQuickAttackAction.NEW_TAB;

  vi.mocked(ffscouter.get).mockResolvedValue(mock_ff_data(3.5, 5000000, "5M"));

  const factionWar = document.createElement("div");
  factionWar.className = "faction-war";

  const list = document.createElement("div");
  list.className = "members-list";
  list.innerHTML = `
    <div class="white-grad">
      <div class="member">Member</div>
      <div class="level">Lvl</div>
    </div>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="level">50</div>
        <div class="icons"><img src="" alt="Offline" /></div>
      </li>
    </ul>
  `;
  factionWar.appendChild(list);
  document.body.appendChild(factionWar);

  await apply_ff_columns(list);

  // 1. Columns should be injected as standard physical nodes in war mode
  const header = list.querySelector(".ffscouter-header") as HTMLElement;
  expect(header).not.toBeNull();
  expect(header.textContent).toBe("FF");
  expect(header.tagName).toBe("DIV");

  const cell = list.querySelector(".ffscouter-cell") as HTMLElement;
  expect(cell).not.toBeNull();
  expect(cell.textContent).toBe("3.50");
  expect(cell.style.backgroundColor).not.toBe("");
  expect(cell.style.color).not.toBe("");
  expect(cell.tagName).toBe("DIV");
  expect(cell.onclick).toBeTypeOf("function");

  // Check same tab preference
  ffconfig.war_quick_attack_action = WarQuickAttackAction.CURRENT;
  await apply_ff_columns(list);

  const cellSameTab = list.querySelector(".ffscouter-cell") as HTMLElement;
  expect(cellSameTab.onclick).toBeTypeOf("function");

  // Reset to default new_tab
  ffconfig.war_quick_attack_action = WarQuickAttackAction.NEW_TAB;

  const row = list.querySelector(".table-row") as HTMLElement;
  expect(row.dataset["ffValue"]).toBe("3.5");

  // 2. If configured to NONE, physical elements should be removed from the DOM
  ffconfig.war_col_display = FactionsColDisplay.NONE;
  await apply_ff_columns(list);

  expect(list.querySelector(".ffscouter-header")).toBeNull();
  expect(list.querySelector(".ffscouter-cell")).toBeNull();
});

test("ffscouter-cell click diagnostic detects a stale id binding when the row's DOM content changes without a repopulation", async () => {
  // apply_ff_columns is only re-run on a full list swap (see index.ts's
  // setup_reapply_watcher), not on every in-place data tick, so cell.onclick's
  // captured rp.player_id can survive past a point where the row's own
  // content has moved on. This test forces that by mutating the row's honor
  // link after population, without calling apply_ff_columns again, and
  // documents current behavior: the click still fires for the STALE id, but
  // the diagnostic log correctly flags the mismatch against a fresh
  // re-resolution of the row.
  ffconfig.war_col_display = FactionsColDisplay.FAIR_FIGHT;
  ffconfig.war_quick_attack_action = WarQuickAttackAction.NEW_TAB;

  vi.mocked(ffscouter.get).mockResolvedValue(mock_ff_data(3.5, 5000000, "5M"));

  const factionWar = document.createElement("div");
  factionWar.className = "faction-war";

  const list = document.createElement("div");
  list.className = "members-list";
  list.innerHTML = `
    <div class="white-grad">
      <div class="member">Member</div>
      <div class="level">Lvl</div>
    </div>
    <ul class="table-body">
      <li class="table-row" data-player_id="111">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="level">50</div>
      </li>
    </ul>
  `;
  factionWar.appendChild(list);
  document.body.appendChild(factionWar);

  await apply_ff_columns(list);

  const row = list.querySelector(".table-row") as HTMLElement;
  const cell = list.querySelector(".ffscouter-cell") as HTMLElement;

  // Simulate the row's DOM node being reused for a different player without
  // apply_ff_columns ever running again for it.
  const honorLink = row.querySelector("a") as HTMLAnchorElement;
  honorLink.href = "/profiles.php?XID=222";

  const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
  const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

  cell.click();

  expect(openSpy).toHaveBeenCalledWith(
    "https://www.torn.com/page.php?sid=attack&user2ID=111",
    "_blank",
  );

  const lastInfoCall = infoSpy.mock.calls.at(-1);
  expect(lastInfoCall?.at(-1)).toEqual({
    staleClosurePlayerId: 111,
    freshPlayerId: 222,
    stale: true,
  });
});

test("poll_traveling_flights adds data-earliest-arrival and data-latest-arrival to traveling players if user is premium", async () => {
  vi.mocked(check_key_status.is_premium).mockResolvedValue(true);
  vi.mocked(ffscouter.get_flights).mockResolvedValue({
    player_id: 111,
    current: {
      takeoff_time: 1700000000,
      status_description: "Traveling to Japan",
      earliest_arrival_time: 1700005000,
      latest_arrival_time: 1700006000,
      travel_method: "Airline",
      book_likely_being_used: false,
    },
    recent_flights: [],
  });

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-body">
      <li class="enemy" id="enemy-1">
        <div class="member"><a href="/profiles.php?XID=111">Enemy 111</a></div>
        <div class="status">Traveling</div>
      </li>
      <li class="your" id="your-1">
        <div class="member"><a href="/profiles.php?XID=222">Your 222</a></div>
        <div class="status">Okay</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  await poll_traveling_flights(container);

  const enemyRow = container.querySelector("#enemy-1") as HTMLElement;
  const yourRow = container.querySelector("#your-1") as HTMLElement;

  expect(enemyRow.getAttribute("data-earliest-arrival")).toBe("1700005000");
  expect(enemyRow.getAttribute("data-latest-arrival")).toBe("1700006000");

  expect(yourRow.getAttribute("data-earliest-arrival")).toBeNull();
  expect(yourRow.getAttribute("data-latest-arrival")).toBeNull();

  // Test that if status changes, attributes are removed
  const statusCell = enemyRow.querySelector(".status") as HTMLElement;
  statusCell.textContent = "Okay";
  await poll_traveling_flights(container);

  expect(enemyRow.getAttribute("data-earliest-arrival")).toBeNull();
  expect(enemyRow.getAttribute("data-latest-arrival")).toBeNull();

  container.remove();
});

test("poll_traveling_flights clears the cached flight of every player who is not traveling", async () => {
  vi.mocked(check_key_status.is_premium).mockResolvedValue(true);
  vi.mocked(ffscouter.get_flights).mockResolvedValue({
    player_id: 111,
    current: null,
    recent_flights: [],
  });

  const statuses: [PlayerId, string][] = [
    [111, "Traveling"],
    [222, "Okay"],
    [333, "Hospital"],
    [444, "Abroad"],
  ];
  const container = document.createElement("div");
  container.innerHTML = statuses
    .map(
      ([id, status]) => `
        <div class="enemy" data-earliest-arrival="1" data-latest-arrival="2">
          <a href="/profiles.php?XID=${id}">Player ${id}</a>
          <div class="status">${status}</div>
        </div>`,
    )
    .join("");
  document.body.appendChild(container);

  await poll_traveling_flights(container);

  const cleared = vi
    .mocked(ffscouter.clear_flight_cache)
    .mock.calls.map(([id]) => id);
  expect(cleared).toEqual([222, 333, 444]);
  expect(vi.mocked(ffscouter.get_flights).mock.calls).toEqual([[111]]);
  expect(container.querySelector("[data-earliest-arrival]")).toBeNull();
  expect(container.querySelector("[data-latest-arrival]")).toBeNull();
});

test("poll_traveling_flights does not add data-earliest-arrival and data-latest-arrival if user is NOT premium", async () => {
  vi.mocked(check_key_status.is_premium).mockResolvedValue(false);

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <ul class="table-body">
      <li class="enemy" id="enemy-1" data-earliest-arrival="1700005000" data-latest-arrival="1700006000">
        <div class="member"><a href="/profiles.php?XID=111">Enemy 111</a></div>
        <div class="status">Traveling</div>
      </li>
    </ul>
  `;
  document.body.appendChild(container);

  await poll_traveling_flights(container);

  const enemyRow = container.querySelector("#enemy-1") as HTMLElement;
  expect(enemyRow.getAttribute("data-earliest-arrival")).toBeNull();
  expect(enemyRow.getAttribute("data-latest-arrival")).toBeNull();

  container.remove();
});

test("columns are correctly hidden via display none when data-attributes are set on .faction-war", async () => {
  // 1. Read and inject the stylesheet styles.css into JSDOM head
  const cssPath = path.resolve(__dirname, "../../ui/styles.css");
  const cssContent = fs.readFileSync(cssPath, "utf-8");
  const styleEl = document.createElement("style");
  styleEl.textContent = cssContent;
  document.head.appendChild(styleEl);

  // 2. Configured to display FAIR_FIGHT war columns by default
  ffconfig.war_col_display = FactionsColDisplay.FAIR_FIGHT;

  vi.mocked(ffscouter.get).mockResolvedValue(mock_ff_data(3.5, 5000000, "5M"));

  // 3. Create the table inside faction-war wrapper
  const factionWar = document.createElement("div");
  factionWar.className = "faction-war";

  const list = document.createElement("div");
  list.className = "members-list";
  list.innerHTML = `
    <div class="white-grad">
      <div class="member">Member</div>
      <div class="level">Lvl</div>
      <div class="status">Status</div>
      <div class="points">Points</div>
    </div>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="level">50</div>
        <div class="status">Idle</div>
        <div class="points">10</div>
      </li>
    </ul>
  `;
  factionWar.appendChild(list);
  document.body.appendChild(factionWar);

  // 4. Inject the columns
  await apply_ff_columns(list);

  // Get reference to original elements and injected elements
  const originalHeaderLvl = list.querySelector(
    ".white-grad > .level:not(.ffscouter-header)",
  ) as HTMLElement;
  const originalCellLvl = list.querySelector(
    ".table-row > .level:not(.ffscouter-cell)",
  ) as HTMLElement;
  const originalHeaderStatus = list.querySelector(
    ".white-grad > .status",
  ) as HTMLElement;
  const originalCellStatus = list.querySelector(
    ".table-row > .status",
  ) as HTMLElement;
  const originalHeaderPoints = list.querySelector(
    ".white-grad > .points",
  ) as HTMLElement;
  const originalCellPoints = list.querySelector(
    ".table-row > .points",
  ) as HTMLElement;

  const injectedHeader = list.querySelector(".ffscouter-header") as HTMLElement;
  const injectedCell = list.querySelector(".ffscouter-cell") as HTMLElement;

  // Verify display is not "none" initially
  expect(window.getComputedStyle(originalHeaderLvl).display).not.toBe("none");
  expect(window.getComputedStyle(originalCellLvl).display).not.toBe("none");
  expect(window.getComputedStyle(originalHeaderStatus).display).not.toBe(
    "none",
  );
  expect(window.getComputedStyle(originalCellStatus).display).not.toBe("none");
  expect(window.getComputedStyle(originalHeaderPoints).display).not.toBe(
    "none",
  );
  expect(window.getComputedStyle(originalCellPoints).display).not.toBe("none");
  expect(window.getComputedStyle(injectedHeader).display).not.toBe("none");
  expect(window.getComputedStyle(injectedCell).display).not.toBe("none");

  // Test Level Hiding
  factionWar.setAttribute("data-ffscouter-hide-level", "true");
  expect(window.getComputedStyle(originalHeaderLvl).display).toBe("none");
  expect(window.getComputedStyle(originalCellLvl).display).toBe("none");
  expect(window.getComputedStyle(injectedHeader).display).not.toBe("none");
  expect(window.getComputedStyle(injectedCell).display).not.toBe("none");

  // Test Status Hiding
  factionWar.setAttribute("data-ffscouter-hide-status", "true");
  expect(window.getComputedStyle(originalHeaderStatus).display).toBe("none");
  expect(window.getComputedStyle(originalCellStatus).display).toBe("none");

  // Test Points Hiding
  factionWar.setAttribute("data-ffscouter-hide-score", "true");
  expect(window.getComputedStyle(originalHeaderPoints).display).toBe("none");
  expect(window.getComputedStyle(originalCellPoints).display).toBe("none");

  // Cleanup
  document.head.removeChild(styleEl);
  document.body.removeChild(factionWar);
});

test("column widths are correctly reduced when custom columns are active and level is visible", async () => {
  // 1. Read and inject the stylesheet styles.css into JSDOM head
  const cssPath = path.resolve(__dirname, "../../ui/styles.css");
  const cssContent = fs.readFileSync(cssPath, "utf-8");
  const styleEl = document.createElement("style");
  styleEl.textContent = cssContent;
  document.head.appendChild(styleEl);

  // 2. Create the table inside faction-war wrapper
  const factionWar = document.createElement("div");
  factionWar.className = "faction-war";

  const list = document.createElement("div");
  list.className = "members-list";
  list.innerHTML = `
    <div class="white-grad">
      <div class="member">Member</div>
      <div class="level">Lvl</div>
      <div class="status">Status</div>
      <div class="points">Points</div>
    </div>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="level">50</div>
        <div class="status">Idle</div>
        <div class="points">10</div>
      </li>
    </ul>
  `;
  factionWar.appendChild(list);
  document.body.appendChild(factionWar);

  // Get reference to original elements
  const originalHeaderMember = list.querySelector(
    ".white-grad > .member",
  ) as HTMLElement;
  const originalCellMember = list.querySelector(
    ".table-row > .member",
  ) as HTMLElement;
  const originalHeaderLvl = list.querySelector(
    ".white-grad > .level",
  ) as HTMLElement;
  const originalCellLvl = list.querySelector(
    ".table-row > .level",
  ) as HTMLElement;
  const originalHeaderStatus = list.querySelector(
    ".white-grad > .status",
  ) as HTMLElement;
  const originalCellStatus = list.querySelector(
    ".table-row > .status",
  ) as HTMLElement;

  // A. Initially, with display = NONE, they should not have reduced widths
  ffconfig.war_col_display = FactionsColDisplay.NONE;
  await apply_ff_columns(list);

  expect(factionWar.getAttribute("data-ffscouter-col-display")).toBe("none");
  expect(window.getComputedStyle(originalHeaderMember).width).toBe("auto");
  expect(window.getComputedStyle(originalHeaderLvl).width).toBe("auto");

  // B. With display = FAIR_FIGHT, they should have reduced widths
  ffconfig.war_col_display = FactionsColDisplay.FAIR_FIGHT;
  await apply_ff_columns(list);

  expect(factionWar.getAttribute("data-ffscouter-col-display")).toBe(
    "fair_fight",
  );
  expect(window.getComputedStyle(originalHeaderMember).width).toBe("auto");
  expect(window.getComputedStyle(originalCellMember).width).toBe("auto");
  expect(window.getComputedStyle(originalHeaderLvl).width).toBe("29px");
  expect(window.getComputedStyle(originalCellLvl).width).toBe("29px");
  expect(window.getComputedStyle(originalHeaderStatus).width).toBe("50px");
  expect(window.getComputedStyle(originalCellStatus).width).toBe("50px");

  const originalHeaderPoints = list.querySelector(
    ".white-grad > .points",
  ) as HTMLElement;
  const originalCellPoints = list.querySelector(
    ".table-row > .points",
  ) as HTMLElement;
  expect(window.getComputedStyle(originalHeaderPoints).width).toBe("38px");
  expect(window.getComputedStyle(originalCellPoints).width).toBe("38px");

  // C. With display = BATTLE_STATS, they should have reduced widths
  ffconfig.war_col_display = FactionsColDisplay.BATTLE_STATS;
  await apply_ff_columns(list);

  expect(factionWar.getAttribute("data-ffscouter-col-display")).toBe(
    "battle_stats",
  );
  expect(window.getComputedStyle(originalHeaderMember).width).toBe("auto");
  expect(window.getComputedStyle(originalCellMember).width).toBe("auto");
  expect(window.getComputedStyle(originalHeaderLvl).width).toBe("29px");
  expect(window.getComputedStyle(originalCellLvl).width).toBe("29px");
  expect(window.getComputedStyle(originalHeaderStatus).width).toBe("50px");
  expect(window.getComputedStyle(originalCellStatus).width).toBe("50px");
  expect(window.getComputedStyle(originalHeaderPoints).width).toBe("38px");
  expect(window.getComputedStyle(originalCellPoints).width).toBe("38px");

  // D. If level is hidden, they should NOT have reduced widths (and default to native sizes)
  factionWar.setAttribute("data-ffscouter-hide-level", "true");
  expect(window.getComputedStyle(originalHeaderLvl).display).toBe("none");

  // Cleanup
  document.head.removeChild(styleEl);
  document.body.removeChild(factionWar);
});

test("regular member list position column shrinks to fit the injected column", async () => {
  // 1. Read and inject the stylesheet styles.css into JSDOM head
  const cssPath = path.resolve(__dirname, "../../ui/styles.css");
  const cssContent = fs.readFileSync(cssPath, "utf-8");
  const styleEl = document.createElement("style");
  styleEl.textContent = cssContent;
  document.head.appendChild(styleEl);

  vi.mocked(ffscouter.get).mockResolvedValue(mock_ff_data(2.5, 1000000, "1M"));

  // 2. Regular (non-war) members list, including TornTools' injected
  // tt-member-index cell as seen on a live page
  const list = document.createElement("div");
  list.className = "members-list";
  list.innerHTML = `
    <ul class="table-header">
      <li class="table-cell member">Member</li>
      <li class="table-cell lvl">Lvl</li>
      <li class="table-cell position">Position</li>
      <li class="table-cell days">Days</li>
      <li class="table-cell status">Status</li>
    </ul>
    <ul class="table-body">
      <li class="table-row">
        <div class="tt-member-index">1</div>
        <div class="table-cell member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="table-cell lvl">50</div>
        <div class="table-cell position">Leader</div>
        <div class="table-cell days">100</div>
        <div class="table-cell status">Okay</div>
      </li>
    </ul>
  `;
  document.body.appendChild(list);

  const headerPosition = list.querySelector(
    ".table-header > .position",
  ) as HTMLElement;
  const cellPosition = list.querySelector(
    ".table-row > .position",
  ) as HTMLElement;

  // A. With display = NONE, native widths are untouched
  ffconfig.factions_col_display = FactionsColDisplay.NONE;
  await apply_ff_columns(list);

  expect(list.getAttribute("data-ffscouter-col-display")).toBe("none");
  expect(window.getComputedStyle(headerPosition).width).toBe("auto");
  expect(window.getComputedStyle(cellPosition).width).toBe("auto");

  // B. With display = FAIR_FIGHT, position shrinks to make room. jsdom 31
  // evaluates @media rules against a fixed 1024px viewport, so this sees the
  // full-page-mode 10% override (>= 784px, see Width Budget in CONTEXT.md)
  // rather than the 15% reduced-width base.
  ffconfig.factions_col_display = FactionsColDisplay.FAIR_FIGHT;
  await apply_ff_columns(list);

  expect(list.getAttribute("data-ffscouter-col-display")).toBe("fair_fight");
  expect(window.getComputedStyle(headerPosition).width).toBe("10%");
  expect(window.getComputedStyle(cellPosition).width).toBe("10%");

  // C. Same for BATTLE_STATS
  ffconfig.factions_col_display = FactionsColDisplay.BATTLE_STATS;
  await apply_ff_columns(list);

  expect(list.getAttribute("data-ffscouter-col-display")).toBe("battle_stats");
  expect(window.getComputedStyle(headerPosition).width).toBe("10%");
  expect(window.getComputedStyle(cellPosition).width).toBe("10%");

  document.body.removeChild(list);

  // 3. A war-wrapped members list must never get the attribute (the war flow
  // stamps .faction-war instead), so war layout stays on its own rules
  const factionWar = document.createElement("div");
  factionWar.className = "faction-war";
  const warList = document.createElement("div");
  warList.className = "members-list";
  warList.innerHTML = `
    <div class="white-grad">
      <div class="member">Member</div>
      <div class="level">Lvl</div>
    </div>
    <ul class="table-body">
      <li class="table-row">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="level">50</div>
      </li>
    </ul>
  `;
  factionWar.appendChild(warList);
  document.body.appendChild(factionWar);

  ffconfig.war_col_display = FactionsColDisplay.FAIR_FIGHT;
  await apply_ff_columns(warList);

  expect(warList.getAttribute("data-ffscouter-col-display")).toBeNull();
  expect(factionWar.getAttribute("data-ffscouter-col-display")).toBe(
    "fair_fight",
  );

  // Cleanup
  document.head.removeChild(styleEl);
  document.body.removeChild(factionWar);
});
