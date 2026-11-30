// Containers through Firefox's contextualIdentities API.

import type { ContainerAdapter, SpaceColor } from "../../core/adapter";
import { firefox } from "./firefox";

/** Firefox requires an icon for every container; Spaces use the plain circle. */
const CONTAINER_ICON = "circle";

export class FirefoxContainers implements ContainerAdapter {
  async create(name: string, color: SpaceColor): Promise<string> {
    const identity = await firefox.contextualIdentities.create({ name, color, icon: CONTAINER_ICON });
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
