// The command bar as the toolbar button's popup (ARC-91, choice 30): the same
// bar, 400 px wide, under the button. Esc, a click outside and opening a
// result close it, as with every toolbar popup.

import { mount } from "svelte";
import { FirefoxCommandBarChannel } from "../../adapters/firefox/command-bar-page";
import CommandBar from "../../command-bar/CommandBar.svelte";
import "../../command-bar/command-bar.css";
import "./popup.css";

const target = document.getElementById("app");
if (!target) throw new Error("The popup page has no #app element");

// The hint at the end of the last line says ⌘↵ on a Mac and Ctrl+Enter elsewhere.
const mac = /Mac/i.test(navigator.platform);

export default mount(CommandBar, {
  target,
  props: { channel: new FirefoxCommandBarChannel(), mac, onclose: () => window.close() },
});
