// ARC-6 spike: opens the command bar in each candidate surface and times it,
// records visits per container from tabs.onUpdated, and benchmarks the search.
// Every result goes to the run script's local server; the run script steers
// the steps through /cmd.
"use strict";

const SERVER = "http://127.0.0.1:8766";
const clock = () => performance.timeOrigin + performance.now();
const BAR = (surface, extra = "") => browser.runtime.getURL(`bar.html?surface=${surface}${extra}`);

async function report(name, value) {
  await fetch(`${SERVER}/report`, { method: "POST", body: JSON.stringify({ name, value }) });
}

async function attempt(fn, ms = 10000) {
  try {
    const timeout = new Promise((_, fail) =>
      setTimeout(() => fail(new Error(`no answer after ${ms} ms`)), ms));
    return { ok: true, value: await Promise.race([fn(), timeout]) };
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) };
  }
}

const stats = (times) => {
  const sorted = [...times].sort((a, b) => a - b);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const round = (n) => Math.round(n * 100) / 100;
  return { n: sorted.length, min: round(sorted[0]), median: round(at(0.5)), p95: round(at(0.95)), max: round(sorted[sorted.length - 1]) };
};

// ---- search, served to the bar page --------------------------------------
let index = buildIndex(makeData());
const queries = [];

// ---- waiting for the bar page to be painted --------------------------------
const waiters = new Map();
function painted(surface, ms = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { waiters.delete(surface); reject(new Error(`${surface} not painted after ${ms} ms`)); }, ms);
    waiters.set(surface, (message) => { clearTimeout(timer); resolve(message); });
  });
}

browser.runtime.onMessage.addListener((message) => {
  if (message.type === "search") {
    queries.push(message.q);
    return Promise.resolve(search(index, message.q));
  }
  if (message.type === "painted") {
    waiters.get(message.surface)?.(message);
    waiters.delete(message.surface);
  }
  if (message.type === "round-trips") report(`round-trips-${message.surface}`, stats(message.times));
});

// ---- the surfaces ----------------------------------------------------------
// Each open* returns { ms, ...facts } once the bar is painted with its field
// focused; ms counts from `start` (default: the call itself).

function centredOver(win, width, height) {
  return {
    left: Math.round(win.left + (win.width - width) / 2),
    top: Math.round(win.top + Math.max(0, (win.height - height) / 4)),
    width, height,
  };
}

let barWindowId = null;
async function openWindow(start = clock(), extra = "") {
  const parent = await browser.windows.getLastFocused();
  const asked = centredOver(parent, 680, 480);
  const wait = painted("window");
  const win = await browser.windows.create({ type: "popup", url: BAR("window", extra), ...asked });
  barWindowId = win.id;
  const message = await wait;
  const got = await browser.windows.get(win.id, { populate: true });
  return {
    ms: message.at - start, focused: message.focused, asked,
    got: { left: got.left, top: got.top, width: got.width, height: got.height, type: got.type, focused: got.focused },
    parent: { left: parent.left, top: parent.top, width: parent.width, height: parent.height },
    tabUrl: got.tabs[0].url,
  };
}
async function closeWindow() {
  if (barWindowId !== null) await browser.windows.remove(barWindowId);
  barWindowId = null;
}

async function openActionPopup(start = clock()) {
  const wait = painted("action-popup");
  await browser.action.openPopup();
  const message = await wait;
  return { ms: message.at - start, focused: message.focused, view: message.view };
}
async function closeActionPopup() {
  await browser.runtime.sendMessage({ type: "close-bar" }).catch(() => {});
}

// Injected into the page. Builds a closed shadow root holding either an iframe
// with the extension's bar page, or (mode "shadow") the field itself.
function injectOverlay(barUrl, mode) {
  document.getElementById("arc6-command-bar")?.remove();
  const host = document.createElement("div");
  host.id = "arc6-command-bar";
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.15)";
  const root = host.attachShadow({ mode: "closed" });
  if (mode === "shadow") {
    const box = document.createElement("div");
    box.style.cssText = "position:absolute;left:50%;top:20%;transform:translateX(-50%);width:640px;padding:12px;background:#fff;border-radius:12px";
    const input = document.createElement("input");
    input.style.cssText = "width:100%;font-size:20px;border:0;outline:0";
    input.placeholder = "Search (shadow DOM, no iframe)";
    box.append(input);
    root.append(box);
    document.documentElement.append(host);
    input.focus();
    browser.runtime.sendMessage({ type: "painted", surface: "overlay-shadow", at: performance.timeOrigin + performance.now(), focused: document.activeElement === host });
    return "shadow";
  }
  const frame = document.createElement("iframe");
  frame.src = barUrl;
  frame.style.cssText = "position:absolute;left:50%;top:20%;transform:translateX(-50%);width:664px;height:440px;border:0;color-scheme:normal;background:transparent";
  root.append(frame);
  document.documentElement.append(host);
  // Hand the keyboard to the iframe once its page has loaded. Mode
  // "iframe+window.focus" first calls window.focus(), to see whether that
  // pulls the focus out of Firefox's own UI (the URL bar).
  frame.addEventListener("load", () => {
    if (mode === "iframe+window.focus") window.focus();
    frame.focus();
  }, { once: true });
  return mode;
}
function removeOverlay() {
  document.getElementById("arc6-command-bar")?.remove();
}

let overlayMode = "iframe";
async function openOverlay(tabId, start = clock(), mode = overlayMode) {
  const surface = mode === "shadow" ? "overlay-shadow" : "overlay";
  const wait = painted(surface);
  await browser.scripting.executeScript({ target: { tabId }, func: injectOverlay, args: [BAR("overlay"), mode] });
  const message = await wait;
  return { ms: message.at - start, focused: message.focused, view: message.view };
}
async function closeOverlay(tabId) {
  await browser.scripting.executeScript({ target: { tabId }, func: removeOverlay }).catch(() => {});
}

async function activeTab() {
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

async function repeat(n, open, close) {
  const runs = [];
  for (let i = 0; i < n; i++) {
    const result = await attempt(open);
    runs.push(result);
    await attempt(close);
    await new Promise((r) => setTimeout(r, 300));
  }
  const times = runs.filter((r) => r.ok).map((r) => r.value.ms);
  return { first: runs[0], stats: times.length ? stats(times) : null, failures: runs.filter((r) => !r.ok).map((r) => r.error) };
}

// ---- the keyboard command: the only way to get activeTab -------------------
let commandCount = 0;
let holdOverlay = false;
browser.commands.onCommand.addListener(async (name, tab) => {
  const start = clock();
  commandCount += 1;
  const id = commandCount;
  const result = await attempt(() => openOverlay(tab.id, start));
  if (!holdOverlay) await closeOverlay(tab.id);
  await report(`command-${id}`, { name, tabUrl: tab.url, tabStore: tab.cookieStoreId, overlay: result });
});

// ---- per-Space visits from tabs.onUpdated ----------------------------------
const visitLog = [];
let visitTabs = new Set();
browser.tabs.onUpdated.addListener((tabId, change, tab) => {
  // Log every event of the probe's tabs, so a run without the tabs permission
  // shows what it gets instead of the URL.
  if (!visitTabs.has(tabId)) return;
  visitLog.push({
    tabId, cookieStoreId: tab.cookieStoreId, incognito: tab.incognito,
    changeKeys: Object.keys(change).sort(),
    change: { ...("url" in change ? { url: change.url } : {}), ...("title" in change ? { title: change.title } : {}), ...("status" in change ? { status: change.status } : {}) },
    tabUrl: tab.url ?? null, tabTitle: tab.title ?? null,
  });
});
const historyEvents = [];
if (browser.history) {
  browser.history.onVisited.addListener((item) => {
    if (item.url.includes("/visit/")) historyEvents.push(item);
  });
}

async function probeVisits() {
  const a = await browser.contextualIdentities.create({ name: "Space A", color: "blue", icon: "circle" });
  const b = await browser.contextualIdentities.create({ name: "Space B", color: "red", icon: "circle" });
  // Each tab starts on about:blank and is registered before it navigates, so
  // no event is missed.
  const tabA = await browser.tabs.create({ cookieStoreId: a.cookieStoreId, active: false });
  const tabB = await browser.tabs.create({ cookieStoreId: b.cookieStoreId, active: false });
  const tabD = await browser.tabs.create({ active: false });
  visitTabs = new Set([tabA.id, tabB.id, tabD.id]);
  await browser.tabs.update(tabA.id, { url: `${SERVER}/visit/a1?next=/visit/a2` });
  await browser.tabs.update(tabB.id, { url: `${SERVER}/visit/b1` });
  await browser.tabs.update(tabD.id, { url: `${SERVER}/redirect` });
  await new Promise((r) => setTimeout(r, 5000));
  const visited = {};
  for (const entry of visitLog) {
    if (!entry.change.url || entry.change.url === "about:blank") continue;
    (visited[entry.cookieStoreId] ??= []).push(entry.change.url.replace(SERVER, ""));
  }
  await report("visits-tabs-onUpdated-log", visitLog);
  await report("visits-events-without-url", {
    events: visitLog.length, withUrl: visitLog.filter((e) => e.change.url).length,
    withTitle: visitLog.filter((e) => e.change.title).length,
    tabUrlVisible: visitLog.filter((e) => e.tabUrl).length,
  });
  await report("visits-per-container", { spaceA: a.cookieStoreId, spaceB: b.cookieStoreId, visited });
  if (browser.history) {
    const items = await browser.history.search({ text: "/visit/", startTime: 0, maxResults: 50 });
    await report("history-search", items.map((i) => ({ keys: Object.keys(i).sort(), url: i.url.replace(SERVER, ""), visitCount: i.visitCount })));
    const visits = await browser.history.getVisits({ url: `${SERVER}/visit/b1` });
    await report("history-getVisits-b1", visits.map((v) => ({ keys: Object.keys(v).sort(), transition: v.transition })));
    await report("history-onVisited", historyEvents.map((i) => ({ keys: Object.keys(i).sort(), url: i.url.replace(SERVER, "") })));
  } else {
    await report("history-api", "browser.history is undefined without the history permission");
  }
  for (const tab of [tabA, tabB, tabD]) await browser.tabs.remove(tab.id).catch(() => {});
  await browser.contextualIdentities.remove(a.cookieStoreId);
  await browser.contextualIdentities.remove(b.cookieStoreId);
}

// ---- search benchmark --------------------------------------------------------
async function benchmark(visited) {
  const records = makeData({ visited });
  const stored = records.filter((r) => r.kind === "visited");
  const json = JSON.stringify(stored);
  let t = clock();
  await browser.storage.local.set({ [`bench-${visited}`]: stored });
  const writeMs = clock() - t;
  t = clock();
  const back = (await browser.storage.local.get(`bench-${visited}`))[`bench-${visited}`];
  const readMs = clock() - t;
  t = clock();
  const idx = buildIndex(records);
  const indexMs = clock() - t;
  const typed = ["github issue", "fire ext man", "design spec", "linear.app/rel", "a", "zzzz"];
  const times = [];
  const perQuery = {};
  for (let round = 0; round < 5; round++) {
    for (const phrase of typed) {
      for (let i = 1; i <= phrase.length; i++) {
        const q = phrase.slice(0, i);
        // performance.now() is coarsened to whole milliseconds here, so
        // time 20 runs of each query and divide.
        const s = clock();
        let hits;
        for (let k = 0; k < 20; k++) hits = search(idx, q);
        const ms = (clock() - s) / 20;
        times.push(ms);
        if (round === 4 && i === phrase.length) perQuery[q] = { ms: Math.round(ms * 100) / 100, top: hits[0]?.record.title ?? null };
      }
    }
  }
  await browser.storage.local.remove(`bench-${visited}`);
  return {
    records: records.length, visitedJsonBytes: json.length, storedBack: back.length,
    storageWriteMs: Math.round(writeMs), storageReadMs: Math.round(readMs), buildIndexMs: Math.round(indexMs * 100) / 100,
    perKeystroke: stats(times), fullQueries: perQuery,
  };
}

// ---- steps the run script asks for -----------------------------------------
const steps = {
  async environment() {
    const info = await browser.runtime.getBrowserInfo();
    const perms = await browser.permissions.getAll();
    const area = await attempt(() => browser.action.getUserSettings());
    return { browser: info, permissions: perms, actionUserSettings: area };
  },
  async "overlay-without-command"() {
    const tab = await activeTab();
    return { tabUrl: tab.url, result: await attempt(() => openOverlay(tab.id), 4000) };
  },
  async "overlay-repeat"() {
    const tab = await activeTab();
    return repeat(10, () => openOverlay(tab.id), () => closeOverlay(tab.id));
  },
  "window-repeat": () => repeat(10, () => openWindow(), closeWindow),
  "action-popup-repeat": () => repeat(10, () => openActionPopup(), closeActionPopup),
  async "window-round-trips"() {
    const wait = new Promise((r) => setTimeout(r, 3000));
    const result = await attempt(() => openWindow(clock(), "&bench=1"));
    await wait;
    await closeWindow();
    return result;
  },
  async "overlay-round-trips"() {
    // Same as the window, but through the iframe in the page.
    const tab = await activeTab();
    const wait = painted("overlay");
    await browser.scripting.executeScript({ target: { tabId: tab.id }, func: injectOverlay, args: [BAR("overlay", "&bench=1"), "iframe"] });
    await wait;
    await new Promise((r) => setTimeout(r, 3000));
    await closeOverlay(tab.id);
    return "done";
  },
  "sidebar-open": () => attempt(() => browser.sidebarAction.open()),
  "hold-overlay": () => { holdOverlay = true; return true; },
  "mode-iframe": () => { overlayMode = "iframe"; return overlayMode; },
  "mode-iframe-window-focus": () => { overlayMode = "iframe+window.focus"; return overlayMode; },
  "release-overlay": async () => { holdOverlay = false; await closeOverlay((await activeTab()).id); return true; },
  "show-window": () => attempt(() => openWindow()),
  "close-window": closeWindow,
  "show-action-popup": () => attempt(() => openActionPopup()),
  "close-action-popup": closeActionPopup,
  async "show-overlay-shadow"() {
    const tab = await activeTab();
    return attempt(() => openOverlay(tab.id, clock(), "shadow"));
  },
  async "type-into-bar"() {
    await browser.runtime.sendMessage({ type: "type-into-bar", surface: "overlay", text: "github" }).catch(() => {});
    return true;
  },
  "take-queries": () => queries.splice(0),
  visits: probeVisits,
  "benchmark-5000": () => benchmark(5000),
  "benchmark-50000": () => benchmark(50000),
};

async function loop() {
  for (;;) {
    let step;
    try {
      step = await (await fetch(`${SERVER}/cmd`)).text();
    } catch {
      await new Promise((r) => setTimeout(r, 500));
      continue;
    }
    if (!step) continue;
    if (step === "quit") return;
    const run = steps[step];
    const result = run ? await attempt(run, 120000) : { ok: false, error: `unknown step ${step}` };
    await report(step, result);
  }
}

report("ready", true).then(loop);
