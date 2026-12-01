import { describe, expect, it } from "vitest";
import {
  EXTENSION_ID,
  EXTENSION_UUID,
  profilePreferences,
  withTestId,
} from "./profile";

// The pure parts of the Firefox harness (ARC-3): what goes into the fresh
// profile and into the copy of the built extension that the harness installs.
describe("the Firefox harness's profile", () => {
  it("pins the extension's moz-extension:// host, so tests know the sidebar page's URL", () => {
    const prefs = profilePreferences();
    const line = prefs
      .split("\n")
      .find((pref) => pref.includes('"extensions.webextensions.uuids"'));
    expect(line).toBeDefined();
    const value = JSON.parse(line!.slice(line!.indexOf(",") + 1, line!.lastIndexOf(")")));
    expect(JSON.parse(value)).toEqual({ [EXTENSION_ID]: EXTENSION_UUID });
  });

  it("keeps Firefox off the network on start", () => {
    const prefs = profilePreferences();
    expect(prefs).toContain('user_pref("app.update.disabledForTesting", true);');
    expect(prefs).toContain('user_pref("datareporting.policy.dataSubmissionEnabled", false);');
  });

  it("adds a test's own preferences after the harness's, so a test can start Firefox with a short idle timeout", () => {
    const prefs = profilePreferences({ "extensions.background.idle.timeout": 1000 });
    expect(prefs).toContain('user_pref("extensions.background.idle.timeout", 1000);');
    expect(prefs).toContain('user_pref("app.update.disabledForTesting", true);');
  });

  it("is one user_pref line per preference", () => {
    for (const line of profilePreferences().trim().split("\n")) {
      expect(line).toMatch(/^user_pref\("[\w.]+", .+\);$/);
    }
  });
});

describe("the extension the harness installs", () => {
  it("is the build with a fixed add-on id, everything else unchanged", () => {
    const built = {
      name: "Browse-like-with-Arc",
      browser_specific_settings: { gecko: { strict_min_version: "140.0" } },
    };
    expect(withTestId(built)).toEqual({
      name: "Browse-like-with-Arc",
      browser_specific_settings: {
        gecko: { strict_min_version: "140.0", id: EXTENSION_ID },
      },
    });
    expect(built.browser_specific_settings.gecko).not.toHaveProperty("id");
  });

  it("adds the id when the build has no gecko settings", () => {
    expect(withTestId({ name: "x" })).toEqual({
      name: "x",
      browser_specific_settings: { gecko: { id: EXTENSION_ID } },
    });
  });
});
