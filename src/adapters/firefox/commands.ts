// The extension's keyboard commands (ARC-36), with the tab each key was
// pressed in (ARC-94).

import type { CommandAdapter } from "../../core/adapter";
import type { CommandTab } from "../../core/command-bar/adapter";
import { firefox } from "./firefox";

export class FirefoxCommands implements CommandAdapter {
  onCommand(listener: (name: string, tab?: CommandTab) => Promise<void> | void): void {
    firefox.commands.onCommand.addListener((name, tab) => {
      const pressedIn = tab?.id === undefined ? undefined : { id: tab.id, url: tab.url };
      void Promise.resolve(listener(name, pressedIn)).catch((error: unknown) => {
        console.error(`Browse-like-with-Arc: the command ${name} failed`, error);
      });
    });
  }
}
