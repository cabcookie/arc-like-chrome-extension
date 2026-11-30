<script lang="ts">
  // Importing a bookmark folder into a Space (ARC-59, frame 15 of the mock-up
  // approved in ARC-55): a card like New Space, with the bookmark folders
  // outside "Spaces"; folders expand and collapse as in the pinned tabs, and
  // the chosen folder is highlighted. Import is grey until a folder is
  // chosen; Enter does the same as Import; Esc or Cancel closes the card.
  import { onMount } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import type { ImportFolder } from "../../core/pinned/import";
  import ImportFolderRow from "./ImportFolderRow.svelte";
  import { importLine } from "./import-words";

  let {
    space,
    folders,
    onimport,
    oncancel,
  }: {
    /** The name of the Space the copies go to. */
    space: string;
    folders: ImportFolder[];
    onimport: (folderId: string) => void;
    oncancel: () => void;
  } = $props();

  const id = $props.id();
  let dialog: HTMLElement | undefined = $state();
  // The card's own passing state while the user picks.
  let chosen: string | undefined = $state();
  const expanded = new SvelteSet<string>();

  onMount(() => dialog?.focus());

  function run(): void {
    if (chosen !== undefined) onimport(chosen);
  }

  function toggle(folderId: string, open: boolean): void {
    if (open) expanded.add(folderId);
    else expanded.delete(folderId);
  }

  function keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      oncancel();
    } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      run();
    }
  }
</script>

<div class="scrim">
  <div
    class="dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="{id}-heading"
    tabindex="-1"
    bind:this={dialog}
    onkeydown={keydown}
  >
    <h2 id="{id}-heading">Import a bookmark folder</h2>
    <p>{importLine(space)}</p>
    <div class="picker" role="tree" aria-labelledby="{id}-heading">
      <ul>
        {#each folders as folder (folder.id)}
          <ImportFolderRow
            {folder}
            {chosen}
            {expanded}
            onchoose={(folderId) => (chosen = folderId)}
            ontoggle={toggle}
          />
        {/each}
      </ul>
    </div>
    <div class="buttons">
      <button class="button" onclick={oncancel}>Cancel</button>
      <button class="button primary" disabled={chosen === undefined} onclick={run}>Import</button>
    </div>
  </div>
</div>

<style>
  .scrim {
    position: absolute;
    inset: 0;
    z-index: 3;
    display: flex;
    align-items: flex-start;
    padding: 40px 10px 0;
    background: var(--scrim);
  }

  .dialog {
    width: 100%;
    padding: 14px;
    border-radius: 8px;
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .dialog:focus {
    outline: none;
  }

  h2 {
    margin: 0 0 8px;
    font-size: 14px;
  }

  p {
    margin: 0 0 8px;
    color: var(--text-muted);
  }

  .picker {
    max-height: 236px;
    overflow: auto;
    margin: 4px 0 0;
    padding: 2px;
    border: 1px solid var(--line);
    border-radius: 6px;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .buttons {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 12px;
  }

  .button {
    height: 28px;
    padding: 0 12px;
    border-radius: 6px;
    background: var(--field);
  }

  .primary {
    background: var(--accent);
    color: var(--accent-text);
    font-weight: 600;
  }

  .primary:disabled {
    background: var(--field);
    color: var(--text-closed);
    font-weight: 400;
  }
</style>
