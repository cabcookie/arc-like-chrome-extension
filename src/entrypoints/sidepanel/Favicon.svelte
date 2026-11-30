<script lang="ts">
  import { shownFavicon } from "./display";

  let { url, title }: { url: string | undefined; title: string } = $props();

  const src = $derived(shownFavicon(url));
  const letter = $derived(title.trim().charAt(0).toUpperCase());
</script>

{#if src}
  <img class="favicon" {src} alt="" />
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
