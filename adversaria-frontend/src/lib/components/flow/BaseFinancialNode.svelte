<script lang="ts">
  import { Handle, Position } from '@xyflow/svelte';
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    selected?: boolean;
    accentBorder?: boolean;
    showTopHandle?: boolean;
    showBottomHandle?: boolean;
    children: Snippet;
  }

  let {
    title,
    selected = false,
    accentBorder = false,
    showTopHandle = true,
    showBottomHandle = true,
    children,
  }: Props = $props();
</script>

<div
  class="flow-node"
  class:selected={selected || accentBorder}
>
  {#if showTopHandle}
    <Handle type="target" position={Position.Top} class="node-handle" />
  {/if}

  <div class="node-header">{title}</div>
  <div class="node-body">
    {@render children()}
  </div>

  {#if showBottomHandle}
    <Handle type="source" position={Position.Bottom} class="node-handle" />
  {/if}
</div>

<style>
  .flow-node {
    min-width: 195px;
    max-width: 250px;
    padding: 12px 16px;
    border-radius: 12px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    color: var(--text-primary);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    word-break: break-word;
  }

  .flow-node.selected {
    border-color: var(--accent-primary);
    box-shadow: 0 0 0 1px var(--accent-primary);
  }

  .node-header {
    font-size: 15px;
    font-weight: 700;
    text-align: center;
    margin-bottom: 8px;
  }

  .node-body {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
    line-height: 1.35;
    text-align: center;
    color: var(--text-primary);
  }

  :global(.node-handle) {
    width: 8px;
    height: 8px;
    background: var(--text-primary);
    border: 1px solid var(--bg-surface);
  }
</style>