// The extension's keyboard commands (ARC-36).

import type { CommandAdapter } from "../../core/adapter";
import { firefox } from "./firefox";

export class FirefoxCommands implements CommandAdapter {
  onCommand(listener: (name: string) => Promise<void> | void): void {
    firefox.commands.onCommand.addListener((name) => {
      void Promise.resolve(listener(name)).catch((error: unknown) => {
        console.error(`Browse-like-with-Arc: the command ${name} failed`, error);
      });
    });
  }
}
