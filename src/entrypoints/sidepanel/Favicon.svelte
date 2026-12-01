<script lang="ts">
  import { shownFavicon } from "./display";

  let { url, title }: { url: string | undefined; title: string } = $props();

  /** The image that failed to load, which then shows as the letter (ARC-103). */
  let failed = $state<string>();

  const src = $derived(shownFavicon(url));
  const letter = $derived(title.trim().charAt(0).toUpperCase());
</script>

{#if src && src !== failed}
  <img class="favicon" {src} alt="" onerror={() => (failed = src)} />
{:else}
  <span class="favicon letter" aria-hidden="true">{letter}</span>
{/if}

<style>
  .favicon {
    width: 16px;
    height: 16px;
    flex: none;
    border-radius: 4px;
  }

  .letter {
    display: grid;
    place-items: center;
    background: var(--favicon);
    color: #ffffff;
    font-size: 10px;
    font-weight: 700;
  }
</style>
