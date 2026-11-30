<script lang="ts">
  import { editedAddress, shownAddress } from "./display";

  let {
    url,
    copied = false,
    onnavigate,
    oncopy,
    onreload,
  }: {
    /** The address of the tab the sidebar's window shows; undefined without one. */
    url: string | undefined;
    /** Whether "Link copied" shows: a check on the copy button and a label under it (ARC-50). */
    copied?: boolean;
    /** Sends the typed text; resolves to whether the tab went there. */
    onnavigate: (text: string) => Promise<boolean>;
    oncopy: () => void;
    onreload: () => void;
  } = $props();

  /** The text the user is typing, while the field has focus. */
  let draft: string | undefined = $state();
  let field: HTMLInputElement;

  const value = $derived(draft ?? shownAddress(url));

  function edit() {
    draft = editedAddress(url);
    queueMicrotask(() => field?.select());
  }

  function stop() {
    draft = undefined;
  }

  async function keydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      stop();
      field.blur();
    } else if (event.key === "Enter" && draft !== undefined) {
      if (await onnavigate(draft)) {
        stop();
        field.blur();
      }
    }
  }
</script>

<div class="header">
  <input
    bind:this={field}
    class="address"
    type="text"
    aria-label="Address"
    placeholder="Enter an address"
    spellcheck="false"
    autocomplete="off"
    {value}
    onfocus={edit}
    onblur={stop}
    oninput={(event) => (draft = event.currentTarget.value)}
    onkeydown={keydown}
  />
  <button class="icon-button" class:done={copied} title="Copy link" disabled={url === undefined} onclick={oncopy}>
    {#if copied}
      <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
    {:else}
      <svg viewBox="0 0 16 16"
        ><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path
          d="M10.5 3.5v-.5a1 1 0 0 0-1-1H3.5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5"
        /></svg
      >
    {/if}
  </button>
  <button class="icon-button" title="Reload" disabled={url === undefined} onclick={onreload}>
    <svg viewBox="0 0 16 16"><path d="M13 8a5 5 0 1 1-1.5-3.55" /><path d="M12 2v3h-3" /></svg>
  </button>
  {#if copied}
    <div class="bubble" role="status">Link copied</div>
  {/if}
</div>

<style>
  .header {
    position: relative;
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 8px 8px 6px;
  }

  .address {
    flex: 1;
    min-width: 0;
    height: 28px;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    background: var(--field);
    color: var(--text-muted);
    font: inherit;
    text-overflow: ellipsis;
  }

  .address::placeholder {
    color: var(--text-closed);
  }

  /* Link copied (frame 6): the check in the accent colour, a dark label under it. */
  .icon-button.done {
    color: var(--accent);
  }

  .bubble {
    position: absolute;
    top: 38px;
    right: 30px;
    padding: 4px 8px;
    border-radius: 6px;
    background: var(--text);
    color: var(--bg);
    font-size: 12px;
    white-space: nowrap;
    box-shadow: var(--shadow);
  }

  .address:focus {
    color: var(--text);
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
</style>
