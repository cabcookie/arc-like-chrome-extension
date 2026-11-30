<script lang="ts">
  import type { TemporaryTab } from "../../core/tabs/temporary";
  import type { Dragging } from "./dragging.svelte";
  import Favicon from "./Favicon.svelte";

  let {
    tabs,
    activeTabId,
    mac,
    dragging,
    onnew,
    onfocus,
    onclose,
    onmenu,
  }: {
    tabs: TemporaryTab[];
    activeTabId: number | undefined;
    mac: boolean;
    dragging: Dragging;
    onnew: () => void;
    onfocus: (tabId: number) => void;
    onclose: (tabId: number) => void;
    /** Opens the temporary tab's menu (choice 25) at a point. */
    onmenu: (tab: TemporaryTab, x: number, y: number) => void;
  } = $props();

  function keydown(event: KeyboardEvent, tab: TemporaryTab) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      // The menu key or Shift+F10 opens the tab's menu under its row, as on a pinned tab.
      event.preventDefault();
      const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
      onmenu(tab, box.left, box.bottom);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onfocus(tab.id);
    }
  }
</script>

<button class="row new-tab" onclick={onnew}
  ><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" /></svg><span class="title">New tab</span><span
    class="hint">{mac ? "⌘T" : "Ctrl+T"}</span
  ></button
>
{#if tabs.length > 0}
  <ul class="tabs" aria-label="Temporary tabs">
    {#each tabs as tab (tab.id)}
      <li data-tab={tab.id}>
        <div
          class="row"
          class:active={tab.id === activeTabId}
          class:dragging={dragging.draggedTab === tab.id}
          role="button"
          tabindex="0"
          draggable="true"
          ondragstart={(event) => dragging.startTab(tab.id, event)}
          ondragend={() => dragging.end()}
          onclick={() => onfocus(tab.id)}
          onkeydown={(event) => keydown(event, tab)}
          oncontextmenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onmenu(tab, event.clientX, event.clientY);
          }}
        >
          <Favicon url={tab.favIconUrl} title={tab.title} />
          <span class="title">{tab.title || tab.url}</span>
          <span class="actions">
            <button
              class="icon-button hover-only"
              title="Close tab"
              onclick={(event) => {
                event.stopPropagation();
                onclose(tab.id);
              }}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
            </button>
          </span>
        </div>
      </li>
    {/each}
  </ul>
{/if}
