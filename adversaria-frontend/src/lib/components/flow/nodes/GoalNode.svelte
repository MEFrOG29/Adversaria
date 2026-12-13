<script lang="ts">
  import type { NodeProps } from '@xyflow/svelte';
  import BaseFinancialNode from '../BaseFinancialNode.svelte';
  import type { FinancialNodeData } from '#lib/types/graph.ts';

  let { data, selected }: NodeProps = $props();
  const d = $derived(data as FinancialNodeData);
</script>

<BaseFinancialNode title={d.title || 'Цель'} {selected} showBottomHandle={false}>
  <div>Стоимость: {d.amount.toLocaleString('ru-RU')} рублей</div>
</BaseFinancialNode>