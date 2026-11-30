// ARC-5 spike: probes the split view API and the two-window fallback,
// and reports every result to the run script's local server.
const REPORT = "http://127.0.0.1:8765/report";

async function report(name, value) {
  await fetch(REPORT, {
    method: "POST",
    body: JSON.stringify({ name, value }),
  });
}

async function attempt(fn, ms = 5000) {
  try {
    const timeout = new Promise((_, fail) =>
      setTimeout(() => fail(new Error(`no answer after ${ms} ms`)), ms));
    return { ok: true, value: await Promise.race([fn(), timeout]) };
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) };
  }
}

function geometry(win) {
  const { left, top, width, height, state } = win;
  return { left, top, width, height, state };
}

const screenArea = () => ({
  availLeft: screen.availLeft,
  availTop: screen.availTop,
  availWidth: screen.availWidth,
  availHeight: screen.availHeight,
});

function halves() {
  const s = screenArea();
  const width = Math.floor(s.availWidth / 2);
  return [
    { left: s.availLeft, top: s.availTop, width, height: s.availHeight },
    { left: s.availLeft + width, top: s.availTop, width, height: s.availHeight },
  ];
}

async function probeSplitViewApi() {
  const info = await browser.runtime.getBrowserInfo();
  await report("browser", info);
  await report("split-members-in-tabs-namespace",
    Object.keys(browser.tabs).filter((k) => /split/i.test(k)));
  await report("split-namespaces",
    Object.keys(browser).filter((k) => /split/i.test(k)));
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  await report("tab-has-splitViewId", { splitViewId: tab.splitViewId });
  await report("tabs.create-with-splitViewId",
    await attempt(() => browser.tabs.create({ url: "about:blank", splitViewId: 1 })));
  await report("tabs.update-with-splitViewId",
    await attempt(() => browser.tabs.update(tab.id, { splitViewId: 1 })));
  await report("tabs.query-by-splitViewId",
    await attempt(async () => (await browser.tabs.query({ splitViewId: -1 })).length));
  await report("onUpdated-filter-splitViewId",
    await attempt(() => {
      browser.tabs.onUpdated.addListener(() => {}, { properties: ["splitViewId"] });
      return "listener registered";
    }));
}

async function probeTiling() {
  await report("screen", screenArea());
  const [left, right] = halves();
  const a = await browser.windows.create({ url: "about:blank", ...left });
  const b = await browser.windows.create({ url: "about:blank", ...right });
  await report("windows.create-tiled", {
    asked: [left, right],
    got: [geometry(await browser.windows.get(a.id)), geometry(await browser.windows.get(b.id))],
  });

  // A maximized window first has to become normal before it can be placed.
  const maximize = await attempt(() => browser.windows.update(a.id, { state: "maximized" }));
  await report("windows.update-maximize", maximize.ok ? geometry(maximize.value) : maximize);
  const fromMax = await attempt(() => browser.windows.update(a.id, { ...left }));
  await report("windows.update-geometry-while-maximized", {
    call: fromMax.ok ? "accepted" : fromMax.error,
    got: geometry(await browser.windows.get(a.id)),
  });
  const both = await attempt(() =>
    browser.windows.update(a.id, { state: "normal", ...left }));
  await report("windows.update-state-normal-with-geometry", both);
  await attempt(() => browser.windows.update(a.id, { state: "normal" }));
  await attempt(() => browser.windows.update(a.id, { ...left }));
  await report("windows.update-normal-then-geometry",
    geometry(await browser.windows.get(a.id)));

  // Restoring a pinned split pair: both windows from stored URLs and geometry.
  const stored = [
    { url: "http://127.0.0.1:8765/left", ...left },
    { url: "http://127.0.0.1:8765/right", ...right },
  ];
  await browser.windows.remove(a.id);
  await browser.windows.remove(b.id);
  const restored = [];
  for (const entry of stored) restored.push(await browser.windows.create(entry));
  await new Promise((r) => setTimeout(r, 2000)); // let both pages load
  await report("restore-pinned-pair", {
    asked: stored,
    got: await Promise.all(restored.map(async (w) => {
      const win = await browser.windows.get(w.id, { populate: true });
      return { ...geometry(win), url: win.tabs[0].url };
    })),
  });
  for (const w of restored) await browser.windows.remove(w.id);
}

async function probeContainerWindow() {
  const identity = await browser.contextualIdentities.create({
    name: "Spike Space", color: "blue", icon: "circle",
  });
  const win = await attempt(() => browser.windows.create({
    url: "http://127.0.0.1:8765/space", cookieStoreId: identity.cookieStoreId,
  }));
  let tabStore = null;
  if (win.ok) {
    const full = await browser.windows.get(win.value.id, { populate: true });
    tabStore = full.tabs[0].cookieStoreId;
    await browser.windows.remove(win.value.id);
  }
  await report("windows.create-in-container", {
    asked: identity.cookieStoreId, call: win.ok ? "accepted" : win.error, got: tabStore,
  });
  await browser.contextualIdentities.remove(identity.cookieStoreId);
}

// The fallback flow for an Option+click: open the link in a second window of
// the same container, and tile both windows.
browser.runtime.onMessage.addListener(async (message, sender) => {
  if (message.type !== "alt-click") return;
  const [left, right] = halves();
  await attempt(() => browser.windows.update(sender.tab.windowId, { state: "normal" }));
  await attempt(() => browser.windows.update(sender.tab.windowId, { ...left }));
  const second = await browser.windows.create({
    url: message.href, cookieStoreId: sender.tab.cookieStoreId, ...right,
  });
  const [tab] = (await browser.windows.get(second.id, { populate: true })).tabs;
  await report("alt-click", {
    message,
    senderStore: sender.tab.cookieStoreId,
    secondWindowStore: tab.cookieStoreId,
    original: geometry(await browser.windows.get(sender.tab.windowId)),
    second: geometry(await browser.windows.get(second.id)),
  });
});

(async () => {
  for (const probe of [probeSplitViewApi, probeTiling, probeContainerWindow]) {
    const result = await attempt(probe, 60000);
    if (!result.ok) await report(`${probe.name}-failed`, result.error);
  }
  await report("probes-done", true);
})();
