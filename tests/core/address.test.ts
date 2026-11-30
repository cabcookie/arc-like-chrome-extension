import { describe, expect, it } from "vitest";
import { addressToUrl } from "../../src/core/sidebar/address";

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
