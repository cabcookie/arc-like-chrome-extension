<script lang="ts">
  // The sidebar's own menu (ARC-48, frame 7 of the mock-up approved in
  // ARC-35): a small card at the pointer, with destructive items in red below
  // a line. Arrows move, Enter runs, Esc and a click outside close it.
  import { onMount } from "svelte";
  import type { MenuItem } from "./menu-item";

  let {
    items,
    x,
    y,
    label,
    onclose,
  }: {
    items: MenuItem[];
    /** Where the menu opens, in the sidebar page's pixels. */
    x: number;
    y: number;
    /** The menu's screen-reader label. */
    label: string;
    onclose: () => void;
  } = $props();

  let menu: HTMLElement | undefined = $state();
  /** How far the menu moves left and up to stay inside the sidebar. */
  let shift = $state({ x: 0, y: 0 });

  const EDGE = 4;

  const buttons = () => [...(menu?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];

  function run(item: Exclude<MenuItem, "line">): void {
    if (item.disabled) return;
    onclose();
    item.run();
  }

  function keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      onclose();
      return;
    }
    const all = buttons();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Enter") {
      // Runs the item here, not through the button's own click, so it runs once.
      event.preventDefault();
      const item = items.filter((i) => i !== "line")[at];
      if (item) run(item);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    all[(at + step + all.length) % all.length]?.focus();
  }

  function outside(event: PointerEvent): void {
    if (menu && !menu.contains(event.target as Node)) onclose();
  }

  onMount(() => {
    const box = menu?.getBoundingClientRect();
    if (box) {
      shift = {
        x: Math.min(Math.max(0, box.right - (window.innerWidth - EDGE)), Math.max(0, box.left - EDGE)),
        y: Math.min(Math.max(0, box.bottom - (window.innerHeight - EDGE)), Math.max(0, box.top - EDGE)),
      };
    }
    // The element that had the focus, such as a Space's dot after the menu
    // key, gets it back when the menu closes, unless something else took it.
    const opener = document.activeElement;
    buttons()[0]?.focus();
    document.addEventListener("pointerdown", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      const focus = document.activeElement;
      const lost = !focus || focus === document.body || menu?.contains(focus);
      if (lost && opener instanceof HTMLElement && opener !== document.body && opener.isConnected) opener.focus();
    };
  });
</script>

<div
  class="menu"
  role="menu"
  tabindex="-1"
  aria-label={label}
  style:left="{x - shift.x}px"
  style:top="{y - shift.y}px"
  bind:this={menu}
  onkeydown={keydown}
>
  {#each items as item, i (i)}
    {#if item === "line"}
      <hr />
    {:else}
      <button
        role="menuitem"
        class:destructive={item.destructive}
        aria-disabled={item.disabled ? "true" : undefined}
        aria-keyshortcuts={item.hint}
        onclick={() => run(item)}
        >{item.label}{#if item.hint}<span class="shortcut">{item.hint}</span>{/if}</button
      >
    {/if}
  {/each}
</div>

<style>
  .menu {
    position: fixed;
    z-index: 2;
    min-width: 168px;
    padding: 4px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  button {
    display: flex;
    width: 100%;
    height: 28px;
    align-items: center;
    padding: 0 8px;
    border-radius: 4px;
    text-align: start;
  }

  button:hover,
  button:focus-visible {
    background: var(--hover);
    outline: none;
  }

  .shortcut {
    margin-inline-start: auto;
    padding-inline-start: 16px;
    color: var(--text-closed);
    font-size: 12px;
  }

  .destructive {
    color: var(--danger);
  }

  button[aria-disabled="true"] {
    color: var(--text-closed);
    cursor: default;
  }

  hr {
    margin: 4px 2px;
    border: 0;
    border-top: 1px solid var(--line);
  }
</style>
