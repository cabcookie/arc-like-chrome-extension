<script lang="ts">
  // The extension's new tab page (ARC-95, choice 29, frame 30): the command
  // bar alone on an empty page in the sidebar's colours. While the command
  // bar is off the page stays empty, as Firefox's own new tab page looks, and
  // Firefox's address bar keeps the keyboard. Esc closes the tab, or empties
  // the bar when the tab is the only one its window shows; a result the bar
  // opens loads in this tab or closes it, as the core decides.
  import { onMount } from "svelte";
  import CommandBar from "../../command-bar/CommandBar.svelte";
  import type { NewTabChannel } from "../../command-bar/channel";

  let { channel, mac }: { channel: NewTabChannel; mac: boolean } = $props();

  let on = $state(false);
  /** Counts the times Esc left the tab open: each time the bar starts afresh, empty. */
  let emptied = $state(0);

  onMount(() => {
    channel.barState().then(
      (answer) => (on = answer.on),
      (error: unknown) => console.error("Browse-like-with-Arc: the new tab page could not reach the core", error),
    );
  });

  async function onclose() {
    try {
      if (!(await channel.closeTab())) emptied++;
    } catch (error) {
      console.error("Browse-like-with-Arc: the new tab page could not close its tab", error);
    }
  }
</script>

{#if on}
  <main class="new-tab-page">
    {#key emptied}
      <CommandBar {channel} {mac} {onclose} onopen={() => {}} />
    {/key}
  </main>
{/if}

<style>
  /* After docs/design/sidebar.html's frame 30: the bar's 640 px card, a little
     lower than over a page, without the scrim. */
  .new-tab-page {
    display: flex;
    justify-content: center;
    padding: 18vh 16px 0;
  }

  .new-tab-page > :global(.bar) {
    width: 640px;
    max-width: 100%;
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.18);
  }
</style>
