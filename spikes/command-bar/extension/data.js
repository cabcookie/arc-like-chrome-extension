// ARC-6 spike: deterministic test data for the search benchmark.
// 500 pinned entries, 50 open tabs and 5,000 visited URLs of one Space.
"use strict";

function makeData({ pinned = 500, tabs = 50, visited = 5000, seed = 6 } = {}) {
  let state = seed;
  const random = () => {
    // mulberry32: small, fast and repeatable.
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const hosts = [
    "github.com", "linear.app", "developer.mozilla.org", "news.ycombinator.com",
    "docs.google.com", "mail.example.org", "calendar.example.org", "wikipedia.org",
    "stackoverflow.com", "figma.com", "notion.so", "youtube.com", "bugzilla.mozilla.org",
    "svelte.dev", "vitest.dev", "wxt.dev", "bank.example.com", "shop.example.com",
  ];
  const words = [
    "issue", "pull", "request", "review", "design", "spec", "meeting", "notes", "plan",
    "release", "budget", "invoice", "travel", "recipe", "sidebar", "space", "bookmark",
    "container", "history", "search", "command", "firefox", "extension", "manifest",
    "permission", "window", "popup", "overlay", "benchmark", "roadmap", "weekly", "report",
    "team", "project", "ticket", "draft", "final", "launch", "metrics", "dashboard",
  ];
  const title = () => {
    const n = 2 + Math.floor(random() * 5);
    const parts = [];
    for (let i = 0; i < n; i++) parts.push(pick(words));
    const text = parts.join(" ");
    return text[0].toUpperCase() + text.slice(1);
  };
  const url = () => {
    const path = [];
    const n = 1 + Math.floor(random() * 4);
    for (let i = 0; i < n; i++) path.push(pick(words) + (random() < 0.4 ? "-" + Math.floor(random() * 9999) : ""));
    return `https://${pick(hosts)}/${path.join("/")}`;
  };
  const now = Date.UTC(2026, 10, 30);
  const records = [];
  for (let i = 0; i < pinned; i++) records.push({ kind: "pinned", id: `b${i}`, title: title(), url: url() });
  for (let i = 0; i < tabs; i++) records.push({ kind: "tab", id: `t${i}`, title: title(), url: url(), lastAccessed: now - Math.floor(random() * 7 * 864e5) });
  for (let i = 0; i < visited; i++) records.push({
    kind: "visited", id: `v${i}`, title: title(), url: url(),
    lastVisit: now - Math.floor(random() * 90 * 864e5), visits: 1 + Math.floor(random() * 40),
  });
  return records;
}

globalThis.makeData = makeData;
