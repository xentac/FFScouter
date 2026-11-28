// @vitest-environment jsdom

import { FactionsColDisplay } from "@utils/ffconfig";
import { afterEach, beforeEach, expect, test } from "vitest";
import warRowHospitalUntil from "./__fixtures__/torn-markup/2026-09-28/war-row-hospital-until.html?raw";
import { apply_filters_and_sort } from "./filter-sort-engine";

beforeEach(() => {
  document.body.innerHTML = "";
});

const originalNow = Date.now;

afterEach(() => {
  Date.now = originalNow;
});

test("apply_filters_and_sort filters and sorts member rows correctly", () => {
  const container = document.createElement("div");
  container.innerHTML = `
    <div class="members-list">
      <div class="table-body">
        <div class="table-row" id="row-1" data-ff-value="2.5" data-est-value="1000000">
          <div class="member">
            <span class="icons"><div aria-label="Player 111 is online" class="userStatusWrap___abc"></div></span>
            <a href="/profiles.php?XID=111">Player 111</a>
          </div>
          <div class="lvl">50</div>
          <div class="status okay">Okay</div>
        </div>
        <div class="table-row" id="row-2" data-ff-value="4.5" data-est-value="5000000">
          <div class="member">
            <span class="icons"><div aria-label="Player 222 is offline" class="userStatusWrap___abc"></div></span>
            <a href="/profiles.php?XID=222">Player 222</a>
          </div>
          <div class="lvl">60</div>
          <div class="status hospital">Hospital</div>
        </div>
        <div class="table-row" id="row-3" data-ff-value="1.5" data-est-value="500000">
          <div class="member">
            <span class="icons"><div aria-label="Player 333 is idle" class="userStatusWrap___abc"></div></span>
            <a href="/profiles.php?XID=333">Player 333</a>
          </div>
          <div class="lvl">40</div>
          <div class="status jail">Jail</div>
        </div>
      </div>
    </div>
  `;

  const tbody = container.querySelector(".table-body") as HTMLElement;

  // Test 1: Filter activity - show only Online and Idle
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: false },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );

  expect(
    (tbody.querySelector("#row-1") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);
  expect(
    (tbody.querySelector("#row-2") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);
  expect(
    (tbody.querySelector("#row-3") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);

  // Test 2: Filter status - show only Hospital
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: false,
        hospital: true,
        jail: false,
        abroad: false,
        traveling: false,
        federal: false,
        fallen: false,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );

  expect(
    (tbody.querySelector("#row-1") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);
  expect(
    (tbody.querySelector("#row-2") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);
  expect(
    (tbody.querySelector("#row-3") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);

  // Test 3: Filter level range - level >= 45 and <= 55 (only Player 111 - level 50)
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: 45,
      levelMax: 55,
      ffMin: null,
      ffMax: null,
    },
  );

  expect(
    (tbody.querySelector("#row-1") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);
  expect(
    (tbody.querySelector("#row-2") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);
  expect(
    (tbody.querySelector("#row-3") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);

  // Test 4: Filter FF range - ff >= 2.0 and <= 3.0 (only Player 111 - 2.5)
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: 2.0,
      ffMax: 3.0,
    },
  );

  expect(
    (tbody.querySelector("#row-1") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);
  expect(
    (tbody.querySelector("#row-2") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);
  expect(
    (tbody.querySelector("#row-3") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);

  // Test 5: Sort by FF Descending (Row 2, then Row 1, then Row 3)
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "ff-desc",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );

  let rows = Array.from(tbody.querySelectorAll(".table-row")) as HTMLElement[];
  expect(rows[0]?.id).toBe("row-2");
  expect(rows[1]?.id).toBe("row-1");
  expect(rows[2]?.id).toBe("row-3");

  // Test 6: Sort by FF Ascending (Row 3, then Row 1, then Row 2)
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "ff-asc",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );

  rows = Array.from(tbody.querySelectorAll(".table-row")) as HTMLElement[];
  expect(rows[0]?.id).toBe("row-3");
  expect(rows[1]?.id).toBe("row-1");
  expect(rows[2]?.id).toBe("row-2");

  // Test 7: Filter Stats range - stats >= 1,000,000 and <= 4,000,000 (only Player 111 - 1M)
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
      statsMin: 1000000,
      statsMax: 4000000,
    },
  );

  expect(
    (tbody.querySelector("#row-1") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);
  expect(
    (tbody.querySelector("#row-2") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);
  expect(
    (tbody.querySelector("#row-3") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(true);

  // Test 8: Empty activity and status filters act as if everything is checked
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: false, idle: false, offline: false },
      status: {
        okay: false,
        hospital: false,
        jail: false,
        abroad: false,
        traveling: false,
        federal: false,
        fallen: false,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );

  expect(
    (tbody.querySelector("#row-1") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);
  expect(
    (tbody.querySelector("#row-2") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);
  expect(
    (tbody.querySelector("#row-3") as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    ),
  ).toBe(false);

  // Test 9: Sort by BS Estimate Descending when configured to BATTLE_STATS (Row 2 [5M], then Row 1 [1M], then Row 3 [500k])
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "ff-desc",
      colDisplay: FactionsColDisplay.BATTLE_STATS,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );

  rows = Array.from(tbody.querySelectorAll(".table-row")) as HTMLElement[];
  expect(rows[0]?.id).toBe("row-2");
  expect(rows[1]?.id).toBe("row-1");
  expect(rows[2]?.id).toBe("row-3");

  // Test 10: Sort by BS Estimate Ascending when configured to BATTLE_STATS (Row 3 [500k], then Row 1 [1M], then Row 2 [5M])
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "ff-asc",
      colDisplay: FactionsColDisplay.BATTLE_STATS,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: true,
        hospital: true,
        jail: true,
        abroad: true,
        traveling: true,
        federal: true,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );

  rows = Array.from(tbody.querySelectorAll(".table-row")) as HTMLElement[];
  expect(rows[0]?.id).toBe("row-3");
  expect(rows[1]?.id).toBe("row-1");
  expect(rows[2]?.id).toBe("row-2");
});

test("apply_filters_and_sort sets and removes data-ffscouter-active-filter attribute", () => {
  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <div class="table-body">
      <div class="table-row" id="row-1" data-ff-value="2.5">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
        <div class="status okay">Okay</div>
      </div>
    </div>
  `;
  document.body.appendChild(container);

  const defaultFilters = {
    sortBy: "none" as const,
    colDisplay: FactionsColDisplay.FAIR_FIGHT,
    activity: { online: true, idle: true, offline: true },
    status: {
      okay: true,
      hospital: true,
      jail: true,
      abroad: true,
      traveling: true,
      federal: true,
      fallen: true,
    },
    levelMin: null,
    levelMax: null,
    ffMin: null,
    ffMax: null,
  };

  const tbody = container.querySelector(".table-body") as HTMLElement;

  // 1. With default/cleared filters, attribute should not be present
  apply_filters_and_sort(container, defaultFilters);
  expect(tbody.getAttribute("data-ffscouter-active-filter")).toBeNull();

  // 2. Active sorting should set the attribute
  apply_filters_and_sort(container, { ...defaultFilters, sortBy: "ff-desc" });
  expect(tbody.getAttribute("data-ffscouter-active-filter")).toBe("true");

  // 3. Reset filters: attribute should be removed
  apply_filters_and_sort(container, defaultFilters);
  expect(tbody.getAttribute("data-ffscouter-active-filter")).toBeNull();

  // 4. Activity/status filtering alone should NOT set the attribute (only sortBy does)
  apply_filters_and_sort(container, {
    ...defaultFilters,
    activity: { online: true, idle: true, offline: false },
  });
  expect(tbody.getAttribute("data-ffscouter-active-filter")).toBeNull();
});

test("apply_filters_and_sort bypasses filtering but still sorts when filterEnabled is false", () => {
  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <div class="table-body">
      <div class="table-row" id="row-1" data-ff-value="1.5" data-est-value="1000">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
        <div class="status traveling">Traveling</div>
        <div class="icons"><div aria-label="Player 111 is offline" class="userStatusWrap___abc"></div></div>
      </div>
      <div class="table-row" id="row-2" data-ff-value="3.5" data-est-value="5000">
        <div class="member"><a href="/profiles.php?XID=222">Player 222</a></div>
        <div class="lvl">60</div>
        <div class="status okay">Okay</div>
        <div class="icons"><div aria-label="Player 222 is online" class="userStatusWrap___abc"></div></div>
      </div>
    </div>
  `;
  document.body.appendChild(container);

  const filters = {
    sortBy: "ff-desc" as const,
    filterEnabled: false,
    colDisplay: FactionsColDisplay.FAIR_FIGHT,
    activity: { online: true, idle: false, offline: false },
    status: {
      okay: true,
      hospital: false,
      jail: false,
      abroad: false,
      traveling: false,
      federal: false,
      fallen: false,
    },
    levelMin: 55,
    levelMax: null,
    ffMin: null,
    ffMax: null,
  };

  const row1 = container.querySelector("#row-1") as HTMLElement;
  const row2 = container.querySelector("#row-2") as HTMLElement;

  apply_filters_and_sort(container, filters);

  // Both rows should be visible because filtering is disabled
  expect(row1.hasAttribute("data-ffscouter-hidden")).toBe(false);
  expect(row2.hasAttribute("data-ffscouter-hidden")).toBe(false);

  // Sorting should still have occurred (ff-desc, so row-2 (3.5) before row-1 (1.5))
  const rows = Array.from(container.querySelectorAll(".table-row"));
  expect(rows[0]?.id).toBe("row-2");
  expect(rows[1]?.id).toBe("row-1");

  document.body.removeChild(container);
});

test("apply_filters_and_sort filters by Last Action Range, with 0/missing data always passing", () => {
  const nowSec = 1_700_000_000;
  Date.now = () => nowSec * 1000;

  const container = document.createElement("div");
  container.className = "members-list";
  container.innerHTML = `
    <div class="table-body">
      <div class="table-row" id="row-too-recent" data-twse-last-action-timestamp="${nowSec - 60}">
        <div class="member"><a href="/profiles.php?XID=111">Player 111</a></div>
        <div class="lvl">50</div>
        <div class="status okay">Okay</div>
      </div>
      <div class="table-row" id="row-in-range" data-twse-last-action-timestamp="${nowSec - 1800}">
        <div class="member"><a href="/profiles.php?XID=222">Player 222</a></div>
        <div class="lvl">50</div>
        <div class="status okay">Okay</div>
      </div>
      <div class="table-row" id="row-too-stale" data-twse-last-action-timestamp="${nowSec - 7200}">
        <div class="member"><a href="/profiles.php?XID=333">Player 333</a></div>
        <div class="lvl">50</div>
        <div class="status okay">Okay</div>
      </div>
      <div class="table-row" id="row-unknown" data-twse-last-action-timestamp="0">
        <div class="member"><a href="/profiles.php?XID=444">Player 444</a></div>
        <div class="lvl">50</div>
        <div class="status okay">Okay</div>
      </div>
      <div class="table-row" id="row-no-attr">
        <div class="member"><a href="/profiles.php?XID=555">Player 555</a></div>
        <div class="lvl">50</div>
        <div class="status okay">Okay</div>
      </div>
    </div>
  `;
  document.body.appendChild(container);

  const baseFilters = {
    sortBy: "none" as const,
    colDisplay: FactionsColDisplay.FAIR_FIGHT,
    activity: { online: true, idle: true, offline: true },
    status: {
      okay: true,
      hospital: true,
      jail: true,
      abroad: true,
      traveling: true,
      federal: true,
      fallen: true,
    },
    levelMin: null,
    levelMax: null,
    ffMin: null,
    ffMax: null,
  };

  // 10m <= age <= 1h: only row-in-range (age 30m) is within range
  apply_filters_and_sort(container, {
    ...baseFilters,
    lastActionMinSec: 600,
    lastActionMaxSec: 3600,
  });

  expect(
    container
      .querySelector("#row-too-recent")
      ?.hasAttribute("data-ffscouter-hidden"),
  ).toBe(true);
  expect(
    container
      .querySelector("#row-in-range")
      ?.hasAttribute("data-ffscouter-hidden"),
  ).toBe(false);
  expect(
    container
      .querySelector("#row-too-stale")
      ?.hasAttribute("data-ffscouter-hidden"),
  ).toBe(true);
  // 0 sentinel and missing attribute always pass, regardless of bounds
  expect(
    container
      .querySelector("#row-unknown")
      ?.hasAttribute("data-ffscouter-hidden"),
  ).toBe(false);
  expect(
    container
      .querySelector("#row-no-attr")
      ?.hasAttribute("data-ffscouter-hidden"),
  ).toBe(false);

  document.body.removeChild(container);
});

test("apply_filters_and_sort detects and filters Fedded (federal) and Fallen statuses", () => {
  const container = document.createElement("div");
  container.innerHTML = `
    <div class="members-list">
      <div class="table-body">
        <div class="table-row" id="row-okay">
          <div class="member"><a href="/profiles.php?XID=111">P1</a></div>
          <div class="lvl">50</div>
          <div class="status okay">Okay</div>
        </div>
        <div class="table-row" id="row-federal">
          <div class="member"><a href="/profiles.php?XID=222">P2</a></div>
          <div class="lvl">60</div>
          <div class="status federal">Federal</div>
        </div>
        <div class="table-row" id="row-fallen">
          <div class="member"><a href="/profiles.php?XID=333">P3</a></div>
          <div class="lvl">40</div>
          <div class="status fallen">Fallen</div>
        </div>
      </div>
    </div>
  `;
  const tbody = container.querySelector(".table-body") as HTMLElement;
  const isHidden = (id: string) =>
    (tbody.querySelector(`#${id}`) as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    );

  // Show only Fedded: the federal row stays, okay and fallen are hidden.
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: false,
        hospital: false,
        jail: false,
        abroad: false,
        traveling: false,
        federal: true,
        fallen: false,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );
  expect(isHidden("row-okay")).toBe(true);
  expect(isHidden("row-federal")).toBe(false);
  expect(isHidden("row-fallen")).toBe(true);

  // Show only Fallen: the fallen row stays, okay and federal are hidden.
  apply_filters_and_sort(
    container.querySelector(".members-list") as HTMLElement,
    {
      sortBy: "none",
      colDisplay: FactionsColDisplay.FAIR_FIGHT,
      activity: { online: true, idle: true, offline: true },
      status: {
        okay: false,
        hospital: false,
        jail: false,
        abroad: false,
        traveling: false,
        federal: false,
        fallen: true,
      },
      levelMin: null,
      levelMax: null,
      ffMin: null,
      ffMax: null,
    },
  );
  expect(isHidden("row-okay")).toBe(true);
  expect(isHidden("row-federal")).toBe(true);
  expect(isHidden("row-fallen")).toBe(false);
});

function make_out_soon_war_list(nowSec: number): HTMLElement {
  const container = document.createElement("ul");
  container.className = "enemy-faction";
  container.innerHTML = `
    <li class="enemy" id="row-hospital-soon" data-until="${nowSec + 120}">
      <div class="member"><a href="/profiles.php?XID=111">P1</a></div>
      <div class="level">50</div>
      <div class="status hospital">Hospital</div>
    </li>
    <li class="enemy" id="row-hospital-later" data-until="${nowSec + 400}">
      <div class="member"><a href="/profiles.php?XID=222">P2</a></div>
      <div class="level">50</div>
      <div class="status hospital">Hospital</div>
    </li>
    <li class="enemy" id="row-hospital-zero" data-until="0">
      <div class="member"><a href="/profiles.php?XID=333">P3</a></div>
      <div class="level">50</div>
      <div class="status hospital">Hospital</div>
    </li>
    <li class="enemy" id="row-hospital-no-attr">
      <div class="member"><a href="/profiles.php?XID=444">P4</a></div>
      <div class="level">50</div>
      <div class="status hospital">Hospital</div>
    </li>
    <li class="enemy" id="row-jail-soon" data-until="${nowSec + 120}">
      <div class="member"><a href="/profiles.php?XID=555">P5</a></div>
      <div class="level">50</div>
      <div class="status jail">Jail</div>
    </li>
    <li class="enemy" id="row-okay-soon" data-until="${nowSec + 120}">
      <div class="member"><a href="/profiles.php?XID=666">P6</a></div>
      <div class="level">50</div>
      <div class="status okay">Okay</div>
    </li>
    <li class="enemy" id="row-traveling-soon" data-until="${nowSec + 120}">
      <div class="member"><a href="/profiles.php?XID=777">P7</a></div>
      <div class="level">50</div>
      <div class="status traveling">Traveling</div>
    </li>
  `;
  document.body.appendChild(container);
  return container;
}

const OUT_SOON_BASE_FILTERS = {
  sortBy: "none" as const,
  colDisplay: FactionsColDisplay.FAIR_FIGHT,
  activity: { online: true, idle: true, offline: true },
  levelMin: null,
  levelMax: null,
  ffMin: null,
  ffMax: null,
};

const ALL_STATUS_UNCHECKED = {
  okay: false,
  hospital: false,
  jail: false,
  abroad: false,
  traveling: false,
  federal: false,
  fallen: false,
};

test("apply_filters_and_sort Out Soon widens the status filter to imminent hospital/jail exits only", () => {
  const nowSec = 1_700_000_000;
  Date.now = () => nowSec * 1000;
  const container = make_out_soon_war_list(nowSec);
  const isHidden = (id: string) =>
    (container.querySelector(`#${id}`) as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    );

  // Hospital and Jail unchecked, Okay/Traveling checked, Out Soon checked:
  // only imminent hospital/jail exits are admitted by the widening term.
  apply_filters_and_sort(container, {
    ...OUT_SOON_BASE_FILTERS,
    status: { ...ALL_STATUS_UNCHECKED, okay: true, traveling: true },
    outSoon: true,
  });

  expect(isHidden("row-hospital-soon")).toBe(false);
  expect(isHidden("row-jail-soon")).toBe(false);
  expect(isHidden("row-hospital-later")).toBe(true);
  // Unknown exit time (0 sentinel or missing attribute) is never admitted —
  // deliberately inverted from the range filters' missing-data-passes rule.
  expect(isHidden("row-hospital-zero")).toBe(true);
  expect(isHidden("row-hospital-no-attr")).toBe(true);
  // Okay row passes via its own checked status box, not the Out Soon term.
  expect(isHidden("row-okay-soon")).toBe(false);
  // Traveling row with an (unexpected) imminent data-until is never admitted.
  apply_filters_and_sort(container, {
    ...OUT_SOON_BASE_FILTERS,
    status: { ...ALL_STATUS_UNCHECKED, okay: true },
    outSoon: true,
  });
  expect(isHidden("row-traveling-soon")).toBe(true);

  document.body.removeChild(container);
});

test("apply_filters_and_sort Out Soon is superseded by the row's own checked status box", () => {
  const nowSec = 1_700_000_000;
  Date.now = () => nowSec * 1000;
  const container = make_out_soon_war_list(nowSec);
  const isHidden = (id: string) =>
    (container.querySelector(`#${id}`) as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    );

  // Hospital checked: every hospital row shows regardless of Out Soon. The
  // imminent jail row is still admitted by the Out Soon term when checked.
  for (const outSoon of [true, false]) {
    apply_filters_and_sort(container, {
      ...OUT_SOON_BASE_FILTERS,
      status: { ...ALL_STATUS_UNCHECKED, hospital: true },
      outSoon,
    });
    expect(isHidden("row-hospital-soon")).toBe(false);
    expect(isHidden("row-hospital-later")).toBe(false);
    expect(isHidden("row-hospital-zero")).toBe(false);
    expect(isHidden("row-hospital-no-attr")).toBe(false);
    expect(isHidden("row-jail-soon")).toBe(!outSoon);
  }

  document.body.removeChild(container);
});

test("apply_filters_and_sort Out Soon counts as a selection in the all-statuses-unchecked guard", () => {
  const nowSec = 1_700_000_000;
  Date.now = () => nowSec * 1000;
  const container = make_out_soon_war_list(nowSec);
  const isHidden = (id: string) =>
    (container.querySelector(`#${id}`) as HTMLElement).hasAttribute(
      "data-ffscouter-hidden",
    );

  // Every status unchecked + Out Soon checked: only imminent hospital/jail
  // exits show, not the guard's show-everything behavior.
  apply_filters_and_sort(container, {
    ...OUT_SOON_BASE_FILTERS,
    status: ALL_STATUS_UNCHECKED,
    outSoon: true,
  });
  expect(isHidden("row-hospital-soon")).toBe(false);
  expect(isHidden("row-jail-soon")).toBe(false);
  expect(isHidden("row-hospital-later")).toBe(true);
  expect(isHidden("row-hospital-zero")).toBe(true);
  expect(isHidden("row-okay-soon")).toBe(true);
  expect(isHidden("row-traveling-soon")).toBe(true);

  // Every status unchecked + Out Soon unchecked: the existing guard shows all.
  apply_filters_and_sort(container, {
    ...OUT_SOON_BASE_FILTERS,
    status: ALL_STATUS_UNCHECKED,
    outSoon: false,
  });
  for (const id of [
    "row-hospital-soon",
    "row-hospital-later",
    "row-hospital-zero",
    "row-hospital-no-attr",
    "row-jail-soon",
    "row-okay-soon",
    "row-traveling-soon",
  ]) {
    expect(isHidden(id)).toBe(false);
  }

  document.body.removeChild(container);
});

test("apply_filters_and_sort Out Soon parses the 2026-09-28 TWSE hospital-row capture", () => {
  // The capture's data-until is 1790619380 with TWSE's countdown showing
  // 00:00:48 remaining, so pin "now" 48 seconds before the exit time.
  const untilSec = 1_790_619_380;
  Date.now = () => (untilSec - 48) * 1000;

  const container = document.createElement("ul");
  container.className = "your-faction";
  container.innerHTML = warRowHospitalUntil;
  document.body.appendChild(container);
  const row = container.querySelector(".your") as HTMLElement;

  // Every status unchecked + Out Soon checked: the row is admitted purely by
  // the widening term, which requires both the hospital status-cell class and
  // a parseable imminent data-until.
  apply_filters_and_sort(container, {
    ...OUT_SOON_BASE_FILTERS,
    status: ALL_STATUS_UNCHECKED,
    outSoon: true,
  });
  expect(row.hasAttribute("data-ffscouter-hidden")).toBe(false);

  // More than 5 minutes out, the same row is no longer admitted.
  Date.now = () => (untilSec - 400) * 1000;
  apply_filters_and_sort(container, {
    ...OUT_SOON_BASE_FILTERS,
    status: ALL_STATUS_UNCHECKED,
    outSoon: true,
  });
  expect(row.hasAttribute("data-ffscouter-hidden")).toBe(true);

  document.body.removeChild(container);
});

const SORT_FILTERS = {
  sortBy: "ff-desc" as const,
  colDisplay: FactionsColDisplay.FAIR_FIGHT,
  activity: { online: true, idle: true, offline: true },
  status: {
    okay: true,
    hospital: true,
    jail: true,
    abroad: true,
    traveling: true,
    federal: true,
    fallen: true,
  },
  levelMin: null,
  levelMax: null,
  ffMin: null,
  ffMax: null,
};

// Builds a Ranked War list (.enemy-faction > .members-list > li.enemy) whose
// rows are in the given order. A null ff leaves data-ff-value unset.
function make_war_list(rows: { id: number; ff: number | null }[]) {
  const list = document.createElement("div");
  list.className = "enemy-faction";
  list.innerHTML = `<ul class="members-list">${rows
    .map(
      ({ id, ff }) =>
        `<li class="enemy" id="p${id}" data-player_id="${id}"${
          ff === null ? "" : ` data-ff-value="${ff}"`
        }><a href="/profiles.php?XID=${id}">Player ${id}</a></li>`,
    )
    .join("")}</ul>`;
  document.body.appendChild(list);
  return list;
}

const row_order = (list: HTMLElement) =>
  Array.from(list.querySelectorAll(".enemy")).map((r) => r.id);

test("apply_filters_and_sort breaks sort-value ties by player ID, whatever the current DOM order", () => {
  const rows = [
    { id: 30, ff: 2 },
    { id: 10, ff: 2 },
    { id: 50, ff: null },
    { id: 20, ff: 5 },
    { id: 40, ff: null },
  ];
  const expected = ["p20", "p10", "p30", "p40", "p50"];

  const list = make_war_list(rows);
  apply_filters_and_sort(list, SORT_FILTERS);
  expect(row_order(list)).toEqual(expected);

  // Same rows, tied rows in the opposite relative order — as a Native Reorder
  // by score would leave them.
  document.body.innerHTML = "";
  const reversed = make_war_list([...rows].reverse());
  apply_filters_and_sort(reversed, SORT_FILTERS);
  expect(row_order(reversed)).toEqual(expected);
});

test("apply_filters_and_sort makes no childList mutations when rows are already sorted", async () => {
  const list = make_war_list([
    { id: 1, ff: 1 },
    { id: 2, ff: 3 },
    { id: 3, ff: 2 },
  ]);
  expect(apply_filters_and_sort(list, SORT_FILTERS)).toBe(true);

  const records: MutationRecord[] = [];
  const observer = new MutationObserver((m) => records.push(...m));
  observer.observe(list, { childList: true, subtree: true });

  expect(apply_filters_and_sort(list, SORT_FILTERS)).toBe(false);
  await Promise.resolve();
  records.push(...observer.takeRecords());
  observer.disconnect();

  expect(records).toEqual([]);
});

test("apply_filters_and_sort sorts a non-numeric sort value like a missing one", () => {
  // data-ff-value="NaN" (String(NaN)) ties with the rows that have no value,
  // so the order does not depend on the starting order and a second call
  // makes no change.
  const rows = [
    { id: 1, ff: 1.5 },
    { id: 4, ff: null },
    { id: 2, ff: 1 },
    { id: 3, ff: Number.NaN },
    { id: 5, ff: 1 },
  ];
  const expected = ["p1", "p2", "p5", "p3", "p4"];

  const list = make_war_list(rows);
  apply_filters_and_sort(list, SORT_FILTERS);
  expect(row_order(list)).toEqual(expected);
  expect(apply_filters_and_sort(list, SORT_FILTERS)).toBe(false);

  document.body.innerHTML = "";
  const reversed = make_war_list([...rows].reverse());
  apply_filters_and_sort(reversed, SORT_FILTERS);
  expect(row_order(reversed)).toEqual(expected);
});
