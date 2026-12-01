// What the Firefox harness (ARC-3) puts into a fresh profile, and the add-on
// id it gives the extension it installs. Pure, so the unit tests cover it.

/** The add-on id of the extension as the harness installs it. */
export const EXTENSION_ID = "harness@browse-like-with-arc.test";

/**
 * The extension's moz-extension:// host in the harness's profile. Firefox
 * picks a random one per profile unless a preference pins it by add-on id.
 */
export const EXTENSION_UUID = "a7c1e2d4-3b5f-4c6a-8d9e-0f1a2b3c4d5e";

const PREFERENCES: Record<string, unknown> = {
  "extensions.webextensions.uuids": JSON.stringify({
    [EXTENSION_ID]: EXTENSION_UUID,
  }),
  // A test run stays off the network: no updates, telemetry or first-run pages.
  "app.update.disabledForTesting": true,
  "browser.shell.checkDefaultBrowser": false,
  "browser.startup.homepage_override.mstone": "ignore",
  "browser.aboutwelcome.enabled": false,
  "datareporting.policy.dataSubmissionEnabled": false,
  "toolkit.telemetry.reportingpolicy.firstRun": false,
  "extensions.update.enabled": false,
  "extensions.getAddons.cache.enabled": false,
  "services.settings.server": "http://127.0.0.1:1",
};

/** The profile's user.js: one user_pref line per preference, a test's own `extra` ones last. */
export function profilePreferences(extra: Record<string, unknown> = {}): string {
  return Object.entries({ ...PREFERENCES, ...extra })
    .map(([name, value]) => `user_pref(${JSON.stringify(name)}, ${JSON.stringify(value)});`)
    .join("\n")
    .concat("\n");
}

type Manifest = Record<string, unknown> & {
  browser_specific_settings?: { gecko?: Record<string, unknown> };
};

/**
 * The built manifest with the harness's add-on id, so the pinned host above
 * applies. The product build carries no id of its own; only the harness's
 * copy gets one.
 */
export function withTestId(manifest: Manifest): Manifest {
  const settings = manifest.browser_specific_settings ?? {};
  return {
    ...manifest,
    browser_specific_settings: {
      ...settings,
      gecko: { ...settings.gecko, id: EXTENSION_ID },
    },
  };
}
