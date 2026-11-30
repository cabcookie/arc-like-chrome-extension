// The options page's switch for adoption (ARC-60, frame 18): the core holds
// the setting, so a click changes it at once, with no Save button.

/** Sends a message to the core and resolves with its answer. */
export type SendToCore = (message: unknown) => Promise<unknown>;

/** Fills in the page's shortcut, ticks the checkbox as the core says, and wires it up. */
export async function showAdoptionSetting(page: Document, send: SendToCore, mac: boolean): Promise<void> {
  const note = page.querySelector("[data-adoption-note]");
  if (note && mac) note.textContent = note.textContent.replace("Ctrl+T", "⌘T");
  const checkbox = page.querySelector<HTMLInputElement>("input[data-adoption]");
  if (!checkbox) throw new Error("The options page has no adoption checkbox");
  const { on } = (await send({ type: "adoptionSetting" })) as { on: boolean };
  checkbox.checked = on;
  checkbox.disabled = false;
  checkbox.addEventListener("change", () => {
    void send({ type: "setAdoption", on: checkbox.checked });
  });
}
