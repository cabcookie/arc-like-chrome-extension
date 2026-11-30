// ARC-6 spike: the search the benchmark times. A plain linear scan over a
// prepared index: every query token must occur in title or URL; matches at a
// word start and in the title score higher; open tabs beat pinned entries,
// which beat visited pages; recent and frequent visits break ties.
"use strict";

const KIND_BOOST = { tab: 30, pinned: 20, visited: 0 };

function buildIndex(records) {
  return records.map((r) => ({
    record: r,
    title: r.title.toLowerCase(),
    url: r.url.toLowerCase().replace(/^https?:\/\/(www\.)?/, ""),
  }));
}

function scoreToken(entry, token) {
  let at = entry.title.indexOf(token);
  if (at === 0) return 12;
  if (at > 0) return entry.title[at - 1] === " " ? 9 : 5;
  at = entry.url.indexOf(token);
  if (at === 0) return 8;
  if (at > 0) return /[/.\-_?=]/.test(entry.url[at - 1]) ? 6 : 3;
  return -1;
}

function search(index, query, limit = 8) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const top = [];
  for (const entry of index) {
    let score = 0;
    let matched = true;
    for (const token of tokens) {
      const s = scoreToken(entry, token);
      if (s < 0) { matched = false; break; }
      score += s;
    }
    if (!matched) continue;
    const r = entry.record;
    score += KIND_BOOST[r.kind] ?? 0;
    if (r.visits) score += Math.min(r.visits, 20) / 4;
    // Keep the best `limit` in a small sorted array: cheaper than sorting all matches.
    if (top.length < limit || score > top[top.length - 1].score) {
      top.push({ score, record: r });
      top.sort((a, b) => b.score - a.score);
      if (top.length > limit) top.pop();
    }
  }
  return top;
}

globalThis.buildIndex = buildIndex;
globalThis.search = search;
