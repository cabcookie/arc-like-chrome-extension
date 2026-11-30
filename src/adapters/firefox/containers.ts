// Containers through Firefox's contextualIdentities API.

import type { ContainerAdapter, SpaceColor } from "../../core/adapter";
import { firefox } from "./firefox";

export class FirefoxContainers implements ContainerAdapter {
  async create(name: string, color: SpaceColor, icon: string): Promise<string> {
    const identity = await firefox.contextualIdentities.create({ name, color, icon });
    return identity.cookieStoreId;
  }

  async update(id: string, changes: { name?: string; color?: SpaceColor }): Promise<void> {
    await firefox.contextualIdentities.update(id, changes);
  }

  async remove(id: string): Promise<void> {
    await firefox.contextualIdentities.remove(id);
  }

  async exists(id: string): Promise<boolean> {
    // get() rejects for an id that names no container.
    return firefox.contextualIdentities.get(id).then(
      () => true,
      () => false,
    );
  }
}
