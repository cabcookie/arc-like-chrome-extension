// ARC-6 spike runner. Serves the test pages, starts Firefox with the spike
// extension over WebDriver BiDi, presses the extension's keyboard shortcut with
// real (trusted) key events, steps the extension through each surface, takes
// screenshots of the screen, and writes everything to results/<label>.json.
//
// Usage: xvfb-run -a -s "-screen 0 1920x1080x24" node run.mjs [firefox] [label] [--wm=openbox] [--drop=perm,perm]
// --wm starts that window manager first: without one, Firefox's window never
// becomes active, so it ignores the extension's shortcut and action.openPopup().
// --drop removes permissions from the manifest, to see what each one adds.
// Not part of the build or the gate.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const firefox = args[0] ?? "/opt/firefox/firefox";
const label = args[1] ?? "linux-xvfb";
const drop = (process.argv.find((a) => a.startsWith("--drop=")) ?? "--drop=").slice(7).split(",").filter(Boolean);
const wm = (process.argv.find((a) => a.startsWith("--wm=")) ?? "--wm=").slice(5);
const PORT = 8766;
const BIDI = 9223;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const out = join(here, "results");
mkdirSync(out, { recursive: true });

// The extension, with permissions dropped for this run if asked.
const extension = mkdtempSync(join(tmpdir(), "arc6-extension-"));
cpSync(join(here, "extension"), extension, { recursive: true });
const manifest = JSON.parse(readFileSync(join(extension, "manifest.json"), "utf8"));
manifest.permissions = manifest.permissions.filter((p) => !drop.includes(p));
writeFileSync(join(extension, "manifest.json"), JSON.stringify(manifest, null, 2));

// ---- local server: test pages, reports and the step queue -------------------
const reports = { dropped: drop };
const keyLog = [];
const queue = [];
let waitingForStep = null;

const page = `<!doctype html><title>Command bar test page</title>
<body style="font:18px system-ui;padding:40px;background:#f4f1ea">
<h1>A normal web page</h1><p>${"Some text of the page. ".repeat(60)}</p>
<script>addEventListener("keydown", (e) => navigator.sendBeacon("/keys?" + encodeURIComponent(e.key)), true);</script>`;

const visitPage = (url) => {
  const u = new URL(url, ORIGIN);
  let script = "";
  const next = u.searchParams.get("next");
  if (next) script = `setTimeout(() => { location.href = ${JSON.stringify(next)}; }, 300);`;
  if (u.pathname === "/visit/a2") {
    script = `setTimeout(() => { history.pushState({}, "", "/visit/a2-spa"); document.title = "A2 after pushState"; }, 300);
      setTimeout(() => { location.hash = "part"; }, 700);`;
  }
  return `<!doctype html><title>Visit ${u.pathname}</title>${u.pathname}<script>${script}</script>`;
};

// A one-page PDF, to see whether a script can be injected into Firefox's viewer.
const pdf = Buffer.from(`%PDF-1.1
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj
trailer<</Root 1 0 R>>
%%EOF
`);

const server = createServer((req, res) => {
  if (req.method === "POST" && req.url === "/report") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const { name, value } = JSON.parse(body);
      reports[name] = value;
      res.writeHead(204, { "access-control-allow-origin": "*" }).end();
    });
    return;
  }
  if (req.url === "/cmd") {
    const answer = (step) => res.writeHead(200, { "access-control-allow-origin": "*" }).end(step);
    if (queue.length) answer(queue.shift());
    else waitingForStep = answer;
    return;
  }
  if (req.url.startsWith("/keys?")) {
    keyLog.push(decodeURIComponent(req.url.slice(6)));
    res.writeHead(204).end();
    return;
  }
  if (req.url === "/redirect") {
    res.writeHead(302, { location: "/visit/d-redirected" }).end();
    return;
  }
  if (req.url === "/doc.pdf") {
    res.writeHead(200, { "content-type": "application/pdf" }).end(pdf);
    return;
  }
  if (req.url === "/strict-csp") {
    // A page that forbids every frame and script source but its own.
    res.writeHead(200, { "content-type": "text/html", "content-security-policy": "default-src 'self'; frame-src 'none'; child-src 'none'" });
    res.end(page.replace("<script>", "<script nonce=x>"));
    return;
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(req.url.startsWith("/visit/") ? visitPage(req.url) : page);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(check, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await sleep(100);
  }
  return false;
}

function save() {
  writeFileSync(join(out, `${label}.json`), JSON.stringify(reports, null, 2) + "\n");
}

async function step(name, ms = 120000) {
  delete reports[name];
  if (waitingForStep) {
    const answer = waitingForStep;
    waitingForStep = null;
    answer(name);
  } else queue.push(name);
  if (!(await waitFor(() => name in reports, ms))) reports[name] = { ok: false, error: "no report from the extension" };
  console.log(name, JSON.stringify(reports[name]).slice(0, 300));
  save();
  return reports[name];
}

// ---- a window manager, so Firefox has an active window and takes keys --------
const windowManager = wm ? spawn(wm, [], { stdio: "ignore" }) : null;
if (windowManager) await new Promise((r) => setTimeout(r, 1000));

// ---- Firefox over WebDriver BiDi --------------------------------------------
const profile = mkdtempSync(join(tmpdir(), "arc6-profile-"));
writeFileSync(join(profile, "user.js"), [
  'user_pref("browser.shell.checkDefaultBrowser", false);',
  'user_pref("browser.startup.homepage_override.mstone", "ignore");',
  'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
  'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);',
  'user_pref("browser.aboutwelcome.enabled", false);',
  'user_pref("browser.newtabpage.activity-stream.feeds.topsites", false);',
  'user_pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);',
].join("\n"));
const ff = spawn(firefox, ["-no-remote", "-profile", profile,
  "--remote-debugging-port", String(BIDI), "about:blank"], { stdio: "ignore" });

let ws;
for (let i = 0; i < 60 && !ws; i++) {
  await sleep(500);
  try {
    const socket = new WebSocket(`ws://127.0.0.1:${BIDI}/session`);
    await new Promise((ok, fail) => { socket.onopen = ok; socket.onerror = fail; });
    ws = socket;
  } catch { /* Firefox not up yet */ }
}
let nextId = 1;
const pending = new Map();
ws.onmessage = ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
};
function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((r) => pending.set(id, r)).then((m) => {
    if (m.type === "error") throw new Error(`${method}: ${m.error} ${m.message}`);
    return m.result;
  });
}

await send("session.new", { capabilities: {} });
await send("webExtension.install", { extensionData: { type: "path", path: extension } });
await waitFor(() => reports.ready, 60000);

const tree = await send("browsingContext.getTree", { maxDepth: 0 });
const context = tree.contexts[0].context;
const navigate = (url) => send("browsingContext.navigate", { context, url, wait: "complete" });

const CTRL = "\uE009";
const SHIFT = "\uE008";
const ALT = "\uE00A";
async function keys(values, modifiers = []) {
  const actions = [
    ...modifiers.map((value) => ({ type: "keyDown", value })),
    ...values.flatMap((value) => [{ type: "keyDown", value }, { type: "keyUp", value }]),
    ...modifiers.reverse().map((value) => ({ type: "keyUp", value })),
  ];
  await send("input.performActions", { context, actions: [{ type: "key", id: "keyboard", actions }] });
  await send("input.releaseActions", { context });
}
// The spike's command uses Alt+Shift+U: Ctrl+Shift+Y, tried first, is
// Firefox's own Downloads key on Linux, and Firefox kept it.
// Real key presses through the X server (xdotool), so Firefox handles them as
// it handles a user's keys. WebDriver key actions reach only the page, never
// Firefox's own shortcuts, so they cannot trigger an extension command.
function browserWindow() {
  // The main browser window: the largest visible Firefox window with a title.
  const ids = execFileSync("xdotool", ["search", "--onlyvisible", "--class", "firefox"], { encoding: "utf8" })
    .trim().split("\n").filter(Boolean);
  const named = ids.map((id) => ({
    id,
    name: execFileSync("xdotool", ["getwindowname", id], { encoding: "utf8" }).trim(),
    size: execFileSync("xdotool", ["getwindowgeometry", id], { encoding: "utf8" }).match(/Geometry: (\d+)x(\d+)/).slice(1).reduce((a, b) => a * b, 1),
  })).filter((w) => w.name);
  named.sort((a, b) => b.size - a.size);
  return named[0].id;
}
// A click into the page, so the keyboard focus is in the page, not the URL bar.
function clickIntoPage() {
  focusBrowser();
  execFileSync("xdotool", ["mousemove", "--window", browserWindow(), "600", "800", "click", "1"], { timeout: 5000 });
}
function focusBrowser() {
  execFileSync("xdotool", [wm ? "windowactivate" : "windowfocus", "--sync", browserWindow()], { timeout: 5000 });
}
function xkeys(...combos) {
  focusBrowser();
  execFileSync("xdotool", ["key", "--delay", "60", ...combos], { timeout: 5000 });
}
function xtype(text) {
  execFileSync("xdotool", ["type", "--delay", "60", text], { timeout: 10000 });
}
let commands = 0;
async function pressShortcut(ms = 15000, how = "xdotool") {
  commands += 1;
  const name = `command-${commands}`;
  if (how === "bidi") await keys(["u"], [ALT, SHIFT]);
  else xkeys("alt+shift+u");
  if (!(await waitFor(() => name in reports, ms))) {
    commands -= 1;
    return { fired: false, how };
  }
  return { fired: true, how, ...reports[name] };
}
function screenshot(name) {
  const file = join(out, `${label}-${name}.png`);
  try {
    execFileSync("import", ["-window", "root", file]);
    return file.slice(here.length + 1);
  } catch (error) {
    return `no screenshot: ${error.message}`;
  }
}

// ---- the steps ----------------------------------------------------------------
await step("environment");
await navigate(`${ORIGIN}/page`);
await step("overlay-without-command");
reports["shortcut-by-webdriver-keys"] = await pressShortcut(5000, "bidi");
reports["shortcut-first-press"] = await pressShortcut();
await step("overlay-repeat");
await step("window-repeat");
focusBrowser();
await step("action-popup-repeat");
await step("sidebar-open");
await step("window-round-trips");
await waitFor(() => reports["round-trips-window"], 10000);
await step("overlay-round-trips");
await waitFor(() => reports["round-trips-overlay"], 10000);

// What each surface looks like, and whether the page sees what the user types.
async function typeIntoOverlay(name, focusFirst, mode = "iframe") {
  await navigate(`${ORIGIN}/page`);
  if (focusFirst) clickIntoPage();
  await step(`mode-${mode}`);
  await step("hold-overlay");
  const press = await pressShortcut();
  await sleep(500);
  const shot = screenshot(name);
  keyLog.length = 0;
  await step("take-queries");
  xtype("secret");
  await sleep(1000);
  reports[`typed-into-${name}`] = {
    focus: focusFirst ? "clicked into the page first" : "as WebDriver left it (URL bar)",
    mode, overlayShown: press.overlay?.ok ?? false, barSaysFocused: press.overlay?.value?.focused ?? null, screenshot: shot,
    pageSawKeys: [...keyLog], barReceivedQueries: (await step("take-queries")).value,
  };
  await step("release-overlay");
}
await typeIntoOverlay("overlay-urlbar-focused", false);
await typeIntoOverlay("overlay-urlbar-focused-window-focus", false, "iframe-window-focus");
await typeIntoOverlay("overlay", true);
// The field straight in the page's DOM (closed shadow root, no iframe).
await navigate(`${ORIGIN}/page`);
clickIntoPage();
await step("show-overlay-shadow");
await sleep(500);
keyLog.length = 0;
xtype("secret");
await sleep(1000);
reports["typed-into-overlay-shadow"] = { focus: "clicked into the page first", pageSawKeys: [...keyLog] };
await step("release-overlay");

await step("show-window");
await sleep(800);
reports["screenshot-window"] = screenshot("window");
await step("close-window");
focusBrowser();
await step("show-action-popup");
await sleep(800);
reports["screenshot-action-popup"] = screenshot("action-popup");
await step("close-action-popup");

// Pages where a script may not be injected. about:newtab comes from Firefox's
// own Ctrl+T, since WebDriver may not navigate there.
reports["restricted-pages"] = {};
async function tryPage(label, open, close) {
  console.log("page", label);
  const nav = await Promise.race([open().then(() => "loaded", (e) => e.message), sleep(10000).then(() => "no answer after 10 s")]);
  await sleep(1500);
  const press = await pressShortcut(8000);
  reports["restricted-pages"][label] = { nav, fired: press.fired, tabUrl: press.tabUrl ?? null, overlay: press.overlay ?? null };
  console.log(label, JSON.stringify(reports["restricted-pages"][label]));
  save();
  if (close) { close(); await sleep(500); }
}
await tryPage("about:newtab (Ctrl+T)", async () => xkeys("ctrl+t"), () => xkeys("ctrl+w"));
for (const url of ["about:blank", `${ORIGIN}/doc.pdf`, `${ORIGIN}/strict-csp`, `${ORIGIN}/page`]) {
  await tryPage(url.replace(ORIGIN, ""), () => navigate(url));
}

await step("visits");
await step("benchmark-5000");
await step("benchmark-50000");
queue.push("quit");
if (waitingForStep) waitingForStep(queue.shift());

save();
console.log(`wrote results/${label}.json`);
await send("session.end").catch(() => {});
ff.kill();
windowManager?.kill();
server.close();
process.exit(0);
