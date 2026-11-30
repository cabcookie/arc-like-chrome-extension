// ARC-38 spike: does writing the clipboard from a command's handler need the
// clipboardWrite permission? Presses Alt+Shift+C through nsITextInputProcessor
// (as the ARC-4 spike does) with the probe extension installed, once without
// and once with clipboardWrite, and reads the clipboard back.
//
// Usage: node spikes/copy-url/run.mjs [path/to/firefox]
// Writes spikes/copy-url/results/<os>-firefox-<version>.json.
// Throwaway spike code, not part of the build.
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { connect } from "../shortcuts/marionette.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const firefoxBin = process.argv[2] || "/opt/firefox/firefox";
const PAGE = "data:text/html,<title>probe</title>probe";

async function startFirefox() {
  const port = 2828 + Math.floor(Math.random() * 1000);
  const profile = mkdtempSync(join(tmpdir(), "arc38-profile-"));
  writeFileSync(join(profile, "user.js"), [
    `user_pref("marionette.port", ${port});`,
    `user_pref("browser.shell.checkDefaultBrowser", false);`,
    `user_pref("browser.startup.page", 0);`,
    `user_pref("browser.aboutwelcome.enabled", false);`,
    `user_pref("datareporting.policy.dataSubmissionEnabled", false);`,
    `user_pref("devtools.console.stdout.chrome", true);`,
    `user_pref("devtools.console.stdout.content", true);`,
  ].join("\n"));
  let log = "";
  const firefox = spawn(firefoxBin, ["--headless", "--marionette", "--no-remote", "--profile", profile], {
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1" },
  });
  firefox.stdout.on("data", (c) => (log += c));
  firefox.stderr.on("data", (c) => (log += c));
  const m = await connect(port);
  const caps = await m.send("WebDriver:NewSession", { capabilities: {} });
  await m.send("Marionette:SetContext", { value: "chrome" });
  return { m, version: caps.capabilities.browserVersion, log: () => log, stop: () => { m.close(); firefox.kill(); } };
}

const CLIPBOARD = `
const helper = Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper);
const read = () => {
  const t = Cc["@mozilla.org/widget/transferable;1"].createInstance(Ci.nsITransferable);
  t.init(null);
  t.addDataFlavor("text/plain");
  Services.clipboard.getData(t, Services.clipboard.kGlobalClipboard, null);
  const out = {};
  try { t.getTransferData("text/plain", out); return out.value.QueryInterface(Ci.nsISupportsString).data; } catch { return null; }
};
`;

const PRESS = `
const [page] = arguments;
${CLIPBOARD}
const win = window, gBrowser = win.gBrowser;
const sleep = ms => new Promise(r => win.setTimeout(r, ms));
const tab = gBrowser.addTrustedTab(page);
gBrowser.selectedTab = tab;
for (let i = 0; i < 100 && tab.linkedBrowser.webProgress.isLoadingDocument; i++) await sleep(50);
await sleep(300);
helper.copyString("sentinel");
win.focus(); gBrowser.selectedBrowser.focus(); await sleep(200);
const tip = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
tip.beginInputTransactionForTests(win);
const KE = win.KeyboardEvent;
const alt = { key: "Alt", code: "AltLeft", keyCode: 18 }, shift = { key: "Shift", code: "ShiftLeft", keyCode: 16 };
const c = { key: "C", code: "KeyC", keyCode: 67 };
tip.keydown(new KE("", alt)); tip.keydown(new KE("", shift));
tip.keydown(new KE("", c)); tip.keyup(new KE("", c));
tip.keyup(new KE("", shift)); tip.keyup(new KE("", alt));
await sleep(1500);
return { activeUrl: gBrowser.currentURI.spec, clipboard: read() };
`;

function variant(permissions) {
  const dir = mkdtempSync(join(tmpdir(), "arc38-ext-"));
  cpSync(join(here, "extension"), dir, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  manifest.permissions = permissions;
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  return dir;
}

const results = [];
for (const permissions of [["tabs"], ["tabs", "clipboardWrite"]]) {
  const ff = await startFirefox();
  try {
    await ff.m.send("Addon:Install", { path: variant(permissions), temporary: true });
    await new Promise((r) => setTimeout(r, 1500));
    const pressed = await ff.m.chrome(PRESS, [PAGE]);
    await new Promise((r) => setTimeout(r, 300));
    const lines = ff.log().split("\n").filter((l) => l.includes("ARC38") && !l.includes("console.log(`"));
    results.push({ firefox: ff.version, permissions, pressed, log: lines.map((l) => l.trim()) });
  } finally {
    ff.stop();
  }
}
const out = join(here, "results", `${process.platform}-firefox-${results[0].firefox}.json`);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(results, null, 2) + "\n");
console.log(JSON.stringify(results, null, 2));
