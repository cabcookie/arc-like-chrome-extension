<script lang="ts">
  // Editing a pinned tab (ARC-72, frames 21 and 22 and choice 22 of the
  // mock-up approved in ARC-70), or a pinned split pair (ARC-96, frame 38 and
  // choice 45 approved in ARC-88): a card over the sidebar, like Edit Space,
  // with the name and one address per page. An address must be http or
  // https, and one without a scheme gets https://; anything else turns the
  // field red, with a line that says what is wanted, and Save stays grey. An
  // address the user did not touch, such as an about: page pinned with ⌘D,
  // stays as it is. Enter does the same as Save; Esc or Cancel keeps
  // everything as it was; an empty name saves nothing.
  import { onMount } from "svelte";
  import { pinnedAddress } from "../../core/pinned/entry-address";

  let {
    heading = "Edit pinned tab",
    name,
    addresses,
    onsave,
    oncancel,
  }: {
    heading?: string;
    /** The bookmark's or the pair's name. */
    name: string;
    /** Each page's address field: its label and the bookmark's URL. */
    addresses: { label: string; url: string }[];
    /** The new name, and each new address, or undefined where the user changed none. */
    onsave: (name: string, urls: (string | undefined)[]) => void;
    oncancel: () => void;
  } = $props();

  const id = $props.id();
  let input: HTMLInputElement | undefined = $state();
  // The card's own passing state while the user types, by field.
  let typed: (string | undefined)[] = $state([]);
  const fields = $derived(
    addresses.map(({ label, url }, i) => {
      const address = typed[i] ?? url;
      const edited = address !== url;
      return { label, address, edited, valid: !edited || pinnedAddress(address) !== undefined };
    }),
  );
  const valid = $derived(fields.every((field) => field.valid));

  onMount(() => {
    input?.focus();
    input?.select();
  });

  function save(): void {
    const title = input?.value.trim();
    if (!title || !valid) return;
    onsave(
      title,
      fields.map((field) => (field.edited ? pinnedAddress(field.address) : undefined)),
    );
  }

  function keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      oncancel();
    } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      save();
    }
  }
</script>

<div class="scrim">
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="{id}-heading" tabindex="-1" onkeydown={keydown}>
    <h2 id="{id}-heading">{heading}</h2>
    <label class="field-label" for="{id}-name">Name</label>
    <input class="field" id="{id}-name" type="text" aria-label="Name" value={name} bind:this={input} />
    {#each fields as field, i (i)}
      <label class="field-label" for="{id}-address-{i}">{field.label}</label>
      <input
        class="field"
        class:invalid={!field.valid}
        id="{id}-address-{i}"
        type="text"
        aria-label={field.label}
        aria-invalid={field.valid ? undefined : "true"}
        aria-describedby={field.valid ? undefined : `${id}-error-${i}`}
        spellcheck="false"
        value={field.address}
        oninput={(event) => (typed[i] = event.currentTarget.value)}
      />
      {#if !field.valid}
        <p class="field-error" id="{id}-error-{i}">Enter a web address, starting with https:// or http://</p>
      {/if}
    {/each}
    <div class="buttons">
      <button class="button" onclick={oncancel}>Cancel</button>
      <button class="button primary" aria-disabled={valid ? undefined : "true"} onclick={save}>Save</button>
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

  .field-label {
    display: block;
    margin: 0 0 4px;
    font-weight: 600;
    font-size: 12px;
    color: var(--text-muted);
  }

  .field {
    width: 100%;
    height: 28px;
    margin: 0 0 12px;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    background: var(--field);
    color: inherit;
    font: inherit;
    outline: none;
  }

  .field:focus {
    box-shadow: 0 0 0 2px var(--accent);
  }

  .field.invalid {
    margin-bottom: 4px;
    box-shadow: 0 0 0 2px var(--danger);
  }

  .field-error {
    margin: 0 0 12px;
    color: var(--danger);
    font-size: 12px;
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

  .primary[aria-disabled="true"] {
    opacity: 0.45;
    cursor: default;
  }
</style>
