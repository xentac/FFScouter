// @vitest-environment jsdom

import { TOAST_LEVEL, toast } from "@ui/toast";
import {
  create_ff_element,
  extract_id_from_url,
  getLocalUserId,
  torn_page,
} from "@utils/dom";
import { CONFIG_DEFAULTS, ColorScheme, ffconfig } from "@utils/ffconfig";
import { beforeEach, describe, expect, test, vi } from "vitest";
import settings from "./index";

vi.mock("@ui/toast", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ui/toast")>()),
  toast: vi.fn(),
}));

vi.mock("@utils/check_key", () => ({
  check_key_status: {
    is_premium: vi.fn().mockResolvedValue(false),
    is_registered: vi.fn().mockResolvedValue(false),
  },
}));

vi.mock("@utils/dom", async (importOriginal) => {
  const original = await importOriginal<typeof import("@utils/dom")>();
  return {
    ...original,
    torn_page: vi.fn(),
    extract_id_from_url: vi.fn(),
    getLocalUserId: vi.fn(),
    create_ff_element: vi.fn(),
  };
});

describe("FFScouter settings panel feature", () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = "";
    vi.clearAllMocks();
    vi.mocked(torn_page).mockImplementation((page) => page === "profiles");
    // Resolving null short-circuits run() at the "create_ff_element failed"
    // branch, which is enough to observe whether mounting was attempted
    // without needing to satisfy the rest of run()'s DOM/event wiring.
    vi.mocked(create_ff_element).mockResolvedValue(null);
  });

  test("shouldRun() is true on any profiles page, regardless of the own-profile-only toggle", async () => {
    ffconfig.settings_panel_own_profile_only = true;
    await expect(settings.shouldRun()).resolves.toBe(true);
  });

  test("shouldRun() is false off the profiles page", async () => {
    vi.mocked(torn_page).mockReturnValue(false);
    await expect(settings.shouldRun()).resolves.toBe(false);
  });

  test("mounts on any profile when the own-profile-only toggle is off", async () => {
    ffconfig.settings_panel_own_profile_only = false;
    vi.mocked(extract_id_from_url).mockReturnValue(999);
    vi.mocked(getLocalUserId).mockResolvedValue("111");

    await settings.run();

    expect(create_ff_element).toHaveBeenCalled();
  });

  test("mounts when the toggle is on and the viewed profile is the logged-in user's own", async () => {
    ffconfig.settings_panel_own_profile_only = true;
    vi.mocked(extract_id_from_url).mockReturnValue(111);
    vi.mocked(getLocalUserId).mockResolvedValue("111");

    await settings.run();

    expect(create_ff_element).toHaveBeenCalled();
  });

  test("does not mount when the toggle is on and the viewed profile is someone else's", async () => {
    ffconfig.settings_panel_own_profile_only = true;
    vi.mocked(extract_id_from_url).mockReturnValue(999);
    vi.mocked(getLocalUserId).mockResolvedValue("111");

    await settings.run();

    expect(create_ff_element).not.toHaveBeenCalled();
  });

  test("fails open (mounts) when the toggle is on but the logged-in user's own id can't be determined", async () => {
    ffconfig.settings_panel_own_profile_only = true;
    vi.mocked(extract_id_from_url).mockReturnValue(999);
    vi.mocked(getLocalUserId).mockResolvedValue(null);

    await settings.run();

    expect(create_ff_element).toHaveBeenCalled();
  });

  test("fails closed (does not mount) when the toggle is on but the current page has no XID at all", async () => {
    ffconfig.settings_panel_own_profile_only = true;
    vi.mocked(extract_id_from_url).mockReturnValue(null);

    await settings.run();

    expect(create_ff_element).not.toHaveBeenCalled();
    expect(getLocalUserId).not.toHaveBeenCalled();
  });
});

describe("Save and Reset in the settings panel", () => {
  // The panel element. A plain element is enough: run() sets its fields and
  // listens for its events.
  let panel: HTMLElement & Record<string, unknown>;

  // Waits until a toast shows, which is the last step of each handler.
  const until_toast = async () => {
    for (let i = 0; i < 100 && vi.mocked(toast).mock.calls.length === 0; i++) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  };

  const count_updates = () => {
    const counter = { count: 0 };
    const listener = () => {
      counter.count++;
    };
    window.addEventListener("ff-config-updated", listener);
    return {
      counter,
      stop: () => window.removeEventListener("ff-config-updated", listener),
    };
  };

  beforeEach(async () => {
    document.body.innerHTML = '<div class="profile-wrapper"></div>';
    vi.clearAllMocks();
    vi.restoreAllMocks();
    await ffconfig.reset();
    vi.mocked(torn_page).mockImplementation((page) => page === "profiles");
    panel = document.createElement("div") as unknown as typeof panel;
    vi.mocked(create_ff_element).mockResolvedValue(panel as never);
    await settings.run();
    vi.mocked(toast).mockClear();
  });

  test("Save writes the panel fields in one update and fires one event", async () => {
    const update = vi.spyOn(ffconfig, "update");
    const updates = count_updates();
    panel.dispatchEvent(
      new CustomEvent("ff-save", {
        detail: {
          lowRange: 1.5,
          colorScheme: ColorScheme.NEON,
          chainMinLevel: null,
          gaugeMarkerScale: 150,
        },
      }),
    );
    await until_toast();
    updates.stop();

    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]?.[0]).toMatchObject({
      low_ff_range: 1.5,
      color_scheme: ColorScheme.NEON,
      chain_min_level: null,
      gauge_marker_scale: 150,
    });
    expect(updates.counter.count).toBe(1);
    expect(ffconfig.low_ff_range).toBe(1.5);
    expect(toast).toHaveBeenCalledWith("Settings saved successfully!");
  });

  test("a failed Save shows an error and no success", async () => {
    vi.spyOn(ffconfig, "update").mockRejectedValue(new Error("idb down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    panel.dispatchEvent(
      new CustomEvent("ff-save", { detail: { lowRange: 1.5 } }),
    );
    await until_toast();

    expect(toast).toHaveBeenCalledWith(
      "Settings were not saved. Try again.",
      TOAST_LEVEL.ERROR,
    );
    expect(toast).not.toHaveBeenCalledWith("Settings saved successfully!");
  });

  test("Reset returns the Settings to their defaults and shows them in the panel", async () => {
    await ffconfig.update({ key: "kept-key", low_ff_range: 1.5 });
    const reset = vi.spyOn(ffconfig, "reset");
    const updates = count_updates();
    panel.dispatchEvent(new CustomEvent("ff-reset"));
    await until_toast();
    updates.stop();

    expect(reset).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledWith();
    expect(updates.counter.count).toBe(1);
    expect(panel["lowRange"]).toBe(CONFIG_DEFAULTS.low_ff_range);
    expect(panel["apiKey"]).toBe("kept-key");
    expect(toast).toHaveBeenCalledWith("Settings reset to defaults!");
  });
});
