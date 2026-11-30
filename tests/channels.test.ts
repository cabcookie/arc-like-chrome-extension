import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import webExt from "web-ext";
import { build } from "wxt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The release channels (ARC-8, GENESIS.md "Releases and website"). The tag a
// build is for reaches `wxt build` as ARC_RELEASE; it decides the channel,
// and with it the add-on id, its name, the update manifest and the version.

type Manifest = {
  name: string;
  version: string;
  sidebar_action?: { default_title?: string };
  version_name?: string;
  browser_specific_settings: {
    gecko: {
      id?: string;
      update_url?: string;
      data_collection_permissions?: unknown;
    };
  };
};

const SITE = "https://cabcookie.github.io/browse-like-with-arc";

const TAGS = {
  alpha: "v0.1.0-alpha.4",
  beta: "v0.1.0-beta.2",
  stable: "v0.1.0",
} as const;

type Build = { dir: string; manifest: Manifest };

/** Builds the extension for `release` (a tag, or none) into a temporary folder. */
const buildFor = async (release: string | undefined): Promise<Build> => {
  const outDir = mkdtempSync(join(tmpdir(), "arc-channel-"));
  const previous = process.env.ARC_RELEASE;
  if (release === undefined) delete process.env.ARC_RELEASE;
  else process.env.ARC_RELEASE = release;
  try {
    await build({ outDir });
  } finally {
    if (previous === undefined) delete process.env.ARC_RELEASE;
    else process.env.ARC_RELEASE = previous;
  }
  const dir = join(outDir, "firefox-mv3");
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
  return { dir, manifest };
};

/**
 * `web-ext lint` on a build: its errors and warnings. Alpha and beta are
 * self-hosted; the beta carries an update_url, which stable may not.
 */
const lint = async (dir: string, selfHosted: boolean) => {
  return webExt.cmd.lint(
    { sourceDir: dir, output: "json", selfHosted, boring: true },
    { shouldExitProgram: false },
  );
};

describe("the release channels", () => {
  const builds: Partial<Record<keyof typeof TAGS | "development", Build>> = {};
  const folders: string[] = [];

  beforeAll(async () => {
    for (const [channel, tag] of Object.entries(TAGS)) {
      builds[channel as keyof typeof TAGS] = await buildFor(tag);
    }
    builds.development = await buildFor(undefined);
    folders.push(...Object.values(builds).map((b) => join(b.dir, "..")));
  }, 180_000);

  afterAll(() => {
    for (const folder of folders) rmSync(folder, { recursive: true, force: true });
  });

  const get = (name: keyof typeof builds) => {
    const result = builds[name];
    if (!result) throw new Error(`no ${name} build`);
    return result;
  };

  it("give every channel its own add-on id", () => {
    const ids = Object.keys(TAGS).map(
      (channel) => get(channel as keyof typeof TAGS).manifest.browser_specific_settings.gecko.id,
    );
    expect(ids).toEqual([
      "browse-like-with-arc-alpha@cabcookie.github.io",
      "browse-like-with-arc-beta@cabcookie.github.io",
      "browse-like-with-arc@cabcookie.github.io",
    ]);
  });

  it("point the beta at its update manifest on the website, and the unsigned alpha and stable at none", () => {
    const gecko = (name: keyof typeof builds) => get(name).manifest.browser_specific_settings.gecko;
    expect(gecko("alpha").update_url).toBeUndefined();
    expect(gecko("beta").update_url).toBe(`${SITE}/updates/beta.json`);
    expect(gecko("stable").update_url).toBeUndefined();
  });

  it("name alpha and beta after their stage, and keep the plain name for stable and development", () => {
    expect(get("alpha").manifest.name).toBe("Browse-like-with-Arc Alpha");
    expect(get("beta").manifest.name).toBe("Browse-like-with-Arc Beta");
    expect(get("stable").manifest.name).toBe("Browse-like-with-Arc");
    expect(get("development").manifest.name).toBe("Browse-like-with-Arc");
  });

  it("give the sidebar's title the same name as the add-on in every build", () => {
    for (const { manifest } of Object.values(builds)) {
      expect(manifest.sidebar_action?.default_title).toBe(manifest.name);
    }
  });

  it("number an alpha X.Y.Z.N and show the stage in its version name", () => {
    expect(get("alpha").manifest.version).toBe("0.1.0.4");
    expect(get("alpha").manifest.version_name).toBe("0.1.0-alpha.4");
    expect(get("beta").manifest.version).toBe("0.1.0.2");
    expect(get("beta").manifest.version_name).toBe("0.1.0-beta.2");
    expect(get("stable").manifest.version).toBe("0.1.0");
  });

  it("leave a development build without an add-on id or update manifest, at the version in package.json", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    const { manifest } = get("development");
    expect(manifest.browser_specific_settings.gecko.id).toBeUndefined();
    expect(manifest.browser_specific_settings.gecko.update_url).toBeUndefined();
    expect(manifest.version).toBe(pkg.version);
  });

  it("declare in every build that the extension collects no data", () => {
    for (const { manifest } of Object.values(builds)) {
      expect(manifest.browser_specific_settings.gecko.data_collection_permissions).toEqual({
        required: ["none"],
      });
    }
  });

  for (const channel of Object.keys(TAGS) as (keyof typeof TAGS)[]) {
    it(`pass web-ext lint on the ${channel} build`, async () => {
      const result = await lint(get(channel).dir, channel !== "stable");
      expect(result.errors).toEqual([]);
      expect(result.warnings.map((warning) => warning.code)).not.toContain(
        "MISSING_DATA_COLLECTION_PERMISSIONS",
      );
    });
  }

  it("refuse a release tag that names no channel", async () => {
    await expect(buildFor("v0.1.0-rc.1")).rejects.toThrow(/ARC_RELEASE/);
  });
});
