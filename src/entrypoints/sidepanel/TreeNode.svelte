<script module lang="ts">
  /** What a node asks the sidebar to do; the sidebar sends it on to the core. */
  export interface TreeActions {
    open(entryId: string): void;
    closeTab(entryId: string): void;
    takeBack(entryId: string): void;
    setFolderOpen(folderId: string, open: boolean): void;
    /** Shows a pinned split pair's two pages side by side (ARC-96). */
    openPair(pairId: string): void;
  }
</script>

<script lang="ts">
  import type { PinnedNode } from "../../core/pinned/tree";
  import { tick } from "svelte";
  import type { Dragging } from "./dragging.svelte";
  import type { EntryEditing } from "./entry-editing.svelte";
  import Favicon from "./Favicon.svelte";
  import type { FolderEditing } from "./folder-editing.svelte";
  import NameField from "./NameField.svelte";
  import NewFolderRow from "./NewFolderRow.svelte";
  import { shownPair, type PairEditing } from "./pair-editing.svelte";
  import PairRow from "./PairRow.svelte";
  import type { TreeKeys } from "./tree-keys.svelte";
  import TreeNode from "./TreeNode.svelte";

  let {
    node,
    collapsed,
    activeTabId,
    actions,
    dragging,
    editing,
    entries,
    pairs,
    keys,
  }: {
    node: PinnedNode;
    collapsed: ReadonlySet<string>;
    /** The tab the sidebar's window shows, highlighted wherever it is. */
    activeTabId: number | undefined;
    actions: TreeActions;
    /** The drag of a pinned row, if any: every row of the tree shares it. */
    dragging: Dragging;
    /** The folder menu, naming and delete: every row of the tree shares them. */
    editing: FolderEditing;
    /** Naming a pinned tab in place: every row of the tree shares it. */
    entries: EntryEditing;
    /** A pinned split pair's menu, name and card: every row of the tree shares them. */
    pairs: PairEditing;
    /** The keyboard's focus and moves: every row of the tree shares them. */
    keys: TreeKeys;
  } = $props();

  // A folder that gets a new folder shows it at once, before the core's state
  // says the folder is open.
  const expanded = $derived(node.kind === "folder" && (!collapsed.has(node.id) || editing.newIn(node.id)));
  const renaming = $derived(node.kind === "folder" ? editing.renaming(node.id) : entries.renaming(node.id));
  let item: HTMLElement | undefined = $state();

  /** Starts naming this row in place: a double-click or F2 (ARC-72, choice 20). */
  function rename(): void {
    if (node.kind === "folder") editing.startRename(node);
    else entries.startRename(node);
  }

  /** Once the field is gone, the row takes the focus back, unless the user put it elsewhere. */
  function named(finish: () => void): void {
    finish();
    void tick().then(() => {
      const focus = document.activeElement;
      if (!focus || focus === document.body) item?.focus();
    });
  }
  const drop = $derived(dragging.placeOn(node.id));

  /** A key on the tree item itself, not on one of its buttons, its name field or a row inside it. */
  function keydown(event: KeyboardEvent, action: () => void) {
    if (event.target !== event.currentTarget) return;
    keys.keydown(node.id, event);
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (node.kind === "entry" && (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey))) {
      // The menu key or Shift+F10 opens the pinned tab's menu under its row (choice 21).
      event.preventDefault();
      const box = event.currentTarget instanceof HTMLElement ? event.currentTarget.getBoundingClientRect() : undefined;
      entries.openMenu(node, box?.left ?? 0, box?.bottom ?? 0);
      return;
    }
    if (event.key === "F2" && !event.shiftKey) {
      event.preventDefault();
      rename();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
    }
  }

  /** Runs a row's button without the click reaching the row. */
  const only = (action: () => void) => (event: MouseEvent) => {
    event.stopPropagation();
    action();
  };
</script>

{#if node.kind === "folder" && shownPair(node)}
  <PairRow pair={shownPair(node)!} {activeTabId} {actions} {dragging} {pairs} {keys} />
{:else if node.kind === "folder"}
  {@const toggle = () => renaming === undefined && actions.setFolderOpen(node.id, !expanded)}
  {@const folder = node}
  <li
    class="folder"
    data-id={node.id}
    role="treeitem"
    aria-expanded={expanded}
    aria-selected="false"
    bind:this={item}
    tabindex={keys.tabIndex(node.id)}
    onfocus={() => keys.focused(node.id)}
    onkeydown={(event) => keydown(event, toggle)}
  >
    <div
      class="row"
      class:drop-before={drop === "before"}
      class:drop-after={drop === "after"}
      class:drop-into={drop === "into"}
      role="presentation"
      draggable={renaming === undefined}
      onclick={toggle}
      ondblclick={rename}
      oncontextmenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        editing.openMenu(folder, event.clientX, event.clientY);
      }}
      ondragstart={(event) => dragging.start(node.id, event)}
      ondragover={(event) => dragging.over(node.id, { kind: "folder", expanded }, event)}
      ondragleave={(event) => dragging.leave(node.id, event)}
      ondrop={(event) => dragging.drop(node.id, event)}
      ondragend={() => dragging.end()}
    >
      <svg class="chevron" viewBox="0 0 12 12" aria-hidden="true">
        {#if expanded}<path d="M3 4.5l3 3 3-3" />{:else}<path d="M4.5 3l3 3-3 3" />{/if}
      </svg>
      <svg class="folder-icon" viewBox="0 0 16 16" aria-hidden="true"
        ><path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" /></svg
      >
      {#if renaming === undefined}
        <span class="title">{node.title}</span>
        <span class="actions">
          <button
            class="icon-button hover-only"
            title="Folder actions"
            onclick={(event) => {
              event.stopPropagation();
              const box = event.currentTarget.getBoundingClientRect();
              editing.openMenu(folder, box.right, box.bottom);
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"
              ><circle cx="4" cy="8" r=".75" /><circle cx="8" cy="8" r=".75" /><circle cx="12" cy="8" r=".75" /></svg
            >
          </button>
        </span>
      {:else}
        <NameField
          value={renaming}
          onsubmit={(name) => named(() => editing.name(name))}
          oncancel={() => named(() => editing.cancelNaming())}
        />
      {/if}
    </div>
    {#if expanded}
      <ul role="group">
        {#each node.children as child (child.id)}
          <TreeNode node={child} {collapsed} {activeTabId} {actions} {dragging} {editing} {entries} {pairs} {keys} />
        {/each}
        {#if editing.newIn(node.id)}<NewFolderRow {editing} />{/if}
      </ul>
    {/if}
  </li>
{:else}
  {@const open = () => actions.open(node.id)}
  {@const active = node.open && node.tabId !== undefined && node.tabId === activeTabId}
  <li
    class="entry"
    class:open={node.open && !node.drifted}
    class:closed={!node.open}
    class:drifted={node.drifted}
    data-id={node.id}
    role="treeitem"
    aria-selected={active}
    bind:this={item}
    tabindex={keys.tabIndex(node.id)}
    onfocus={() => keys.focused(node.id)}
    onkeydown={(event) => keydown(event, open)}
  >
    <div
      class="row"
      class:active
      class:drop-before={drop === "before"}
      class:drop-after={drop === "after"}
      role="presentation"
      draggable={renaming === undefined}
      onclick={() => renaming === undefined && open()}
      ondblclick={rename}
      oncontextmenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (node.kind === "entry") entries.openMenu(node, event.clientX, event.clientY);
      }}
      ondragstart={(event) => dragging.start(node.id, event)}
      ondragover={(event) => dragging.over(node.id, { kind: "entry", expanded: false }, event)}
      ondragleave={(event) => dragging.leave(node.id, event)}
      ondrop={(event) => dragging.drop(node.id, event)}
      ondragend={() => dragging.end()}
    >
      <Favicon url={node.favIconUrl} title={node.title} />
      {#if node.open}<span class="open-dot"></span>{/if}
      {#if renaming !== undefined}
        <NameField
          value={renaming}
          label="Pinned tab name"
          placeholder=""
          onsubmit={(name) => named(() => entries.name(name))}
          oncancel={() => named(() => entries.cancelNaming())}
        />
      {:else}
        <span class="title">{node.drifted ? node.current?.title : node.title}</span>
      {/if}
      {#if node.drifted && renaming === undefined}
        <span class="drift-marker" title="Moved away from the pinned page">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4v3.5a2 2 0 0 0 2 2h7" /><path d="M9.5 7l2.5 2.5L9.5 12" /></svg>
        </span>
      {/if}
      {#if node.open && renaming === undefined}
        <span class="actions">
          {#if node.drifted}
            <button class="icon-button" title="Back to the pinned page" onclick={only(() => actions.takeBack(node.id))}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4L3 7l3 3" /><path d="M3 7h6.5a3.5 3.5 0 0 1 0 7H8" /></svg>
            </button>
          {/if}
          <button class="icon-button hover-only" title="Close tab" onclick={only(() => actions.closeTab(node.id))}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
          </button>
        </span>
      {/if}
    </div>
  </li>
{/if}
