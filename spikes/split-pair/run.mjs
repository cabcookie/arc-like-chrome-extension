// ARC-5 spike runner. Serves the test pages, starts Firefox with the spike
// extension, sends real (trusted) Alt+clicks over WebDriver BiDi, and writes
// what the extension and the server saw to results/<label>.json.
//
// Usage: xvfb-run -s "-screen 0 1920x1080x24" node run.mjs [firefox] [label]
// Not part of the build or the gate.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const firefox = process.argv[2] ?? "/opt/firefox/firefox";
const label = process.argv[3] ?? "linux-xvfb";
const PORT = 8765;
const BIDI = 9222;
const ALT = "\uE00A"; // WebDriver key code for Alt (Option on macOS)

const reports = {};
const requests = [];
const page = `<!doctype html><title>split pair spike</title>
<a id="spike" href="http://127.0.0.1:${PORT}/target" style="font-size:40px">link caught by the extension</a><br>
<a id="control" data-control href="http://127.0.0.1:${PORT}/control" style="font-size:40px">control link</a>
<script>addEventListener("click", (e) => navigator.sendBeacon(
  "/clicked?" + (e.target.id || e.target.nodeName) + (e.altKey ? "+alt" : "") +
  (e.defaultPrevented ? "+prevented" : "")));</script>`;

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
  requests.push(req.url);
  res.writeHead(200, { "content-type": "text/html" });
  res.end(req.url === "/" ? page : `<!doctype html><title>${req.url}</title>${req.url}`);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const profile = mkdtempSync(join(tmpdir(), "arc5-profile-"));
writeFileSync(join(profile, "user.js"), [
  'user_pref("browser.shell.checkDefaultBrowser", false);',
  'user_pref("browser.startup.homepage_override.mstone", "ignore");',
  'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
  'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);',
  'user_pref("browser.aboutwelcome.enabled", false);',
].join("\n"));
const ff = spawn(firefox, ["-no-remote", "-profile", profile,
  "--remote-debugging-port", String(BIDI), "about:blank"], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(check, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await sleep(200);
  }
  return false;
}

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
await send("webExtension.install", { extensionData: { type: "path", path: join(here, "extension") } });
await waitFor(() => reports["probes-done"], 60000);

const tree = await send("browsingContext.getTree", { maxDepth: 0 });
const context = tree.contexts[0].context;
await send("browsingContext.navigate", { context, url: `http://127.0.0.1:${PORT}/`, wait: "complete" });

async function click(selector, alt) {
  const found = await send("browsingContext.locateNodes", {
    context, locator: { type: "css", value: selector },
  });
  const element = { sharedId: found.nodes[0].sharedId };
  await send("input.performActions", {
    context,
    actions: [
      { type: "key", id: "keyboard", actions: [alt ? { type: "keyDown", value: ALT } : { type: "pause" }] },
      { type: "pointer", id: "mouse", actions: [
        { type: "pointerMove", origin: { type: "element", element }, x: 0, y: 0 },
        { type: "pointerDown", button: 0 },
        { type: "pointerUp", button: 0 },
      ] },
    ],
  });
  await send("input.releaseActions", { context });
}

async function urlAfter(selector, alt) {
  await send("browsingContext.navigate", { context, url: `http://127.0.0.1:${PORT}/`, wait: "complete" });
  await click(selector, alt);
  await sleep(3000);
  const now = await send("browsingContext.getTree", { root: context, maxDepth: 0 });
  return now.contexts[0].url;
}

// Harness check first: a plain click on the control link must navigate.
reports["page-after-control-plain-click"] = await urlAfter("#control", false);
// Firefox's own Alt+click on a link the extension leaves alone.
reports["page-after-control-alt-click"] = await urlAfter("#control", true);
// Alt+click on a link the content script catches.
reports["page-after-intercepted-alt-click"] = await urlAfter("#spike", true);
await waitFor(() => reports["alt-click"], 15000);
reports["server-requests"] = requests;

const out = join(here, "results");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, `${label}.json`), JSON.stringify(reports, null, 2) + "\n");
console.log(JSON.stringify(reports, null, 2));

await send("session.end").catch(() => {});
ff.kill();
server.close();
process.exit(0);
