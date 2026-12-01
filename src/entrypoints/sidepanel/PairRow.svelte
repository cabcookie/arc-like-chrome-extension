<script lang="ts">
  // A pinned split pair's row (ARC-96, frames 34 and 35 and choices 40, 41
  // and 44 of the mock-up approved in ARC-88): both pages' favicons side by
  // side in one frame, then the pair's name. Its states are a pinned tab's:
  // open with the dot while one page's tab is open, closed in grey, and
  // drifted, in italics with the drift arrow, while either page has moved
  // away. A click or Enter shows both pages side by side.
  import type { PinnedEntry, PinnedFolder } from "../../core/pinned/tree";
  import type { Dragging } from "./dragging.svelte";
  import Favicon from "./Favicon.svelte";
  import type { TreeKeys } from "./tree-keys.svelte";
  import type { TreeActions } from "./TreeNode.svelte";

  let {
    pair,
    activeTabId,
    actions,
    dragging,
    keys,
  }: {
    /** The pair's folder, with its `pair` field and its two pages. */
    pair: PinnedFolder & { pair: { name: string } };
    activeTabId: number | undefined;
    actions: TreeActions;
    dragging: Dragging;
    keys: TreeKeys;
  } = $props();

  const pages = $derived(pair.children.filter((child): child is PinnedEntry => child.kind === "entry"));
  const open = $derived(pages.some((page) => page.open));
  const drifted = $derived(pages.some((page) => page.drifted));
  const active = $derived(activeTabId !== undefined && pages.some((page) => page.open && page.tabId === activeTabId));
  const drop = $derived(dragging.placeOn(pair.id));

  const show = () => actions.openPair(pair.id);

  function keydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) return;
    keys.keydown(pair.id, event);
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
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
    draggable="true"
    onclick={show}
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
    <span class="title">{pair.pair.name}</span>
    {#if drifted}
      <span class="drift-marker" title="Moved away from the pinned page">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4v3.5a2 2 0 0 0 2 2h7" /><path d="M9.5 7l2.5 2.5L9.5 12" /></svg>
      </span>
    {/if}
    {#if open}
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
