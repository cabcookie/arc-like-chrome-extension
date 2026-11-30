<script lang="ts">
  // The row of a folder that is still being named (ARC-48, frame 8): a closed
  // folder with the name field where its title goes.
  import type { FolderEditing } from "./folder-editing.svelte";
  import NameField from "./NameField.svelte";

  let { editing }: { editing: FolderEditing } = $props();
</script>

<li class="folder new-folder" role="treeitem" aria-expanded="false" aria-selected="false">
  <div class="row">
    <svg class="chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 3l3 3-3 3" /></svg>
    <svg class="folder-icon" viewBox="0 0 16 16" aria-hidden="true"
      ><path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" /></svg
    >
    <NameField value="" onsubmit={(name) => editing.name(name)} oncancel={() => editing.cancelNaming()} />
  </div>
</li>
