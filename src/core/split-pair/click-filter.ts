// Which clicks open a split pair (ARC-85, requirement 5): Option+click on
// macOS, Alt+click on Windows and Linux, with the main button and no other
// modifier, on a web link. Plain clicks, Cmd+click, Ctrl+click, Shift+click
// and middle-clicks stay the page's and Firefox's.

/** The parts of a click the filter reads, as a MouseEvent has them. */
export interface ClickKeys {
  button: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  defaultPrevented: boolean;
}

/** Whether the click asks for a split pair. A click the page already handled is the page's. */
export function isSplitClick(click: ClickKeys): boolean {
  return (
    click.button === 0 &&
    click.altKey &&
    !click.ctrlKey &&
    !click.metaKey &&
    !click.shiftKey &&
    !click.defaultPrevented
  );
}

/** The link's URL when it is a web page (http or https), else undefined. */
export function splitLinkUrl(href: string): string | undefined {
  try {
    const url = new URL(href);
    return url.protocol === "http:" || url.protocol === "https:" ? href : undefined;
  } catch {
    return undefined;
  }
}
