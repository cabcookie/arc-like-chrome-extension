<script lang="ts">
  import type { SidebarSpace } from "../../core/sidebar/state";
  import { SPACE_COLOR_VALUES } from "./display";

  let {
    spaces,
    activeSpaceId,
    creating,
    onswitch,
    onmenu,
    onnew,
  }: {
    spaces: SidebarSpace[];
    activeSpaceId: string;
    /** Whether the New Space card is open: the plus shows pressed. */
    creating: boolean;
    onswitch: (spaceId: string) => void;
    /** A right-click on a Space's dot: the Space menu, where the pointer is. */
    onmenu: (space: SidebarSpace, x: number, y: number) => void;
    onnew: () => void;
  } = $props();

  function menu(event: MouseEvent, space: SidebarSpace): void {
    event.preventDefault();
    onmenu(space, event.clientX, event.clientY);
  }
</script>

<nav class="spaces" aria-label="Spaces">
  {#each spaces as space (space.id)}
    {@const active = space.id === activeSpaceId}
    <button
      class="space"
      class:active
      title={space.name}
      aria-label={space.name}
      aria-current={active ? "true" : undefined}
      style:--c={SPACE_COLOR_VALUES[space.color]}
      onclick={() => onswitch(space.id)}
      oncontextmenu={(event) => menu(event, space)}><span class="dot"></span></button
    >
  {/each}
  <button class="space add" class:pressed={creating} title="New Space" aria-label="New Space" onclick={onnew}
    ><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" /></svg></button
  >
</nav>

<style>
  .spaces {
    display: flex;
    gap: 6px;
    justify-content: center;
    align-items: center;
    padding: 8px;
    border-top: 1px solid var(--line);
  }

  .space {
    width: 26px;
    height: 26px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    color: var(--c);
  }

  .space:hover {
    background: var(--hover);
  }

  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--c);
  }

  .space.active {
    box-shadow: inset 0 0 0 2px var(--c);
  }

  .space.active .dot {
    width: 12px;
    height: 12px;
  }

  .space.add {
    color: var(--text-muted);
  }

  .space.pressed {
    background: var(--selected);
  }
</style>
