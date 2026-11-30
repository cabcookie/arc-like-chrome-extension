<script lang="ts">
  // Naming a folder in place (ARC-48, frames 8 and 9 of the mock-up approved
  // in ARC-35), or a pinned tab (ARC-72, frame 19 approved in ARC-70): a
  // field in the row with an accent ring. Enter keeps the name; Esc, an empty
  // name or leaving the field cancels.
  import { onMount } from "svelte";

  let {
    value,
    label = "Folder name",
    placeholder = label,
    onsubmit,
    oncancel,
  }: {
    /** The old name, selected, for a rename; empty for a new folder. */
    value: string;
    /** The field's screen-reader label. */
    label?: string;
    /** The empty field's grey text: the label for a folder, none for a pinned tab. */
    placeholder?: string;
    onsubmit: (name: string) => void;
    oncancel: () => void;
  } = $props();

  let input: HTMLInputElement | undefined = $state();
  let done = false;

  function finish(name: string | undefined): void {
    if (done) return;
    done = true;
    if (name) onsubmit(name);
    else oncancel();
  }

  function keydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(input?.value.trim());
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(undefined);
    }
  }

  onMount(() => {
    input?.focus();
    input?.select();
  });
</script>

<input
  class="inline-field"
  type="text"
  aria-label={label}
  {placeholder}
  {value}
  bind:this={input}
  onkeydown={keydown}
  onblur={() => finish(undefined)}
  onclick={(event) => event.stopPropagation()}
/>

<style>
  .inline-field {
    flex: 1;
    min-width: 0;
    height: 24px;
    padding: 0 6px;
    border: 0;
    border-radius: 4px;
    background: var(--surface);
    box-shadow: 0 0 0 2px var(--accent);
    color: inherit;
    font: inherit;
    outline: none;
  }

  .inline-field::placeholder {
    color: var(--text-closed);
  }

  .inline-field::selection {
    background: var(--accent);
    color: var(--bg);
  }
</style>
