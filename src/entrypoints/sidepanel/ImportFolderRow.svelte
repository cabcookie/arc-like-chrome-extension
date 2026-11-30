<script lang="ts">
  // One folder in the import card's list (ARC-59, frame 15), with the folders
  // inside it while it is expanded. A click on the row chooses the folder; a
  // click on the chevron, → and ← expand and collapse it, as in the pinned tabs.
  import type { ImportFolder } from "../../core/pinned/import";
  import { bookmarkCount } from "./import-words";
  import ImportFolderRow from "./ImportFolderRow.svelte";

  let {
    folder,
    chosen,
    expanded,
    onchoose,
    ontoggle,
  }: {
    folder: ImportFolder;
    /** The chosen folder's id, if any. */
    chosen: string | undefined;
    expanded: ReadonlySet<string>;
    onchoose: (folderId: string) => void;
    ontoggle: (folderId: string, open: boolean) => void;
  } = $props();

  const parent = $derived(folder.children.length > 0);
  const open = $derived(parent && expanded.has(folder.id));

  function keydown(event: KeyboardEvent): void {
    if (!parent || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return;
    event.preventDefault();
    ontoggle(folder.id, event.key === "ArrowRight");
  }

  function toggle(event: MouseEvent): void {
    event.stopPropagation();
    ontoggle(folder.id, !open);
  }
</script>

<li role="treeitem" aria-selected={folder.id === chosen ? "true" : "false"} aria-expanded={parent ? open : undefined}>
  <div
    class="row"
    class:active={folder.id === chosen}
    role="presentation"
    tabindex="-1"
    onclick={(event) => {
      event.currentTarget.focus();
      onchoose(folder.id);
    }}
    onkeydown={keydown}
  >
    <span class="chevron" class:hidden={!parent} aria-hidden="true" role="presentation" onclick={toggle}
      ><svg viewBox="0 0 12 12">
        {#if open}<path d="M3 4.5l3 3 3-3" />{:else}<path d="M4.5 3l3 3-3 3" />{/if}
      </svg></span
    >
    <span class="title">{folder.title}</span>
    <span class="hint">{bookmarkCount(folder.count)}</span>
  </div>
  {#if open}
    <ul role="group">
      {#each folder.children as child (child.id)}
        <ImportFolderRow folder={child} {chosen} {expanded} {onchoose} {ontoggle} />
      {/each}
    </ul>
  {/if}
</li>

<style>
  .row {
    height: 28px;
    gap: 5px;
    cursor: default;
  }

  .row:focus {
    outline: none;
  }

  .hint {
    flex: none;
  }

  .chevron {
    flex: none;
    display: grid;
  }

  .chevron svg {
    width: 12px;
    height: 12px;
  }

  .chevron.hidden {
    visibility: hidden;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0 0 0 12px;
  }
</style>
