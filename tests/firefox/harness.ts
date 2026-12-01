// The Firefox harness (ARC-3, docs/testing.md): starts the installed Firefox
// headless in a fresh profile, installs the built extension and lets a test
// open its pages and run code in them over WebDriver BiDi.

import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { BiDi } from "./bidi";
import { openKeyboard, pressKey } from "./keys";
import { EXTENSION_ID, EXTENSION_UUID, profilePreferences, withTestId } from "./profile";
import { crashReports, waitForExit, type QuitResult } from "./quit";
import { checkRestarted } from "./restart";

/** The Firefox to test with: $FIREFOX, else the one factory/CONFIG.md names. */
const FIREFOX = process.env.FIREFOX ?? "/opt/firefox/firefox";

/** Where `wxt build` puts the Firefox build. */
const BUILD = resolve(".output/firefox-mv3");

/** The extension's own pages, as the harness installs it. */
export const extensionUrl = (path: string) =>
  `moz-extension://${EXTENSION_UUID}/${path}`;

type EvaluateResult =
  | { type: "success"; result: { type: string; value?: unknown } }
  | { type: "exception"; exceptionDetails: { text: string } };

/** A tab in the harness's Firefox. */
export class Page {
  constructor(
    private readonly bidi: BiDi,
    readonly context: string,
  ) {}

  /**
   * Runs a JavaScript expression in the page and returns its value. A promise
   * is awaited. The value travels as JSON, so it must survive JSON.stringify.
   * With userActivation, the page runs it as if the user had just clicked,
   * which APIs such as the clipboard's ask for.
   */
  async evaluate<T = unknown>(expression: string, { userActivation = false } = {}): Promise<T> {
    const outcome = await this.bidi.send<EvaluateResult>("script.evaluate", {
      target: { context: this.context },
      expression: `(async () => JSON.stringify(await (${expression})))()`,
      awaitPromise: true,
      userActivation,
    });
    if (outcome.type === "exception") {
      throw new Error(`${expression}: ${outcome.exceptionDetails.text}`);
    }
    const json = outcome.result.value;
    return (typeof json === "string" ? JSON.parse(json) : undefined) as T;
  }

  /** Loads another URL in the tab, as the user does, so Back returns to the page before. */
  async navigate(url: string): Promise<void> {
    await this.bidi.send("browsingContext.navigate", { context: this.context, url, wait: "complete" });
  }

  /**
   * Clicks the centre of the first element that matches the selector with the
   * main mouse button, as the user does, holding Alt (Option on macOS) with
   * `alt`. The page gets a trusted click with the key's modifier set.
   */
  async click(selector: string, { alt = false } = {}): Promise<void> {
    const at = await this.evaluate<{ x: number; y: number }>(`(() => {
      const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) };
    })()`);
    await this.clickAt(at.x, at.y, { alt });
  }

  /**
   * Clicks at a point of the tab's viewport, in CSS pixels, as click() does,
   * for a target no selector in this page reaches, such as the page that
   * about:addons shows inside its own (tests/firefox/addons.ts).
   */
  async clickAt(x: number, y: number, { alt = false } = {}): Promise<void> {
    const at = { x: Math.round(x), y: Math.round(y) };
    const ALT = "\uE00A";
    await this.bidi.send("input.performActions", {
      context: this.context,
      actions: [
        {
          type: "key",
          id: "keyboard",
          actions: alt
            ? [{ type: "keyDown", value: ALT }, { type: "pause" }, { type: "pause" }, { type: "keyUp", value: ALT }]
            : [{ type: "pause" }, { type: "pause" }, { type: "pause" }, { type: "pause" }],
        },
        {
          type: "pointer",
          id: "mouse",
          parameters: { pointerType: "mouse" },
          actions: [
            { type: "pointerMove", x: at.x, y: at.y },
            { type: "pointerDown", button: 0 },
            { type: "pointerUp", button: 0 },
            { type: "pause" },
          ],
        },
      ],
    });
    await this.bidi.send("input.releaseActions", { context: this.context });
  }

  /**
   * The frame in the page whose address ends with the path, such as an
   * extension page in an iframe, as a Page to evaluate in; undefined when the
   * page has none.
   */
  async frame(path: string): Promise<Page | undefined> {
    type Context = { context: string; url: string; children?: Context[] | null };
    const { contexts } = await this.bidi.send<{ contexts: Context[] }>("browsingContext.getTree", { root: this.context });
    const find = (list: Context[]): Context | undefined => {
      for (const c of list) {
        if (c.context !== this.context && c.url.endsWith(path)) return c;
        const inner = find(c.children ?? []);
        if (inner) return inner;
      }
      return undefined;
    };
    const found = find(contexts);
    return found && new Page(this.bidi, found.context);
  }

  /** Selects the tab in its window, as a click on it does. */
  async activate(): Promise<void> {
    await this.bidi.send("browsingContext.activate", { context: this.context });
  }

  /** Resolves once the tab is gone, closed by Firefox or the page itself. */
  async closed(): Promise<void> {
    for (let tries = 0; tries < 50; tries++) {
      const { contexts } = await this.bidi.send<{ contexts: { context: string }[] }>("browsingContext.getTree", {});
      if (!contexts.some((c) => c.context === this.context)) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`The tab ${this.context} did not close`);
  }

  /** Closes the tab. */
  async close(): Promise<void> {
    await this.bidi.send("browsingContext.close", { context: this.context });
  }
}

/** The extension's page in Firefox's own sidebar, not in a tab. */
export interface SidebarPanel {
  /**
   * Runs a function, given as its source such as "(window) => ...", with the
   * sidebar page's window, and returns its value (a promise is awaited; the
   * value travels as JSON).
   */
  evaluate<T = unknown>(fn: string): Promise<T>;
  /** Gives Firefox's sidebar the keyboard focus, as a click into it does. */
  focus(): Promise<void>;
}

export interface Firefox {
  /** The fresh profile this Firefox runs in; removed on close. */
  readonly profile: string;
  /** Whether the Firefox process is still running. */
  readonly running: boolean;
  /** What Firefox has written to its error output so far, such as the errors of its own scripts; it stays readable after quit(). */
  readonly log: string;
  /** Opens the extension's sidebar page in a new tab. */
  openSidebarPage(): Promise<Page>;
  /** Opens a URL in a new tab: http(s), data: or about:blank. */
  openTab(url: string): Promise<Page>;
  /**
   * Opens a URL in a new tab in a container (Firefox's `cookieStoreId`), as
   * the extension does, and returns the tab once its page has loaded. The URL
   * must be one no other tab shows.
   */
  openTabIn(url: string, containerId: string): Promise<Page>;
  /**
   * The tab that shows the URL, once its page has loaded, such as a tab the
   * browser or the extension opened. The URL must be one no other tab shows.
   */
  tabAt(url: string): Promise<Page>;
  /**
   * Lets the extension run in private windows, as the user allows it in the
   * add-on's settings, and reloads it so the setting takes effect.
   */
  allowPrivateWindows(): Promise<void>;
  /** Opens a URL in a new private window and returns its tab once loaded. The URL must be one no other tab shows. */
  openPrivateWindow(url: string): Promise<Page>;
  /** Shows the extension's sidebar page in Firefox's own sidebar, the way the user opens it. */
  openSidebar(): Promise<SidebarPanel>;
  /** Gives the selected tab's page the keyboard focus, as a click into it does. */
  focusPage(): Promise<void>;
  /**
   * Presses a key combination such as "Alt+Shift+C" in the browser window,
   * as the user does, so Firefox fires the command bound to it.
   */
  pressKey(combo: string): Promise<void>;
  /**
   * Runs a JavaScript expression with the browser's own privileges, in the
   * background tab that presses keys, and returns its value (a promise is
   * awaited; the value travels as JSON). For set-up the extension cannot do,
   * such as a local search engine as the default one.
   */
  runPrivileged<T = unknown>(expression: string): Promise<T>;
  /**
   * Sends a message to the core in the background script, the way the
   * sidebar does, and returns its answer.
   */
  sendToCore(message: unknown): Promise<unknown>;
  /**
   * Switches to a Space that has no tab yet. The switch opens a new tab in the
   * Space (ARC-39); this closes it again, so the test starts there with none.
   */
  switchToEmptySpace(space: { id: string; containerId: string }): Promise<void>;
  /**
   * Reloads the extension, as an update does while Firefox runs on, and
   * resolves once the new core answers. Fails when the background script did
   * not start again. Firefox closes the extension's pages.
   */
  reloadExtension(): Promise<void>;
  /**
   * Removes the extension, as the user does in Extensions and Themes, so
   * Firefox deletes its storage.local; runs `meanwhile`, such as a change to
   * the bookmarks with no extension to see it; installs the same build again,
   * and resolves once its core answers.
   */
  reinstallExtension(meanwhile?: () => Promise<void>): Promise<void>;
  /**
   * Suspends the background script the way Firefox does once it has been
   * idle, and resolves once a new core answers. storage.session stays, and
   * the extension's pages stay open. Fails when the background script did not
   * start again.
   */
  suspendBackground(): Promise<void>;
  /**
   * Closes the extension page the harness opened for sendToCore(), and
   * resolves once Firefox itself has suspended the idle background script,
   * as it does after `extensions.background.idle.timeout`. Start Firefox with
   * that preference set low, and close the extension pages the test opened:
   * an open sidebar page keeps the background script awake. Fails when the
   * background script still runs after `timeoutMs` (10 s unless given).
   */
  waitForSuspend(options?: { timeoutMs?: number }): Promise<void>;
  /** The state Firefox gives the extension's background script: "starting", "running", "suspending" or "stopped". */
  backgroundState(): Promise<string>;
  /**
   * Quits Firefox as the user does, with Services.startup.quit, or with the
   * quit shortcut (Ctrl+Q) when `shortcut` is set. Resolves once the process
   * has exited, with its exit code, the signal that ended it, and the crash
   * reports left in the profile. A Firefox that has not exited within
   * `timeoutMs` (30 s unless given) hangs: the harness stops it with SIGABRT,
   * so the crash reporter records where it hung, and reports `hungFor`.
   * close() still removes the profile.
   */
  quit(options?: { shortcut?: boolean; timeoutMs?: number }): Promise<QuitResult>;
  /** Ends the session, stops Firefox and removes the profile. */
  close(): Promise<void>;
}

/** When the extension's background script started, read from one of its pages. */
const BACKGROUND_START =
  "browser.runtime.getBackgroundPage().then((background) => background.performance.timeOrigin)";

/** Copies the build and gives the copy the harness's add-on id. */
function prepareExtension(build: string): string {
  const dir = mkdtempSync(join(tmpdir(), "arc-extension-"));
  cpSync(build, dir, { recursive: true });
  const manifest = join(dir, "manifest.json");
  writeFileSync(manifest, JSON.stringify(withTestId(JSON.parse(readFileSync(manifest, "utf8")))));
  return dir;
}

/** Resolves with the WebDriver BiDi URL Firefox prints once it listens. */
function listeningUrl(process: ChildProcess): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = "";
    process.stderr?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      const match = output.match(/WebDriver BiDi listening on (ws:\/\/\S+)/);
      if (match) resolve(match[1]!);
    });
    process.once("error", reject);
    process.once("exit", (code) =>
      reject(new Error(`Firefox exited with ${code} before it listened:\n${output}`)),
    );
  });
}

export interface StartOptions {
  /** The build to install: `wxt build`'s Firefox output unless given. */
  build?: string;
  /** Preferences the profile starts with, besides the harness's own, such as a short background idle timeout. */
  preferences?: Record<string, unknown>;
  /**
   * What WebDriver does with a prompt nobody answers. Unless given, it
   * accepts a page's leave-page (beforeunload) prompt on its own, as WebDriver
   * BiDi does by default. "ignore" leaves every prompt open for the test to
   * see and answer, as the user would.
   */
  unhandledPrompts?: "ignore";
}

export async function startFirefox(options: StartOptions = {}): Promise<Firefox> {
  const profile = mkdtempSync(join(tmpdir(), "arc-profile-"));
  writeFileSync(join(profile, "user.js"), profilePreferences(options.preferences));
  const extension = prepareExtension(options.build ?? BUILD);

  const child = spawn(
    FIREFOX,
    ["-headless", "-no-remote", "-profile", profile, "--remote-debugging-port", "0", "about:blank"],
    {
      stdio: ["ignore", "ignore", "pipe"],
      // Recent Firefox releases refuse WebDriver navigation to moz-extension://
      // pages without system access; the harness needs it to open them. The
      // crash reporter writes a report into the profile on a crash, which
      // quit() reports, and sends none.
      env: {
        ...process.env,
        MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1",
        MOZ_CRASHREPORTER: "1",
        MOZ_CRASHREPORTER_NO_REPORT: "1",
      },
    },
  );
  const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) =>
    child.once("exit", (code, signal) => resolve({ code, signal })),
  );
  let running = true;
  void exited.then(() => (running = false));
  let log = "";
  child.stderr?.on("data", (chunk: Buffer) => (log += chunk.toString()));

  const close = async () => {
    bidi?.close();
    if (running) child.kill();
    await exited;
    rmSync(profile, { recursive: true, force: true });
    rmSync(extension, { recursive: true, force: true });
  };

  let bidi: BiDi | undefined;
  try {
    bidi = await BiDi.connect(
      await listeningUrl(child),
      options.unhandledPrompts ? { alwaysMatch: { unhandledPromptBehavior: { default: options.unhandledPrompts } } } : {},
    );
    await bidi.send("webExtension.install", {
      extensionData: { type: "path", path: extension },
    });
  } catch (error) {
    await close();
    throw error;
  }
  const session = bidi;

  const openPage = async (url: string) => {
    const { context } = await session.send<{ context: string }>("browsingContext.create", {
      type: "tab",
    });
    await session.send("browsingContext.navigate", { context, url, wait: "complete" });
    return new Page(session, context);
  };

  // A privileged background tab, opened on the first pressKey(), that presses keys.
  let keyboard: Promise<string> | undefined;

  const privileged = async <T = unknown>(expression: string) => {
    keyboard ??= openKeyboard(session);
    return new Page(session, await keyboard).evaluate<T>(expression);
  };

  /** The tab that shows the URL, once its page has loaded. */
  const loadedAt = async (url: string) => {
    for (let tries = 0; tries < 50; tries++) {
      const { contexts } = await session.send<{ contexts: { context: string; url: string }[] }>("browsingContext.getTree", {});
      const found = contexts.find((c) => c.url === url);
      if (found) {
        const page = new Page(session, found.context);
        if ((await page.evaluate<string>("document.readyState")) === "complete") return page;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`No tab loaded ${url}`);
  };

  // One extension page, opened on first use, that carries messages to the core.
  let messenger: Promise<Page> | undefined;
  const sendToCore = async (message: unknown) => {
    messenger ??= openPage(extensionUrl("sidepanel.html"));
    const page = await messenger;
    return page.evaluate(`browser.runtime.sendMessage(${JSON.stringify(message)})`);
  };

  /** Resolves once a core answers, after the extension started again. */
  const untilCoreAnswers = async () => {
    for (let tries = 0; ; tries++) {
      try {
        await sendToCore({ type: "getState" });
        return;
      } catch (error) {
        messenger = undefined;
        if (tries >= 50) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
  };

  const api: Firefox = {
    profile,
    get running() {
      return running;
    },
    get log() {
      return log;
    },
    openSidebarPage: () => openPage(extensionUrl("sidepanel.html")),
    openTab: openPage,
    tabAt: loadedAt,
    async openTabIn(url, containerId) {
      messenger ??= openPage(extensionUrl("sidepanel.html"));
      await (await messenger).evaluate(
        `browser.tabs.create({ url: ${JSON.stringify(url)}, cookieStoreId: ${JSON.stringify(containerId)} }).then(() => true)`,
      );
      return loadedAt(url);
    },
    async allowPrivateWindows() {
      await privileged(`(async () => {
        const { ExtensionPermissions } = ChromeUtils.importESModule("resource://gre/modules/ExtensionPermissions.sys.mjs");
        await ExtensionPermissions.add(${JSON.stringify(EXTENSION_ID)}, { permissions: ["internal:privateBrowsingAllowed"], origins: [] });
        return true;
      })()`);
      await api.reloadExtension();
    },
    async openPrivateWindow(url) {
      messenger ??= openPage(extensionUrl("sidepanel.html"));
      await (await messenger).evaluate(`browser.windows.create({ incognito: true, url: ${JSON.stringify(url)} }).then(() => true)`);
      return loadedAt(url);
    },
    async openSidebar() {
      await privileged(`(async () => {
        const win = Services.wm.getMostRecentWindow("navigator:browser");
        const id = [...win.SidebarController.sidebars.keys()].find((key) => key.endsWith("-sidebar-action"));
        await win.SidebarController.show(id);
        return true;
      })()`);
      messenger ??= openPage(extensionUrl("sidepanel.html"));
      const page = await messenger;
      // Extension pages share one process, so another one reaches the sidebar's window.
      const view = `browser.extension.getViews({ type: "sidebar" })[0]`;
      for (let tries = 0; !(await page.evaluate<boolean>(`Boolean(${view}?.document.querySelector(".sidebar"))`)); tries++) {
        if (tries >= 50) throw new Error("Firefox's sidebar did not show the extension's page");
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return {
        evaluate: <T>(fn: string) => page.evaluate<T>(`(${fn})(${view})`),
        async focus() {
          await privileged(`(() => {
            const win = Services.wm.getMostRecentWindow("navigator:browser");
            win.SidebarController.browser.focus();
            win.SidebarController.browser.contentDocument.getElementById("webext-panels-browser").focus();
            return true;
          })()`);
        },
      };
    },
    async focusPage() {
      await privileged(`(Services.wm.getMostRecentWindow("navigator:browser").gBrowser.selectedBrowser.focus(), true)`);
    },
    async pressKey(combo) {
      keyboard ??= openKeyboard(session);
      await pressKey(session, await keyboard, combo);
    },
    runPrivileged: privileged,
    sendToCore,
    async switchToEmptySpace({ id, containerId }) {
      await sendToCore({ type: "switchSpace", spaceId: id });
      const page = await messenger!;
      await page.evaluate(
        `browser.tabs.query({ cookieStoreId: ${JSON.stringify(containerId)} }).then((tabs) => browser.tabs.remove(tabs.map((t) => t.id)))`,
      );
    },
    async reloadExtension() {
      messenger ??= openPage(extensionUrl("sidepanel.html"));
      const page = await messenger;
      messenger = undefined;
      const before = await page.evaluate<number>(BACKGROUND_START);
      // The page goes away with the extension, so the call never answers.
      await page.evaluate("(setTimeout(() => browser.runtime.reload()), true)");
      await page.closed();
      await untilCoreAnswers();
      checkRestarted(before, await (await messenger!).evaluate<number>(BACKGROUND_START));
    },
    async reinstallExtension(meanwhile) {
      const page = await messenger;
      messenger = undefined;
      await session.send("webExtension.uninstall", { extension: EXTENSION_ID });
      await page?.closed();
      await meanwhile?.();
      await session.send("webExtension.install", { extensionData: { type: "path", path: extension } });
      await untilCoreAnswers();
    },
    async suspendBackground() {
      messenger ??= openPage(extensionUrl("sidepanel.html"));
      const before = await (await messenger).evaluate<number>(BACKGROUND_START);
      // What Firefox's idle timer calls, without the checks that keep a busy page running.
      await privileged(`(async () => {
        const { ExtensionParent } = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
        const extension = ExtensionParent.GlobalManager.getExtension(${JSON.stringify(EXTENSION_ID)});
        await extension.terminateBackground({ ignoreDevToolsAttached: true, disableResetIdleForTest: true });
        return extension.backgroundState;
      })()`);
      await sendToCore({ type: "getState" });
      checkRestarted(before, await (await messenger).evaluate<number>(BACKGROUND_START));
    },
    async waitForSuspend({ timeoutMs = 10_000 } = {}) {
      const page = await messenger;
      messenger = undefined;
      await page?.close();
      const until = Date.now() + timeoutMs;
      while ((await api.backgroundState()) !== "stopped") {
        if (Date.now() > until) throw new Error(`The background script was not suspended within ${timeoutMs / 1000} s`);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    },
    backgroundState: () =>
      privileged<string>(`(() => {
        const { ExtensionParent } = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
        return ExtensionParent.GlobalManager.getExtension(${JSON.stringify(EXTENSION_ID)}).backgroundState;
      })()`),
    async quit({ shortcut = false, timeoutMs = 30_000 } = {}) {
      if (shortcut) {
        // Firefox would ask before it quits with several tabs open.
        await privileged(`(Services.prefs.setBoolPref("browser.warnOnQuitShortcut", false), true)`);
        // Firefox quits before the key's call answers.
        void api.pressKey("Ctrl+Q").catch(() => undefined);
      } else {
        await privileged(`(setTimeout(() => Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit)), true)`);
      }
      const exit = await waitForExit(exited, timeoutMs, () => child.kill("SIGABRT"));
      return { ...exit, crashReports: crashReports(profile) };
    },
    close,
  };
  return api;
}
