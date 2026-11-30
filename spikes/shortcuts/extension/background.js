// Records every command and the outcome of commands.update() attempts in
// storage.local, where the driver (run.mjs) reads them back.
const log = [];
const save = () => browser.storage.local.set({ log });

browser.commands.onCommand.addListener(name => {
  log.push({ type: "command", name });
  save();
});

(async () => {
  for (const shortcut of ["Ctrl+Tab", "MacCtrl+Tab", "Ctrl+Shift+Tab", "Ctrl+Shift+D"]) {
    try {
      await browser.commands.update({ name: "probe", shortcut });
      log.push({ type: "update", shortcut, ok: true });
    } catch (e) {
      log.push({ type: "update", shortcut, ok: false, error: String(e.message || e) });
    }
  }
  await browser.commands.reset("probe");
  log.push({ type: "getAll", commands: await browser.commands.getAll() });
  await save();
})();
