<script lang="ts">
  import type { NodeProps } from '@xyflow/svelte';
  import BaseFinancialNode from '../BaseFinancialNode.svelte';
  import type { FinancialNodeData } from '#lib/types/graph.ts';

  let { data, selected }: NodeProps = $props();
  const d = $derived(data as FinancialNodeData);
</script>

<BaseFinancialNode title={d.title || 'Покупка'} {selected}>
  <div>Размер: {d.amount.toLocaleString('ru-RU')} рублей</div>
  {#if d.eventDate}
    <div>Дата: {d.eventDate}</div>
  {/if}
</BaseFinancialNode>