// The options page's clean-up period (ARC-92, frames 32 and 33, choices 36 and
// 37): the core holds the period, so a choice changes it at once, with no Save
// button, and the period starts when the setting takes effect (ARC-81).

import type { SendToCore } from "./adoption-setting";

/** Shows the core's period in the drop-down and wires it up. */
export async function showCleanUpSetting(page: Document, send: SendToCore): Promise<void> {
  const select = page.querySelector<HTMLSelectElement>("select[data-clean-up]");
  if (!select) throw new Error("The options page has no clean-up drop-down");
  const { period } = (await send({ type: "cleanUpPeriod" })) as { period: string };
  select.value = period;
  select.disabled = false;
  select.addEventListener("change", () => {
    void send({ type: "setCleanUpPeriod", period: select.value });
  });
}
