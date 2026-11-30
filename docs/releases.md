# Releases

The extension ships in three channels (GENESIS.md, "Releases and website"). This page says how the alpha and the beta channel work, step by step; stable follows a later ticket.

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

The Alpha workflow (`.github/workflows/alpha.yml`) runs on every push to `main`, every 15 minutes, and when started by hand:

1. `scripts/release/plan.mjs` compares `HEAD` with the last alpha tag. When nothing in `src/`, `public/` or `wxt.config.ts` changed, the run stops. When the last alpha's GitHub release was published less than 90 minutes ago, or addons.mozilla.org throttled the last signing and the throttle has not lifted, the run stops too and says from when the next run signs (the alpha budget, below). Otherwise it names the next tag, `vX.Y.Z-alpha.N`, for the X.Y.Z in `package.json`.
2. The extension is built for that tag and linted with `web-ext lint --self-hosted`.
3. `scripts/release/notes.mjs` writes the notes from the change fragments added since the last alpha.
4. `scripts/release/sign.mjs` signs the build through addons.mozilla.org's unlisted channel, with the secrets `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET`.
5. `gh release create` tags the commit and creates a prerelease with the signed `.xpi` and the notes.
6. The workflow starts the Pages workflow, which deploys the website again. `scripts/release/site.mjs` reads the GitHub releases and writes into a copy of `site/`, for alpha and beta alike, the channel's update manifest, its newest release on the install page (its file under `downloads/`) and its release notes. Nothing is committed back to `main`.

### The alpha budget

addons.mozilla.org limits how often one API key may submit an add-on version for signing: 3 a minute, 10 an hour and 24 submissions a day, counted over the last 24 hours ([`throttling.py` in addons-server](https://github.com/mozilla/addons-server/blob/master/src/olympia/api/throttling.py), the `addon_submission_throttles`; the file upload before each submission has its own limits of 6 a minute, 20 an hour and 48 a day). addons.mozilla.org's API documentation names no numbers; it only answers a submission over a limit with `Request was throttled. Expected available in N seconds.` Every alpha and every beta signs with the same key, so they share the 24 a day. On 2026-11-30 the Alpha workflow signed 24 alphas between 11:00 and 17:30 UTC, and the first beta at 18:08 had to wait 61124 seconds, until the first of those alphas was 24 hours old.

So alphas keep 90 minutes apart (`ALPHA_INTERVAL_MINUTES` in `scripts/release/plan.mjs`): at most 16 alphas a day, which leaves 8 submissions for betas and re-runs. A push within 90 minutes of the last alpha signs nothing; the first run after the 90 minutes, at the latest 15 minutes later, signs the newest `main`, which holds every change since the last alpha. No product change waits longer than 105 minutes for its alpha.

When addons.mozilla.org throttles a signing anyway, the run fails with the wait, for example `sign: addons.mozilla.org throttled the signing; it accepts the next submission in 16 h 59 min, at 2026-12-01 11:08 UTC. Nothing was published; …`. Nothing is tagged or released. For an alpha, the workflow keeps the time the throttle lifts in the Actions cache (`amo-throttle.json`), the next runs sign nothing before it, and the first run after it signs the alpha, so it is not lost.

To see what the signing step would run, without the secrets:

```sh
ARC_RELEASE=v0.1.0-alpha.1 pnpm build
node scripts/release/sign.mjs --dry-run --source-dir .output/firefox-mv3 --artifacts-dir web-ext-artifacts
```

Once X.Y.Z is released as stable, the plan refuses further alphas of it: raise the version in `package.json`.

## A beta for a planned release

A beta is a planned release whose scope is met. pm proposes it, the owner approves it, and pm cuts and tags it (GENESIS.md). The examples use `0.2`; put in the X.Y of the release.

### 1. Cut the release branch

Check that `package.json` on `main` holds the release's plain X.Y.Z, here `0.2.0`, then cut `release/X.Y` from `main`:

```sh
git fetch origin main
git switch --create release/0.2 origin/main
git push --set-upstream origin release/0.2
```

Then raise the version in `package.json` on `main` to the next release, here `0.3.0`, in a PR of its own, so the alphas go on towards the next release while the beta waits. The alpha plan refuses a version that is released as stable, so `main` must not stay at `0.2.0` once `v0.2.0` exists.

### 2. Write the curated notes

The beta's notes are curated, not generated: an agent writes `release-notes/0.2.md` in a PR against `release/0.2`, and pm merges it. The file holds the notes of the whole X.Y release in Markdown (headings, lists and paragraphs), written for users; the change fragments under `changes/` are its raw material. Each beta of `0.2.x` publishes the file as it stands on the tagged commit, so a later beta updates the same file.

Without the file, or with an empty one, the Beta workflow stops with: `release-notes/0.2.md is missing or empty on release/0.2: write the curated beta notes there`.

### 3. Tag the beta

On the release branch, ask for the next tag and push it:

```sh
git fetch origin release/0.2 --tags
git switch release/0.2 && git pull
node scripts/release/beta.mjs --next     # prints v0.2.0-beta.1
git tag v0.2.0-beta.1
git push origin v0.2.0-beta.1
```

Pushing the tag starts the Beta workflow (`.github/workflows/beta.yml`):

1. `scripts/release/beta.mjs --tag` checks the tag and stops the run, saying why, when the tag is not on `release/0.2`, names another X.Y.Z than `package.json`, skips a number or repeats one, follows a stable `v0.2.0`, or the notes are missing.
2. The extension is built for the tag, as "Browse-like-with-Arc Beta" with the add-on id `browse-like-with-arc-beta@cabcookie.github.io` and version `0.2.0.1`, and linted with `web-ext lint --self-hosted`.
3. `scripts/release/sign.mjs` signs the build through addons.mozilla.org's unlisted channel, with the same secrets as the alpha, `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET`.
4. `gh release create` makes a prerelease of the tag with the signed `.xpi` and `release-notes/0.2.md` as its notes.

The Pages workflow then deploys the website again: the beta appears on the install page next to the alpha, in the release notes, and in `updates/beta.json`, from which Firefox updates installed betas on its own. The beta has its own add-on id and its own update manifest, so a beta never updates into the alpha, nor an alpha into the beta.

When the workflow stops before the release for any other reason than a throttle, nothing was published. Fix the cause on `release/0.2`, delete the tag and push it again on the fixed commit:

```sh
git push origin :refs/tags/v0.2.0-beta.1
git tag --force v0.2.0-beta.1 origin/release/0.2
git push origin v0.2.0-beta.1
```

### 4. Fix a beta

A fix lands on `main` first, as every change does: its own ticket, test and change fragment. Then it is brought onto the release branch in a PR against `release/0.2`:

```sh
git fetch origin release/0.2 main
git switch --create fix/ARC-123-on-0.2 origin/release/0.2
git cherry-pick -x <commit of the fix on main>
```

The same PR updates `release-notes/0.2.md` for the fix. Once pm merges it, pm tags the next beta, `v0.2.0-beta.2`, as in step 3.

### 5. Re-run a throttled beta

When addons.mozilla.org throttles the beta's signing, the Sign step fails with the wait and the time the throttle lifts (the alpha budget, above). Nothing was published and the tag is right, so do not delete or move it: once that time has passed, re-run the failed job, in the run's page on GitHub ("Re-run jobs", "Re-run failed jobs") or with:

```sh
gh run rerun <run id> --failed
```

### The dry run on pull requests

The Beta workflow also runs on every pull request, without signing: it plans the next beta of `package.json`, builds and lints it, and prints the command `sign.mjs` would run. The secrets appear only in the Sign step, which runs only for a pushed tag, and `web-ext` reads them from the environment, so no step prints them. A Beta dry run never deploys the website. To run the dry run locally:

```sh
ARC_RELEASE=$(node scripts/release/beta.mjs --next) pnpm build
pnpm exec web-ext lint --self-hosted --source-dir .output/firefox-mv3
node scripts/release/sign.mjs --dry-run --source-dir .output/firefox-mv3 --artifacts-dir web-ext-artifacts
```
