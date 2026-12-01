import { onCoreReport, sendToCore } from "../../adapters/firefox/options";
import { showAdoptionSetting } from "./adoption-setting";
import { showCleanUpSetting } from "./clean-up-setting";
import { showExperimentalFeatures } from "./experimental-section";
import { showForgetVisitedPages } from "./forget-visited";

// The shortcut says ⌘ on a Mac and Ctrl elsewhere, as in the sidebar.
const mac = /Mac/i.test(navigator.platform);

Promise.all([
  showForgetVisitedPages(document, sendToCore, onCoreReport),
  showAdoptionSetting(document, sendToCore, mac),
  showCleanUpSetting(document, sendToCore),
  showExperimentalFeatures(document, sendToCore),
]).catch((error: unknown) => {
  console.error("Browse-like-with-Arc: the options page could not read the settings", error);
});
