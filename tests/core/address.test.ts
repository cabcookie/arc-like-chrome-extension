import { describe, expect, it } from "vitest";
import { addressTarget, addressToUrl } from "../../src/core/sidebar/address";

// ARC-33: what the user types into the header's address field and the page
// the tab goes to. Text that reads as no address is not sent anywhere.
describe("the address field's text", () => {
  const cases: [string, string | undefined][] = [
    ["https://example.com/a?b=c", "https://example.com/a?b=c"],
    ["http://example.com", "http://example.com/"],
    ["  example.com  ", "https://example.com/"],
    ["developer.mozilla.org/en-US/docs", "https://developer.mozilla.org/en-US/docs"],
    ["localhost", "http://localhost/"],
    ["localhost:3000/app", "http://localhost:3000/app"],
    ["127.0.0.1:8080", "http://127.0.0.1:8080/"],
    ["about:blank", "about:blank"],
    ["", undefined],
    ["   ", undefined],
    ["container tabs", undefined],
    ["firefox", undefined],
    ["what is example.com", undefined],
    ["javascript:alert(1)", undefined],
    ["data:text/html,hello", undefined],
    ["file:///etc/passwd", undefined],
  ];

  for (const [text, url] of cases) {
    it(`${JSON.stringify(text)} goes to ${url ?? "no page"}`, () => {
      expect(addressToUrl(text)).toBe(url);
    });
  }
});

// ARC-50: Enter in the address field goes to the address the text names, and
// any other text that is not blank becomes a search with Firefox's default
// engine. The address rules stay those of ARC-33.
describe("where the address field's text takes the tab", () => {
  const cases: [string, ReturnType<typeof addressTarget>][] = [
    ["example.com", { url: "https://example.com/" }],
    ["https://example.com/a?b=c", { url: "https://example.com/a?b=c" }],
    ["localhost:3000", { url: "http://localhost:3000/" }],
    ["about:blank", { url: "about:blank" }],
    ["firefox extensions", { search: "firefox extensions" }],
    ["  container tabs  ", { search: "container tabs" }],
    ["firefox", { search: "firefox" }],
    ["what is example.com", { search: "what is example.com" }],
    ["javascript:alert(1)", { search: "javascript:alert(1)" }],
    ["file:///etc/passwd", { search: "file:///etc/passwd" }],
    ["", undefined],
    ["   ", undefined],
    ["\t\n", undefined],
  ];

  for (const [text, target] of cases) {
    it(`${JSON.stringify(text)} ${target === undefined ? "goes nowhere" : "url" in target ? `opens ${target.url}` : `searches for ${JSON.stringify(target.search)}`}`, () => {
      expect(addressTarget(text)).toEqual(target);
    });
  }
});
