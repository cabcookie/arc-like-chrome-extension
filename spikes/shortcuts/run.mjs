// ARC-4 spike: which Firefox shortcuts can an extension claim through `commands`?
//
// Starts Firefox headless with Marionette, presses each key through
// nsITextInputProcessor (the same path real key events take through the
// browser window), and records two things per key: did Firefox's own action
// run, and did the extension's command fire. It does that once without the
// probe extension (baseline) and once with it.
//
// Usage: node spikes/shortcuts/run.mjs [path/to/firefox]
// Writes spikes/shortcuts/results/<os>-<firefox version>.json.
// Throwaway spike code, not part of the build.

import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, cpSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { connect } from "./marionette.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const firefoxBin = process.argv[2] || "/opt/firefox/firefox";
const pageUrl = pathToFileURL(join(here, "page.html")).href;

// Each phase gets a fresh Firefox and profile, so nothing one probe leaves
// behind (the inspector's element picker swallows later keys) leaks into another.
async function startFirefox() {
  const port = 2828 + Math.floor(Math.random() * 1000);
  const profile = mkdtempSync(join(tmpdir(), "arc4-profile-"));
  writeFileSync(
    join(profile, "user.js"),
    [
      `user_pref("marionette.port", ${port});`,
      `user_pref("browser.shell.checkDefaultBrowser", false);`,
      `user_pref("browser.startup.page", 0);`,
      `user_pref("browser.startup.homepage_override.mstone", "ignore");`,
      `user_pref("browser.aboutwelcome.enabled", false);`,
      `user_pref("datareporting.policy.dataSubmissionEnabled", false);`,
      `user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);`,
    ].join("\n"),
  );
  const firefox = spawn(firefoxBin, ["--headless", "--marionette", "--no-remote", "--profile", profile], {
    stdio: "ignore",
    // Chrome-context scripts need this since Firefox 138.
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1" },
  });
  const m = await connect(port);
  const caps = await m.send("WebDriver:NewSession", { capabilities: {} });
  await m.send("Marionette:SetContext", { value: "chrome" });
  return {
    m,
    info: {
      version: caps.capabilities.browserVersion,
      platform: caps.capabilities.platformName,
      headless: caps.capabilities["moz:headless"],
    },
    stop() {
      m.close();
      firefox.kill();
    },
  };
}

// Helpers shared by every chrome-context script.
const PRELUDE = `
const win = window;
const gBrowser = win.gBrowser;
const sleep = ms => new Promise(r => win.setTimeout(r, ms));
const MODS = {
  Ctrl: ["Control", "ControlLeft", 17],
  Shift: ["Shift", "ShiftLeft", 16],
  Alt: ["Alt", "AltLeft", 18],
};
function keyInit(key, shift) {
  if (key === "Tab") return { key: "Tab", code: "Tab", keyCode: 9 };
  if (key === "Period") return { key: ".", code: "Period", keyCode: 190 };
  if (/^[0-9]$/.test(key)) return { key, code: "Digit" + key, keyCode: 48 + Number(key) };
  return { key: shift ? key.toUpperCase() : key.toLowerCase(), code: "Key" + key.toUpperCase(), keyCode: key.toUpperCase().charCodeAt(0) };
}
function tipFor(target) {
  const tip = Components.classes["@mozilla.org/text-input-processor;1"].createInstance(Components.interfaces.nsITextInputProcessor);
  if (!tip.beginInputTransactionForTests(target)) throw new Error("TextInputProcessor unavailable");
  return tip;
}
// presses: how often the main key is pressed while the modifiers stay down.
function press(combo, { target = win, presses = 1, releaseModifiers = true, tip = tipFor(target) } = {}) {
  const parts = combo.split("+");
  const key = parts.pop();
  const KE = target.KeyboardEvent;
  for (const m of parts) {
    const [k, c, kc] = MODS[m];
    tip.keydown(new KE("", { key: k, code: c, keyCode: kc }));
  }
  const init = keyInit(key, parts.includes("Shift"));
  for (let i = 0; i < presses; i++) {
    tip.keydown(new KE("", init));
    tip.keyup(new KE("", init));
  }
  if (releaseModifiers) {
    for (const m of parts.reverse()) {
      const [k, c, kc] = MODS[m];
      tip.keyup(new KE("", { key: k, code: c, keyCode: kc }));
    }
  }
  return tip;
}
async function resetTabs(url) {
  // Three tabs on the probe page, the middle one selected and focused.
  const at = i => url + (url.includes("?") ? "&" : "?") + "n=" + i;
  while (gBrowser.tabs.length < 3) gBrowser.addTrustedTab(at(gBrowser.tabs.length));
  while (gBrowser.tabs.length > 3) gBrowser.removeTab(gBrowser.tabs[gBrowser.tabs.length - 1], { animate: false });
  for (let i = 0; i < 3; i++) {
    const b = gBrowser.tabs[i].linkedBrowser;
    const want = at(i);
    if (b.currentURI.spec !== want) {
      b.fixupAndLoadURIString(want, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
    }
  }
  for (let i = 0; i < 3; i++) {
    for (let t = 0; t < 100 && (gBrowser.tabs[i].linkedBrowser.currentURI.spec !== at(i) || gBrowser.tabs[i].linkedBrowser.webProgress.isLoadingDocument); t++) await sleep(50);
  }
  gBrowser.selectedTab = gBrowser.tabs[1];
  await sleep(100);
  win.StarUI?.panel?.hidePopup?.();
  win.focus();
  gBrowser.selectedBrowser.focus();
  await sleep(200);
}
`;

const PROBE = `
const [url, combo, addonId] = arguments;
${PRELUDE}
await resetTabs(url);
const bm = await PlacesUtils.bookmarks.fetch({ url: new URL(gBrowser.currentURI.spec) });
if (bm) await PlacesUtils.bookmarks.remove(bm);
const before = {
  tabs: gBrowser.tabs.length,
  selected: gBrowser.tabs.indexOf(gBrowser.selectedTab),
  browser: gBrowser.selectedBrowser,
};
win.gURLBar.blur();
gBrowser.selectedBrowser.focus();
await sleep(100);
before.urlbarFocused = !!win.gURLBar.focused;
win.__arc4Fired = [];
const handledBy = [];
// A <key> with a command attribute runs that <command>; one without fires on itself.
const onCommand = e => {
  const t = e.target;
  const keyset = t.localName === "key" ? t.closest("keyset") : null;
  handledBy.push(t.localName + "#" + (t.id || "(no id)") + (keyset ? " in #" + keyset.id : ""));
};
win.document.addEventListener("command", onCommand, true);
press(combo);
await sleep(combo === "Ctrl+Shift+C" ? 2500 : 700);
const after = {
  tabs: gBrowser.tabs.length,
  selected: gBrowser.tabs.indexOf(gBrowser.selectedTab),
  urlbarFocused: !!win.gURLBar.focused,
  bookmarked: !!(await PlacesUtils.bookmarks.fetch({ url: new URL(before.browser.currentURI?.spec || "about:blank") }).catch(() => null)),
  starPanel: win.StarUI?.panel?.state || null,
  toolbox: !!win.document.querySelector(".devtools-toolbox-bottom-iframe,.devtools-toolbox-side-iframe"),
  pageSaw: before.browser.contentTitle,
};
// Firefox's own action ran if one of its <key> or <command> elements fired,
// or (for Ctrl+Tab, handled in tabbrowser's keydown listener) the tab changed.
const firefoxAction =
  handledBy.some(h => !h.includes("ext-keyset-id")) ||
  after.tabs !== before.tabs ||
  after.selected !== before.selected ||
  (after.urlbarFocused && !before.urlbarFocused) ||
  after.starPanel === "open";
win.document.removeEventListener("command", onCommand, true);
// Clean up whatever Firefox did, so the next probe starts the same way.
if (after.toolbox && gBrowser.getTabForBrowser(before.browser)) {
  gBrowser.removeTab(gBrowser.getTabForBrowser(before.browser), { animate: false });
}
win.StarUI?.panel?.hidePopup?.();
const bm2 = await PlacesUtils.bookmarks.fetch({ url: new URL(before.browser.currentURI?.spec || "about:blank") }).catch(() => null);
if (bm2) await PlacesUtils.bookmarks.remove(bm2);
return {
  combo,
  firefoxAction,
  extensionCommand: win.__arc4Fired.length ? win.__arc4Fired : null,
  handledBy,
  observed: { ...after, before: { tabs: before.tabs, selected: before.selected, urlbarFocused: before.urlbarFocused } },
};
`;

// Hook the point where Firefox hands a matched shortcut to the extension.
const HOOK = `
const [addonId] = arguments;
const ext = WebExtensionPolicy.getByID(addonId).extension;
for (let i = 0; i < 50 && !ext.shortcuts; i++) await new Promise(r => window.setTimeout(r, 100));
const original = ext.shortcuts.onCommand;
ext.shortcuts.onCommand = name => { (window.__arc4Fired ||= []).push(name); original(name); };
const keyset = window.document.getElementById("ext-keyset-id-" + ext.shortcuts.id);
return [...keyset.children].map(k => ({ modifiers: k.getAttribute("modifiers"), key: k.getAttribute("key"), keycode: k.getAttribute("keycode") }));
`;

const STORAGE = `
const [addonId] = arguments;
const { ExtensionStorageIDB } = ChromeUtils.importESModule("resource://gre/modules/ExtensionStorageIDB.sys.mjs");
const ext = WebExtensionPolicy.getByID(addonId).extension;
const db = await ExtensionStorageIDB.open(ExtensionStorageIDB.getStoragePrincipal(ext));
return (await db.get(["log"])).log || [];
`;

// What the about:addons "Manage Extension Shortcuts" view would say:
// it refuses a shortcut when getSystemActionForEvent() matches the key event
// or isSystem() finds a Firefox <key> element with the same combination.
const MANAGE_SHORTCUTS_LOGIC = `
const combos = arguments[0];
const { ShortcutUtils } = ChromeUtils.importESModule("resource://gre/modules/ShortcutUtils.sys.mjs");
const out = {};
for (const combo of combos) {
  const parts = combo.split("+");
  const key = parts.pop();
  const ev = new window.KeyboardEvent("keydown", {
    key: key === "Tab" ? "Tab" : key.toLowerCase(),
    keyCode: key === "Tab" ? 9 : key.charCodeAt(0),
    ctrlKey: parts.includes("Ctrl"), shiftKey: parts.includes("Shift"), altKey: parts.includes("Alt"),
  });
  out[combo] = {
    validate: ShortcutUtils.validate(combo),
    validateAsManifest: ShortcutUtils.validate(combo, { extensionManifest: true }),
    systemAction: ShortcutUtils.getSystemActionForEvent(ev),
    isSystem: !!ShortcutUtils.isSystem(window, combo),
  };
}
const keys = {};
for (const id of ["addBookmarkAsKb", "key_newNavigatorTab", "focusURLBar", "focusURLBar2", "key_close", "key_selectTab1", "key_selectLastTab"]) {
  const k = window.document.getElementById(id);
  keys[id] = k && { modifiers: k.getAttribute("modifiers"), key: k.getAttribute("key"), reserved: k.getAttribute("reserved") };
}
const inspector = [...window.document.querySelectorAll("#devtoolsKeyset key")].map(k => ({ id: k.id, modifiers: k.getAttribute("modifiers"), key: k.getAttribute("key") }));
return { out, keys, inspector };
`;

// Drives the real about:addons "Manage Extension Shortcuts" view: focuses the
// probe extension's shortcut field, types each combination, reads the error.
const MANAGE_SHORTCUTS_UI = `
const [addonId, combos] = arguments;
${PRELUDE}
await win.BrowserAddonUI.openAddonsMgr("addons://shortcuts/shortcuts");
let doc;
for (let i = 0; i < 100; i++) {
  doc = gBrowser.selectedBrowser.contentDocument;
  if (doc?.querySelectorAll?.(".shortcut-input").length) break;
  await sleep(100);
}
const card = [...doc.querySelectorAll("moz-card")].find(c => c.getAttribute("addon-id") === addonId);
const inputs = [...card.querySelectorAll(".shortcut-input")];
// The first field is visible without expanding the card; later ones are
// hidden behind "show more" and cannot take focus.
const input = inputs[0];
const errorBox = doc.querySelector("addon-shortcuts .error-message");
const out = {};
win.focus();
gBrowser.selectedBrowser.focus();
doc.defaultView.focus();
for (const combo of combos) {
  errorBox.style.visibility = "hidden";
  input.focus();
  await sleep(100);
  press(combo, { target: doc.defaultView });
  await sleep(200);
  out[combo] = {
    stillOnAboutAddons: gBrowser.selectedBrowser.currentURI.spec === "about:addons",
    assigned: input.getAttribute("shortcut") || null,
    error: errorBox.style.visibility === "visible"
      ? doc.l10n.getAttributes(errorBox.querySelector(".error-message-label")).id
      : null,
  };
  input.blur();
  await sleep(100);
}
// The tab stays open: about:addons may have replaced the window's only tab.
return { field: input.getAttribute("name"), out };
`;

// Ctrl+Shift+C goes last: it starts the inspector's element picker.
const COMBOS = ["Ctrl+D", "Ctrl+T", "Ctrl+L", "Ctrl+W", "Ctrl+1", "Ctrl+9", "Alt+1", "Ctrl+Tab", "Ctrl+Period", "Ctrl+Shift+C"];
const UI_COMBOS = ["Ctrl+D", "Ctrl+T", "Ctrl+L", "Ctrl+W", "Ctrl+2", "Ctrl+Shift+C", "Ctrl+Tab"];

// Ctrl held: press the stand-in cycle key three times, then release Ctrl.
const HOLD = `
const [url] = arguments;
${PRELUDE}
await resetTabs(url);
const browser = gBrowser.selectedBrowser;
win.__arc4Fired = [];
const tip = press("Ctrl+Period", { presses: 3, releaseModifiers: false });
await sleep(300);
const whileHeld = win.__arc4Fired.slice();
tip.keyup(new win.KeyboardEvent("", { key: "Control", code: "ControlLeft", keyCode: 17 }));
await sleep(300);
return { firedWhileHeld: whileHeld, firedAfterRelease: win.__arc4Fired.slice(whileHeld.length), pageSaw: browser.contentTitle };
`;

// Cmd+D fallback: Firefox's Ctrl+D creates the bookmark, the extension moves it.
const FALLBACK = `
const [url, addonId] = arguments;
${PRELUDE}
const { ExtensionStorageIDB } = ChromeUtils.importESModule("resource://gre/modules/ExtensionStorageIDB.sys.mjs");
const ext = WebExtensionPolicy.getByID(addonId).extension;
const readLog = async () => (await (await ExtensionStorageIDB.open(ExtensionStorageIDB.getStoragePrincipal(ext))).get(["log"])).log || [];
for (let i = 0; i < 50 && !(await readLog()).some(e => e.type === "ready"); i++) await sleep(100);
await resetTabs(url);
const pageUrl = gBrowser.currentURI.spec;
const where = async () => {
  const bm = await PlacesUtils.bookmarks.fetch({ url: new URL(pageUrl) });
  if (!bm) return null;
  const parent = await PlacesUtils.bookmarks.fetch(bm.parentGuid);
  return { parentTitle: parent.title, parentGuid: bm.parentGuid };
};
const out = { defaultFolderPref: Services.prefs.getCharPref("browser.bookmarks.defaultLocation", "(unset)") };
press("Ctrl+D");
await sleep(1000);
out.afterFirstPress = {
  bookmark: await where(),
  starPanel: win.StarUI.panel.state,
  panelFolderLabel: win.document.getElementById("editBMPanel_folderMenuList")?.label ?? null,
};
// Close the panel the way "Done" does, then look again.
win.StarUI.panel.hidePopup();
await sleep(800);
out.afterPanelClosed = { bookmark: await where() };
press("Ctrl+D");
await sleep(1000);
out.afterSecondPress = {
  bookmark: await where(),
  starPanel: win.StarUI.panel.state,
  panelHeader: win.document.getElementById("editBookmarkPanelTitle")?.textContent || null,
};
win.StarUI.panel.hidePopup();
await sleep(300);
out.extensionLog = await readLog();
return out;
`;

// Ctrl+Tab fallback: Firefox's recent-order setting, with and without a hidden
// tab (the way an extension would hide other Spaces' tabs via tabs.hide()).
const CTRL_TAB_MRU = `
const [url] = arguments;
${PRELUDE}
Services.prefs.setBoolPref("browser.ctrlTab.sortByRecentlyUsed", true);
await resetTabs(url);
gBrowser.addTrustedTab(url + "?n=3");
await sleep(500);
const t = [...gBrowser.tabs];
const run = async (hideFourth, presses) => {
  for (const i of [2, 3, 0, 1]) { gBrowser.selectedTab = t[i]; await sleep(150); }
  if (hideFourth) gBrowser.hideTab(t[3]);
  else gBrowser.showTab(t[3]);
  gBrowser.selectedBrowser.focus();
  await sleep(200);
  const tip = press("Ctrl+Tab", { presses, releaseModifiers: false });
  await sleep(400);
  const panelOpenWhileHeld = win.ctrlTab.isOpen;
  tip.keyup(new win.KeyboardEvent("", { key: "Control", code: "ControlLeft", keyCode: 17 }));
  await sleep(400);
  return { hiddenTab: hideFourth ? 3 : null, presses, landedOn: t.indexOf(gBrowser.selectedTab), panelOpenWhileHeld };
};
// Use order 2, 3, 0, 1 (1 is current): recent order is 1, 0, 3, 2; tab order is 0, 1, 2, 3.
const out = { order: "used 2, 3, 0, then 1", runs: [] };
out.runs.push(await run(false, 1));
out.runs.push(await run(false, 2));
out.runs.push(await run(true, 2));
gBrowser.showTab(t[3]);
return out;
`;

// A manifest that names Ctrl+Tab: does Firefox refuse the add-on, or only the key?
function variantWithCtrlTab() {
  const dir = mkdtempSync(join(tmpdir(), "arc4-ctrltab-"));
  cpSync(join(here, "extension"), dir, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  manifest.browser_specific_settings.gecko.id = "arc4-ctrltab@spike";
  manifest.commands = { cycle: { suggested_key: { default: "Ctrl+Tab" }, description: "Ctrl+Tab" } };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  return dir;
}

const results = { startedAt: new Date().toISOString() };

// Phase 1: Firefox alone.
let ff = await startFirefox();
try {
  results.firefox = ff.info;
  // Plus candidate replacement keys for copy URL, to see whether Firefox uses them.
  results.manageShortcutsLogic = await ff.m.chrome(MANAGE_SHORTCUTS_LOGIC, [[...COMBOS, "Alt+Shift+C", "Ctrl+Alt+C"]]);
  results.baseline = [];
  for (const combo of COMBOS) results.baseline.push(await ff.m.chrome(PROBE, [pageUrl, combo]));
} finally {
  ff.stop();
}

// Phase 2: the same keys with the probe extension installed.
ff = await startFirefox();
try {
  const addonId = (await ff.m.send("Addon:Install", { path: join(here, "extension"), temporary: true })).value;
  results.registeredKeys = await ff.m.chrome(HOOK, [addonId]);
  results.ctrlHeld = await ff.m.chrome(HOLD, [pageUrl]);
  results.withExtension = [];
  for (const combo of COMBOS) results.withExtension.push(await ff.m.chrome(PROBE, [pageUrl, combo]));
  results.extensionLog = await ff.m.chrome(STORAGE, [addonId]);
  try {
    const id = (await ff.m.send("Addon:Install", { path: variantWithCtrlTab(), temporary: true })).value;
    results.manifestWithCtrlTab = { installed: true, id };
  } catch (e) {
    results.manifestWithCtrlTab = { installed: false, error: String(e.message) };
  }
} finally {
  ff.stop();
}

// Phase 3: can a page (or a content script) keep a key from Firefox by
// cancelling the key event?
ff = await startFirefox();
try {
  results.pageCancels = [];
  for (const combo of COMBOS.filter(c => c.startsWith("Ctrl+") && c !== "Ctrl+Period")) {
    results.pageCancels.push(await ff.m.chrome(PROBE, [pageUrl + "?block=1", combo]));
  }
} finally {
  ff.stop();
}

// Phase 4: the Cmd+D fallback through bookmarks.onCreated.
ff = await startFirefox();
try {
  const addonId = (await ff.m.send("Addon:Install", { path: join(here, "fallback-extension"), temporary: true })).value;
  results.cmdDFallback = await ff.m.chrome(FALLBACK, [pageUrl, addonId]);
} finally {
  ff.stop();
}

// Phase 5: Firefox's recent-order Ctrl+Tab as the fallback for requirement 8.
ff = await startFirefox();
try {
  results.ctrlTabRecentOrder = await ff.m.chrome(CTRL_TAB_MRU, [pageUrl]);
} finally {
  ff.stop();
}

// Phase 6: the about:addons "Manage Extension Shortcuts" view, typed into.
ff = await startFirefox();
try {
  const addonId = (await ff.m.send("Addon:Install", { path: join(here, "extension"), temporary: true })).value;
  results.manageShortcutsUi = await ff.m.chrome(MANAGE_SHORTCUTS_UI, [addonId, UI_COMBOS]);
} finally {
  ff.stop();
}

const os = (results.firefox.platform || process.platform).toLowerCase();
mkdirSync(join(here, "results"), { recursive: true });
const out = join(here, "results", `${os}-firefox-${results.firefox.version}.json`);
writeFileSync(out, JSON.stringify(results, null, 2) + "\n");
console.log(JSON.stringify(results, null, 2));
console.error(`\nwrote ${out}`);
