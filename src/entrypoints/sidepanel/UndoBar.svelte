<script lang="ts">
  // The undo bar (ARC-46, frame 5 of the mock-up approved in ARC-24; frame 16
  // for an import, ARC-59): a dark bar above the Space icons that says what
  // happened and offers "Undo" until the core's undo ends.
  let { text, onundo }: { text: string; onundo: () => void } = $props();
</script>

<div class="toast" role="status"><span>{text}</span><button onclick={onundo}>Undo</button></div>

<style>
  .toast {
    position: absolute;
    inset-inline: 8px;
    bottom: 52px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 8px;
    background: var(--text);
    color: var(--bg);
    box-shadow: var(--shadow);
  }

  span {
    flex: 1;
  }

  button {
    color: inherit;
    font-weight: 600;
    text-decoration: underline;
  }
</style>
