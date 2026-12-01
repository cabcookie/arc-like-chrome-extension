<script lang="ts">
  // A pinned split pair's row (ARC-96, frames 34 and 35 and choices 40, 41
  // and 44 of the mock-up approved in ARC-88): both pages' favicons side by
  // side in one frame, then the pair's name. Its states are a pinned tab's:
  // open with the dot while one page's tab is open, closed in grey, and
  // drifted, in italics with the drift arrow, while either page has moved
  // away. A click or Enter shows both pages side by side.
  import { tick } from "svelte";
  import type { Dragging } from "./dragging.svelte";
  import Favicon from "./Favicon.svelte";
  import NameField from "./NameField.svelte";
  import type { PairEditing, ShownPair } from "./pair-editing.svelte";
  import type { TreeKeys } from "./tree-keys.svelte";
  import type { TreeActions } from "./TreeNode.svelte";

  let {
    pair,
    activeTabId,
    actions,
    dragging,
    pairs,
    keys,
  }: {
    pair: ShownPair;
    activeTabId: number | undefined;
    actions: TreeActions;
    dragging: Dragging;
    /** The pair's menu, its name in place and its card: every row of the tree shares them. */
    pairs: PairEditing;
    keys: TreeKeys;
  } = $props();

  const pages = $derived([pair.left, pair.right]);
  const renaming = $derived(pairs.renaming(pair.id));
  let item: HTMLElement | undefined = $state();
  const open = $derived(pages.some((page) => page.open));
  const drifted = $derived(pages.some((page) => page.drifted));
  const active = $derived(activeTabId !== undefined && pages.some((page) => page.open && page.tabId === activeTabId));
  const drop = $derived(dragging.placeOn(pair.id));

  const show = () => actions.openPair(pair.id);

  /** Once the field is gone, the row takes the focus back, unless the user put it elsewhere. */
  function named(finish: () => void): void {
    finish();
    void tick().then(() => {
      const focus = document.activeElement;
      if (!focus || focus === document.body) item?.focus();
    });
  }

  function keydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) return;
    keys.keydown(pair.id, event);
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      // The menu key or Shift+F10 opens the pair's menu under its row (choice 50).
      event.preventDefault();
      const box = item?.getBoundingClientRect();
      pairs.openMenu(pair, box?.left ?? 0, box?.bottom ?? 0);
      return;
    }
    if (event.key === "F2" && !event.shiftKey) {
      event.preventDefault();
      pairs.startRename(pair);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      show();
    }
  }

  /** Runs a row's button without the click reaching the row. */
  const only = (action: () => void) => (event: MouseEvent) => {
    event.stopPropagation();
    action();
  };
</script>

<li
  class="entry pair"
  class:open={open && !drifted}
  class:closed={!open}
  class:drifted
  data-id={pair.id}
  role="treeitem"
  aria-selected={active}
  bind:this={item}
  tabindex={keys.tabIndex(pair.id)}
  onfocus={() => keys.focused(pair.id)}
  onkeydown={keydown}
>
  <div
    class="row"
    class:active
    class:drop-before={drop === "before"}
    class:drop-after={drop === "after"}
    role="presentation"
    draggable={renaming === undefined}
    onclick={() => renaming === undefined && show()}
    ondblclick={() => pairs.startRename(pair)}
    oncontextmenu={(event) => {
      event.preventDefault();
      event.stopPropagation();
      pairs.openMenu(pair, event.clientX, event.clientY);
    }}
    ondragstart={(event) => dragging.start(pair.id, event)}
    ondragover={(event) => dragging.over(pair.id, { kind: "entry", expanded: false }, event)}
    ondragleave={(event) => dragging.leave(pair.id, event)}
    ondrop={(event) => dragging.drop(pair.id, event)}
    ondragend={() => dragging.end()}
  >
    <span class="pair-favicons" title="Split pair">
      {#each pages as page (page.id)}<Favicon url={page.favIconUrl} title={page.title} />{/each}
    </span>
    {#if open}<span class="open-dot"></span>{/if}
    {#if renaming !== undefined}
      <NameField
        value={renaming}
        label="Pinned tab name"
        placeholder=""
        onsubmit={(name) => named(() => pairs.name(name))}
        oncancel={() => named(() => pairs.cancelNaming())}
      />
    {:else}
      <span class="title">{pair.name}</span>
    {/if}
    {#if drifted && renaming === undefined}
      <span class="drift-marker" title="Moved away from the pinned page">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4v3.5a2 2 0 0 0 2 2h7" /><path d="M9.5 7l2.5 2.5L9.5 12" /></svg>
      </span>
    {/if}
    {#if open && renaming === undefined}
      <span class="actions">
        {#if drifted}
          <button
            class="icon-button"
            title="Back to the pinned pages"
            onclick={only(() => pages.filter((page) => page.drifted).forEach((page) => actions.takeBack(page.id)))}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4L3 7l3 3" /><path d="M3 7h6.5a3.5 3.5 0 0 1 0 7H8" /></svg>
          </button>
        {/if}
        <button
          class="icon-button hover-only"
          title="Close split pair"
          onclick={only(() => pages.filter((page) => page.open).forEach((page) => actions.closeTab(page.id)))}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
        </button>
      </span>
    {/if}
  </div>
</li>
