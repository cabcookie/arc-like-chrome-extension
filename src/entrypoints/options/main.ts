import { sendToCore } from "../../adapters/firefox/options";
import { showAdoptionSetting } from "./adoption-setting";

// The shortcut says ⌘ on a Mac and Ctrl elsewhere, as in the sidebar.
const mac = /Mac/i.test(navigator.platform);

showAdoptionSetting(document, sendToCore, mac).catch((error: unknown) => {
  console.error("Browse-like-with-Arc: the options page could not read the settings", error);
});
