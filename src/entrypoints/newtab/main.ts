// The extension's new tab page (ARC-95, choice 29): the manifest's
// chrome_url_overrides makes it Firefox's new tab page, so ⌘T and the
// sidebar's New tab row open it.

import { mount } from "svelte";
import { FirefoxNewTabChannel } from "../../adapters/firefox/command-bar-page";
import "../../command-bar/command-bar.css";
import NewTabPage from "./NewTabPage.svelte";
import "./newtab.css";

const target = document.getElementById("app");
if (!target) throw new Error("The new tab page has no #app element");

// The hint at the end of the last line says ⌘↵ on a Mac and Ctrl+Enter elsewhere.
const mac = /Mac/i.test(navigator.platform);

export default mount(NewTabPage, { target, props: { channel: new FirefoxNewTabChannel(), mac } });
