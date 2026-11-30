// ARC-6 spike: the command bar page, shown in each surface under test. It
// reports when it is painted with the field focused, answers searches through
// the background script, and can time that round trip.
"use strict";

const params = new URLSearchParams(location.search);
const surface = params.get("surface") ?? "unknown";
const input = document.getElementById("q");
const list = document.getElementById("results");
const clock = () => performance.timeOrigin + performance.now();

function show(results) {
  list.replaceChildren(...results.map(({ record }) => {
    const li = document.createElement("li");
    li.textContent = `${record.title} `;
    const small = document.createElement("small");
    small.textContent = `${record.kind} · ${record.url}`;
    li.append(small);
    return li;
  }));
}

input.addEventListener("input", async () => {
  show(await browser.runtime.sendMessage({ type: "search", q: input.value }));
});

browser.runtime.onMessage.addListener((message) => {
  if (message.type === "close-bar" && surface === "action-popup") window.close();
  if (message.type === "type-into-bar" && message.surface === surface) {
    input.value = message.text;
    input.dispatchEvent(new Event("input"));
  }
});

async function roundTrips() {
  const times = [];
  for (const q of ["g", "gi", "git", "gith", "githu", "github", "github i", "github is", "github iss", "github issue"]) {
    const start = clock();
    const results = await browser.runtime.sendMessage({ type: "search", q });
    times.push(clock() - start);
    show(results);
  }
  return times;
}

input.focus();
// In the overlay, the frame gets focus only after it has loaded; pass it on.
window.addEventListener("focus", () => input.focus());
requestAnimationFrame(() => requestAnimationFrame(async () => {
  await browser.runtime.sendMessage({
    type: "painted",
    surface,
    at: clock(),
    focused: document.hasFocus() && document.activeElement === input,
    view: {
      screenX: window.screenX, screenY: window.screenY,
      innerWidth: window.innerWidth, innerHeight: window.innerHeight,
      screen: { availWidth: screen.availWidth, availHeight: screen.availHeight },
    },
  });
  if (params.get("bench") === "1") {
    await browser.runtime.sendMessage({ type: "round-trips", surface, times: await roundTrips() });
  }
}));
