<script lang="ts">
  // A confirmation (ARC-48, frame 3 of the mock-up approved in ARC-24): a
  // card over the sidebar, not a browser dialog, with a heading, its lines, an
  // optional red line for what is lost for good, Cancel and a red button.
  // Cancel takes the focus, so a stray Enter deletes nothing.
  import { onMount } from "svelte";

  let {
    heading,
    lines,
    warning,
    confirm,
    onconfirm,
    oncancel,
  }: {
    heading: string;
    lines: string[];
    /** A last line in red, when something is lost for good. */
    warning?: string;
    /** The red button's words. */
    confirm: string;
    onconfirm: () => void;
    oncancel: () => void;
  } = $props();

  const id = $props.id();
  let cancel: HTMLButtonElement | undefined = $state();

  onMount(() => cancel?.focus());

  function keydown(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    event.preventDefault();
    oncancel();
  }
</script>

<div class="scrim">
  <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="{id}-heading" tabindex="-1" onkeydown={keydown}>
    <h2 id="{id}-heading">{heading}</h2>
    {#each lines as line (line)}
      <p>{line}</p>
    {/each}
    {#if warning}
      <p class="warning">{warning}</p>
    {/if}
    <div class="buttons">
      <button class="button" bind:this={cancel} onclick={oncancel}>Cancel</button>
      <button class="button danger" onclick={onconfirm}>{confirm}</button>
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
    padding: 72px 10px 0;
    background: var(--scrim);
  }

  .dialog {
    width: 100%;
    padding: 14px;
    border-radius: 8px;
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  h2 {
    margin: 0 0 8px;
    font-size: 14px;
  }

  p {
    margin: 0 0 8px;
    color: var(--text-muted);
  }

  .warning {
    color: var(--danger);
    font-weight: 600;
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

  .danger {
    background: var(--danger);
    color: var(--danger-text);
    font-weight: 600;
  }
</style>
