// ARC-38 spike: can a command's handler write the clipboard without
// clipboardWrite? Logs each attempt; run.mjs reads the log and the clipboard.
// Throwaway spike code, not part of the build.
async function activeUrl() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab?.url;
}
async function tryWrite(how, text) {
  try {
    await navigator.clipboard.writeText(text);
    console.log(`ARC38 ${how} clipboard.writeText: ok`);
    return true;
  } catch (e) {
    console.log(`ARC38 ${how} clipboard.writeText: ${e.name}: ${e.message}`);
    return false;
  }
}
function tryExec(how, text) {
  const area = document.createElement("textarea");
  area.value = text;
  document.body.append(area);
  area.select();
  let ok;
  try { ok = document.execCommand("copy"); } catch (e) { ok = `${e.name}: ${e.message}`; }
  area.remove();
  console.log(`ARC38 ${how} execCommand("copy"): ${ok}`);
}
browser.commands.onCommand.addListener(async (name) => {
  const url = await activeUrl();
  console.log(`ARC38 command ${name} fired, active tab ${url}`);
  if (!(await tryWrite("command", url))) tryExec("command", url);
});
// The control: a write with no key press behind it, once the background has started.
setTimeout(() => tryWrite("no key press", "control"), 500);
