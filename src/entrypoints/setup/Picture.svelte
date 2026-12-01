<script lang="ts">
  // Line drawings of Firefox's own window for each setup step (ARC-41): no
  // screenshots, no Arc art. They take the page's colours, so they work in
  // light and dark; the accent marks what the step is about.
  import type { StepId } from "./steps";

  let { id, label }: { id: StepId; label: string } = $props();

  /** Rows of a tab list, from the top of the window's content. */
  const rows = [0, 1, 2, 3, 4, 5];
</script>

<svg viewBox="0 0 320 200" role="img" aria-label={label} data-picture={id}>
  <!-- The window: frame, toolbar with the address bar. -->
  <rect class="frame" x="1" y="1" width="318" height="198" rx="8" />
  <line class="edge" x1="1" y1="32" x2="319" y2="32" />
  <rect class="field" x="92" y="10" width="176" height="14" rx="7" />

  {#if id === "vertical-tabs"}
    <rect class="mark" x="8" y="40" width="72" height="152" rx="4" />
    {#each rows as row (row)}
      <rect class="block" x="14" y={48 + row * 22} width="60" height="14" rx="3" />
    {/each}
    <rect class="block" x="88" y="40" width="224" height="152" rx="4" />
  {:else if id === "collapse-tabs"}
    <rect class="mark" x="8" y="8" width="18" height="18" rx="4" />
    <path class="line" d="M13 13 v8 M17 13 h5 M17 17 h5 M17 21 h5" />
    <rect class="edge-box" x="8" y="40" width="26" height="152" rx="4" />
    {#each rows as row (row)}
      <rect class="block" x="14" y={48 + row * 22} width="14" height="14" rx="3" />
    {/each}
    <path class="arrow" d="M78 116 h-34 m8 -8 l-8 8 l8 8" />
    <rect class="block" x="42" y="40" width="270" height="152" rx="4" />
  {:else if id === "show-sidebar"}
    <rect class="edge-box" x="8" y="40" width="26" height="152" rx="4" />
    {#each rows.slice(0, 3) as row (row)}
      <rect class="block" x="14" y={48 + row * 22} width="14" height="14" rx="3" />
    {/each}
    <rect class="mark" x="12" y="164" width="18" height="18" rx="4" />
    <rect class="mark" x="42" y="40" width="96" height="152" rx="4" />
    {#each rows as row (row)}
      <rect class="block" x="50" y={48 + row * 22} width={row < 3 ? 80 : 64} height="12" rx="3" />
    {/each}
    <rect class="block" x="146" y="40" width="166" height="152" rx="4" />
  {:else if id === "ctrl-tab"}
    <rect class="edge-box" x="8" y="40" width="26" height="152" rx="4" />
    {#each rows as row (row)}
      <rect class={row === 0 || row === 3 ? "mark" : "block"} x="14" y={48 + row * 22} width="14" height="14" rx="3" />
    {/each}
    <path class="arrow" d="M36 121 C 70 121, 70 55, 36 55 m8 -8 l-8 8 l8 8" />
    <rect class="block" x="88" y="56" width="200" height="12" rx="3" />
    <rect class="mark" x="88" y="84" width="14" height="14" rx="3" />
    <path class="tick" d="M91 91 l3 3 l6 -7" />
    <rect class="block" x="110" y="85" width="160" height="12" rx="3" />
    <rect class="block" x="88" y="112" width="180" height="12" rx="3" />
  {:else if id === "pinning"}
    <path class="mark star" d="M254 10.5 l1.9 3.9 4.3 .6 -3.1 3 .7 4.3 -3.8 -2 -3.8 2 .7 -4.3 -3.1 -3 4.3 -.6z" />
    <rect class="edge-box" x="150" y="36" width="160" height="120" rx="6" />
    <rect class="block" x="160" y="48" width="100" height="12" rx="3" />
    <rect class="field" x="160" y="68" width="140" height="14" rx="3" />
    <rect class="field" x="160" y="90" width="140" height="14" rx="3" />
    <rect class="mark" x="160" y="114" width="12" height="12" rx="3" />
    <rect class="block" x="178" y="115" width="80" height="10" rx="3" />
    <rect class="block" x="160" y="134" width="64" height="14" rx="4" />
    <rect class="block" x="232" y="134" width="68" height="14" rx="4" />
    <rect class="edge-box" x="8" y="40" width="26" height="152" rx="4" />
    <rect class="mark" x="42" y="40" width="96" height="40" rx="4" />
    <rect class="block" x="50" y="48" width="80" height="10" rx="3" />
    <rect class="block" x="50" y="64" width="64" height="10" rx="3" />
  {:else if id === "new-tab"}
    <rect class="mark" x="92" y="10" width="176" height="14" rx="7" />
    <rect class="edge-box" x="176" y="36" width="136" height="70" rx="6" />
    <rect class="block" x="186" y="48" width="96" height="10" rx="3" />
    <rect class="mark" x="186" y="80" width="56" height="16" rx="4" />
    <rect class="block" x="248" y="80" width="56" height="16" rx="4" />
    <rect class="edge-box" x="40" y="122" width="240" height="30" rx="6" />
    <rect class="block" x="52" y="131" width="12" height="12" rx="3" />
    <rect class="block" x="72" y="133" width="140" height="8" rx="3" />
  {:else if id === "one-channel"}
    {#each [0, 1, 2] as card (card)}
      <rect class={card === 0 ? "mark" : "edge-box"} x="40" y={48 + card * 48} width="240" height="36" rx="6" />
      <rect class="block" x="52" y={58 + card * 48} width="16" height="16" rx="3" />
      <rect class="block" x="78" y={62 + card * 48} width="120" height="8" rx="3" />
      <rect class={card === 0 ? "switch-on" : "edge-box"} x="240" y={60 + card * 48} width="28" height="12" rx="6" />
      <circle class="knob" cx={card === 0 ? 262 : 246} cy={66 + card * 48} r="4" />
    {/each}
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    max-width: 32rem;
    height: auto;
  }

  .frame {
    fill: var(--surface);
    stroke: var(--line);
    stroke-width: 2;
  }

  .edge,
  .line {
    stroke: var(--line);
    stroke-width: 2;
    fill: none;
  }

  .field,
  .edge-box {
    fill: none;
    stroke: var(--line);
    stroke-width: 1.5;
  }

  .block {
    fill: var(--line);
    opacity: 0.6;
  }

  .mark {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2.5;
  }

  .star {
    stroke-linejoin: round;
  }

  .arrow,
  .tick {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .switch-on {
    fill: var(--accent);
  }

  .knob {
    fill: var(--text);
  }
</style>
