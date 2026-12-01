<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import type { SidebarChannel, SidebarReport, SidebarRequest } from "../../core/sidebar/channel";
  import type { SidebarState } from "../../core/sidebar/state";
  import { Dragging } from "./dragging.svelte";
  import EntryCard from "./EntryCard.svelte";
  import { EntryEditing } from "./entry-editing.svelte";
  import ConfirmCard from "./ConfirmCard.svelte";
  import { FolderEditing } from "./folder-editing.svelte";
  import { FolderImport } from "./folder-import.svelte";
  import { deleteFolderWords } from "./folder-words";
  import Header from "./Header.svelte";
  import ImportCard from "./ImportCard.svelte";
  import { importedWords } from "./import-words";
  import { LinkCopied } from "./link-copied.svelte";
  import Menu from "./Menu.svelte";
  import NewFolderRow from "./NewFolderRow.svelte";
  import { PairEditing } from "./pair-editing.svelte";
  import { reuseUnchanged } from "./reuse";
  import { screenArea } from "./screen-area";
  import SpaceCard from "./SpaceCard.svelte";
  import { SpaceDragging } from "./space-dragging.svelte";
  import { TabMenu } from "./tab-menu.svelte";
  import { SpaceEditing } from "./space-editing.svelte";
  import SpaceIcons from "./SpaceIcons.svelte";
  import { deleteSpaceWords } from "./space-words";
  import TemporaryTabs from "./TemporaryTabs.svelte";
  import { TreeKeys } from "./tree-keys.svelte";
  import TreeNode, { type TreeActions } from "./TreeNode.svelte";
  import UndoBar from "./UndoBar.svelte";

  // The sidebar keeps no state of its own (GENESIS.md, architecture): it shows
  // the state the core sends and sends the user's actions back.
  let { channel, mac }: { channel: SidebarChannel; mac: boolean } = $props();

  // Raw: the state is replaced whole, never changed in place, and its unchanged
  // parts keep their objects (reuse.ts), so only what changed is redrawn.
  let current: SidebarState | undefined = $state.raw();
  let windowId: number | undefined = $state();
  // The last unpin or import, while it can be undone: the bar's text, the
  // undo's end, and the request that undoes it. A new one replaces it.
  type Undo = { text: string; until: number; request: SidebarRequest };
  let undo: Undo | undefined = $state.raw();
  let undoTimer: ReturnType<typeof setTimeout> | undefined;

  function showUndo(next: Undo | undefined): void {
    clearTimeout(undoTimer);
    const left = next ? next.until - Date.now() : 0;
    undo = left > 0 ? next : undefined;
    if (undo) undoTimer = setTimeout(() => showUndo(undefined), left);
  }

  const linkCopied = new LinkCopied();

  // A pin shows nothing; a copied link shows "Link copied" (ARC-50).
  function onReport(report: SidebarReport): void {
    if (report.type === "unpinned") {
      showUndo({ text: "Unpinned", until: report.undoUntil, request: { type: "undoUnpin", entryId: report.entryId } });
    }
    else if (report.type === "linkCopied") linkCopied.show();
  }

  onMount(() => {
    channel.onReport(onReport);
    channel.onState((next) => {
      current = reuseUnchanged(current, next);
      void tick().then(() => keys.treeShown());
    });
    void channel.windowId().then((id) => (windowId = id));
  });

  const activeTab = $derived(current?.activeTabs.find((tab) => tab.windowId === windowId));
  const activeSpace = $derived(current?.spaces.find((space) => space.id === current?.activeSpaceId));
  const collapsed = $derived(new Set(current?.collapsed));

  function send(request: SidebarRequest): Promise<unknown> {
    return channel.send(request).catch((error: unknown) => {
      console.warn("Browse-like-with-Arc: the core refused an action", request, error);
    });
  }

  onDestroy(() => {
    clearTimeout(undoTimer);
    linkCopied.stop();
  });

  function runUndo(): void {
    if (undo) void send(undo.request);
    showUndo(undefined);
  }

  const actions: TreeActions = {
    open: (entryId) => void send({ type: "openEntry", entryId }),
    closeTab: (entryId) => void send({ type: "closeEntryTab", entryId }),
    takeBack: (entryId) => void send({ type: "takeBackEntry", entryId }),
    setFolderOpen: (folderId, open) => void send({ type: "setFolderOpen", folderId, open }),
    openPair: (pairId) => void send({ type: "openSplitPair", pairId, area: screenArea() }),
  };

  // A drop sends the move or the pin to the core; the tree the core sends back
  // shows it. A folder that takes a temporary tab opens to show it (frame 24).
  const dragging = new Dragging(
    () => current?.pinned,
    (request) => {
      void send(request);
      if (request.type === "pinTab" && collapsed.has(request.parentId)) {
        void send({ type: "setFolderOpen", folderId: request.parentId, open: true });
      }
    },
  );

  // The folder menu, naming a folder in place, and the delete confirmation.
  const editing = new FolderEditing(
    () => current?.pinned,
    (folderId) => collapsed.has(folderId),
    (request) => void send(request),
  );

  /** Whether a window of a split pair shows the tab: its menu then offers Pin split pair (ARC-96, choice 42). */
  function inPair(tabId: number): boolean {
    const pairWindows = current?.pairWindows ?? [];
    return current?.activeTabs.some((tab) => tab.tabId === tabId && pairWindows.includes(tab.windowId)) ?? false;
  }

  // A pinned tab's menu, its name in place, and the Edit pinned tab card (ARC-72).
  const entries = new EntryEditing((request) => void send(request), (tabId) => inPair(tabId));

  // A pinned split pair's menu, its name in place, and the Edit split pair card (ARC-96).
  const pairs = new PairEditing((request) => void send(request));

  // A temporary tab's menu: Pin tab (ARC-73).
  const tabMenu = new TabMenu((request) => void send(request), (tabId) => inPair(tabId));

  // The keyboard in the pinned tabs: the focused row, ↑ ↓ → ←, and moves with ⌥.
  let tree: HTMLElement | undefined = $state();
  const keys = new TreeKeys(
    () => current?.pinned,
    () => collapsed,
    (request) => void send(request),
    (id) => {
      const item = tree?.querySelector<HTMLElement>(`[role="treeitem"][data-id=${JSON.stringify(id)}]`);
      item?.focus();
      return item != null;
    },
  );

  // The import card (ARC-59); a finished import offers its undo.
  const folderImport = new FolderImport(send, ({ importId, count, undoUntil }) =>
    showUndo({ text: importedWords(count), until: undoUntil, request: { type: "undoImport", importId } }),
  );

  // The Space menu, the New Space and Edit Space card, the import card, and the delete confirmation.
  const spaceEditing = new SpaceEditing(
    () => current?.spaces ?? [],
    send,
    (space) => void folderImport.start(space),
  );

  // A dropped dot sends the move to the core; the order the core sends back shows it.
  const spaceDragging = new SpaceDragging(
    () => current?.spaces.map((space) => space.id) ?? [],
    (spaceId, index) => void send({ type: "moveSpace", spaceId, index }),
  );

  const root = $derived(current?.pinned.id ?? "");
  const newAtTop = $derived(editing.newIn(root));

  /** A right-click in the pinned tabs, not on a folder: a new folder at the top. */
  function pinnedMenu(event: MouseEvent): void {
    event.preventDefault();
    editing.openMenu(undefined, event.clientX, event.clientY);
  }

  async function copy(url: string): Promise<void> {
    try {
      await channel.copy(url);
      linkCopied.show();
    } catch (error) {
      console.warn("Browse-like-with-Arc: the clipboard refused the copy", error);
    }
  }

  async function navigate(text: string): Promise<boolean> {
    if (!activeTab) return false;
    return (await send({ type: "navigateTab", tabId: activeTab.tabId, text })) === true;
  }
</script>

{#if current}
  <div class="sidebar">
    <Header
      url={activeTab?.url}
      onnavigate={navigate}
      copied={linkCopied.shown}
      oncopy={() => activeTab && void copy(activeTab.url)}
      onreload={() => activeTab && void send({ type: "reloadTab", tabId: activeTab.tabId })}
    />
    <div class="space-name">{activeSpace?.name}</div>
    <div class="lists">
      <div class="pinned" role="presentation" oncontextmenu={pinnedMenu}>
        {#if current.pinned.children.length === 0 && !newAtTop}
          <div
            class="empty-state"
            class:drop-into={dragging.atEnd()}
            role="presentation"
            ondragover={(event) => dragging.overEnd(event)}
            ondragleave={(event) => dragging.leave(root, event)}
            ondrop={(event) => dragging.drop(root, event)}
          >
            <h2>Nothing pinned yet</h2>
            <p>Press <kbd>{mac ? "⌘D" : "Ctrl+D"}</kbd> on a tab to pin it here. Pinned tabs stay when you close them.</p>
          </div>
        {:else}
          <ul class="tree" role="tree" aria-label="Pinned tabs" bind:this={tree}>
            {#each current.pinned.children as node (node.id)}
              <TreeNode {node} {collapsed} activeTabId={activeTab?.tabId} {actions} {dragging} {editing} {entries} {pairs} {keys} />
            {/each}
            {#if newAtTop}<NewFolderRow {editing} />{/if}
          </ul>
          <div
            class="tree-end"
            class:drop-before={dragging.atEnd()}
            role="presentation"
            ondragover={(event) => dragging.overEnd(event)}
            ondragleave={(event) => dragging.leave(root, event)}
            ondrop={(event) => dragging.drop(root, event)}
          ></div>
        {/if}
      </div>
      <span class="visually-hidden" role="status">{#key keys.announcement.count}{keys.announcement.words}{/key}</span>
      <div class="divider" role="separator"></div>
      <TemporaryTabs
        tabs={current.temporary}
        activeTabId={activeTab?.tabId}
        {mac}
        {dragging}
        onnew={() => void send({ type: "openTemporaryTab" })}
        onfocus={(tabId) => void send({ type: "focusTemporaryTab", tabId })}
        onclose={(tabId) => void send({ type: "closeTemporaryTab", tabId })}
        onmenu={(tab, x, y) => tabMenu.open(tab, x, y)}
      />
    </div>
    {#if editing.menu}
      <Menu items={editing.items()} x={editing.menu.x} y={editing.menu.y} label="Folder actions" onclose={() => editing.closeMenu()} />
    {/if}
    {#if entries.menu}
      <Menu items={entries.items()} x={entries.menu.x} y={entries.menu.y} label={entries.menu.entry.title} onclose={() => entries.closeMenu()} />
    {/if}
    {#if pairs.menu}
      <Menu items={pairs.items()} x={pairs.menu.x} y={pairs.menu.y} label={pairs.menu.pair.name} onclose={() => pairs.closeMenu()} />
    {/if}
    {#if tabMenu.menu}
      <Menu items={tabMenu.items()} x={tabMenu.menu.x} y={tabMenu.menu.y} label={tabMenu.menu.tab.title || tabMenu.menu.tab.url} onclose={() => tabMenu.close()} />
    {/if}
    {#if entries.card}
      <EntryCard
        name={entries.card.title}
        addresses={[{ label: "Address", url: entries.card.url }]}
        onsave={(name, [url]) => entries.save(name, url)}
        oncancel={() => entries.cancelCard()}
      />
    {/if}
    {#if pairs.card}
      <EntryCard
        heading="Edit split pair"
        name={pairs.card.name}
        addresses={[
          { label: "Left page", url: pairs.card.left.url },
          { label: "Right page", url: pairs.card.right.url },
        ]}
        onsave={(name, urls) => pairs.save(name, urls)}
        oncancel={() => pairs.cancelCard()}
      />
    {/if}
    {#if editing.confirming}
      {@const words = deleteFolderWords(editing.confirming)}
      <ConfirmCard
        heading={words.heading}
        lines={words.lines}
        confirm="Delete folder"
        onconfirm={() => editing.confirmDelete()}
        oncancel={() => editing.cancelDelete()}
      />
    {/if}
    {#if spaceEditing.menu}
      <Menu
        items={spaceEditing.items()}
        x={spaceEditing.menu.x}
        y={spaceEditing.menu.y}
        label={spaceEditing.menu.space.name}
        onclose={() => spaceEditing.closeMenu()}
      />
    {/if}
    {#if spaceEditing.card}
      {@const card = spaceEditing.card}
      <SpaceCard
        heading={card.kind === "new" ? "New Space" : "Edit Space"}
        confirm={card.kind === "new" ? "Create Space" : "Save"}
        name={card.kind === "edit" ? card.space.name : ""}
        color={card.color}
        onsave={(name, color) => spaceEditing.save(name, color)}
        oncancel={() => spaceEditing.cancelCard()}
      />
    {/if}
    {#if spaceEditing.confirming}
      {@const words = deleteSpaceWords(spaceEditing.confirming.space.name, spaceEditing.confirming.pinned)}
      <ConfirmCard
        heading={words.heading}
        lines={words.lines}
        warning={words.warning}
        confirm="Delete Space"
        onconfirm={() => spaceEditing.confirmDelete()}
        oncancel={() => spaceEditing.cancelDelete()}
      />
    {/if}
    {#if folderImport.card}
      {@const card = folderImport.card}
      <ImportCard
        space={card.space.name}
        folders={card.folders}
        onimport={(folderId) => void folderImport.run(folderId)}
        oncancel={() => folderImport.cancel()}
      />
    {/if}
    {#if undo}
      <UndoBar text={undo.text} onundo={runUndo} />
    {/if}
    <SpaceIcons
      spaces={current.spaces}
      activeSpaceId={current.activeSpaceId}
      creating={spaceEditing.card?.kind === "new"}
      dragging={spaceDragging}
      onswitch={(spaceId) => void send({ type: "switchSpace", spaceId })}
      onmenu={(space, x, y) => spaceEditing.openMenu(space, x, y)}
      onnew={() => spaceEditing.startNew()}
    />
  </div>
{/if}
