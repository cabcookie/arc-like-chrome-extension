import { describe, expect, it } from "vitest";
import { pinnedAddress } from "../../src/core/pinned/entry-address";

// ARC-72, choice 22: the Edit pinned tab card takes only an address a tab can
// open, http or https. An address without a scheme gets https://; anything
// else is no address, and the card turns the field red.
describe("a pinned tab's address, as typed into Edit pinned tab", () => {
  const cases: [string, string | undefined][] = [
    ["https://calendar.example.org/week", "https://calendar.example.org/week"],
    ["http://example.com", "http://example.com/"],
    ["HTTPS://Example.com/A?b=c#d", "https://example.com/A?b=c#d"],
    ["calendar.example.org/week", "https://calendar.example.org/week"],
    ["  example.com  ", "https://example.com/"],
    ["localhost:3000/app", "https://localhost:3000/app"],
    ["intranet", "https://intranet/"],
    ["calendar.example.org/week 49", undefined],
    ["", undefined],
    ["   ", undefined],
    ["javascript:alert(1)", undefined],
    ["file:///home/user/notes.html", undefined],
    ["about:blank", undefined],
    ["data:text/html,hi", undefined],
    ["ftp://files.example/", undefined],
    ["https://", undefined],
    ["https:///path", undefined],
  ];

  it.each(cases)("reads %j as %j", (typed, url) => {
    expect(pinnedAddress(typed)).toBe(url);
  });
});
