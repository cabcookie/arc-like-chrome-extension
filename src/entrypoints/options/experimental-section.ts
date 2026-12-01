// The options page's Experimental features section (ARC-92, frames 32 and 33,
// choice 39): one switch that turns every experimental feature on or off at
// once, with no Save button, and under it one line per feature, shown whether
// the switch is on or off. A setting that belongs to a feature carries its
// flag's id in data-flag, and shows only while that flag is on.

import type { SendToCore } from "./adoption-setting";

interface Feature {
  id: string;
  name: string;
  description: string;
}

/** Fills in the list of features, ticks the switch as the core says, and wires it up. */
export async function showExperimentalFeatures(page: Document, send: SendToCore): Promise<void> {
  const checkbox = page.querySelector<HTMLInputElement>("input[data-experimental-switch]");
  const list = page.querySelector<HTMLElement>("[data-feature-list]");
  const none = page.querySelector<HTMLElement>("[data-no-features]");
  if (!checkbox || !list || !none) throw new Error("The options page has no Experimental features section");

  const [{ on }, features] = (await Promise.all([
    send({ type: "experimentalSetting" }),
    send({ type: "experimentalFeatures" }),
  ])) as [{ on: boolean }, Feature[]];

  list.replaceChildren(...features.map((feature) => featureLine(page, feature)));
  list.hidden = features.length === 0;
  none.hidden = features.length > 0;

  const showFlagged = () => {
    for (const element of page.querySelectorAll<HTMLElement>("[data-flag]")) {
      element.hidden = !(checkbox.checked && features.some((feature) => feature.id === element.dataset.flag));
    }
  };
  checkbox.checked = on;
  checkbox.disabled = false;
  showFlagged();
  checkbox.addEventListener("change", () => {
    showFlagged();
    void send({ type: "setExperimental", on: checkbox.checked });
  });
}

/** One line of the list: the feature's name, and under it what it does. */
function featureLine(page: Document, feature: Feature): HTMLLIElement {
  const item = page.createElement("li");
  const name = page.createElement("span");
  name.dataset.featureName = "";
  name.textContent = feature.name;
  const description = page.createElement("p");
  description.textContent = feature.description;
  item.append(name, description);
  return item;
}
