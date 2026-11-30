# Releases

The extension ships in three channels (GENESIS.md, "Releases and website"). This page says how the alpha channel works; beta and stable follow later tickets.

## Channels

Each channel is its own add-on, with its own id (`scripts/release/channels.mjs`). A build gets a channel only when `ARC_RELEASE` names the tag it is for:

```sh
ARC_RELEASE=v0.1.0-alpha.4 pnpm build   # alpha: "Browse-like-with-Arc Alpha", version 0.1.0.4, version name 0.1.0-alpha.4
pnpm build                              # development: "Browse-like-with-Arc", no add-on id, the version in package.json
```

Alpha and beta carry an `update_url` to `updates/alpha.json` or `updates/beta.json` on the website; stable updates from addons.mozilla.org. Every build declares that it collects no data.

Firefox ignores `version_name`: its manifest schema has no such key (checked in Firefox 161), so `browser.management.getSelf()` reports no `versionName`, and about:addons shows only the numeric version, `0.1.0.1` for `v0.1.0-alpha.1`. The build still writes `version_name`, for the Chrome port and for the day Firefox reads it; `tests/firefox/release.firefox.test.ts` pins what Firefox reports today and fails when that changes.

So the stage shows in the add-on's name instead (ARC-27): an alpha build is "Browse-like-with-Arc Alpha", a beta build "Browse-like-with-Arc Beta", and stable and development builds keep "Browse-like-with-Arc". `scripts/release/channels.mjs` holds the name per channel, next to its id. Firefox shows that name in about:addons, in the toolbar's extension menu and as the sidebar's title (`sidebar_action.default_title`, which the build sets to the same name). The full version with its stage shows on the website and in the GitHub release.

`web-ext lint` passes every channel's build without errors. Two warnings are expected and need no fix:

- `UNSAFE_VAR_ASSIGNMENT`: an `innerHTML` assignment inside Svelte's runtime in the sidebar's bundle, not in our code; Svelte only assigns its own compiled templates there.
- `KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION`: `data_collection_permissions` needs a newer Firefox for Android than `strict_min_version` 140; the extension does not target Android.

## An alpha on every product change

The Alpha workflow (`.github/workflows/alpha.yml`) runs on every push to `main`:

1. `scripts/release/plan.mjs` compares `HEAD` with the last alpha tag. When nothing in `src/`, `public/` or `wxt.config.ts` changed, the run stops. Otherwise it names the next tag, `vX.Y.Z-alpha.N`, for the X.Y.Z in `package.json`.
2. The extension is built for that tag and linted with `web-ext lint --self-hosted`.
3. `scripts/release/notes.mjs` writes the notes from the change fragments added since the last alpha.
4. `scripts/release/sign.mjs` signs the build through addons.mozilla.org's unlisted channel, with the secrets `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET`.
5. `gh release create` tags the commit and creates a prerelease with the signed `.xpi` and the notes.

After every successful Alpha run, the Pages workflow deploys the website again. `scripts/release/site.mjs` reads the GitHub releases and writes into a copy of `site/` the alpha update manifest, the newest alpha on the install page (its file under `downloads/`) and the alpha release notes. Nothing is committed back to `main`.

To see what the signing step would run, without the secrets:

```sh
ARC_RELEASE=v0.1.0-alpha.1 pnpm build
node scripts/release/sign.mjs --dry-run --source-dir .output/firefox-mv3 --artifacts-dir web-ext-artifacts
```

Once X.Y.Z is released as stable, the plan refuses further alphas of it: raise the version in `package.json`.
