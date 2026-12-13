<script lang="ts">
  import type { NodeProps } from '@xyflow/svelte';
  import BaseFinancialNode from '../BaseFinancialNode.svelte';
  import type { FinancialNodeData } from '#lib/types/graph.ts';

  let { data, selected }: NodeProps = $props();
  const d = $derived(data as FinancialNodeData);
</script>

<BaseFinancialNode title={d.title || 'Кредит'} {selected}>
  <div>Размер: {d.amount.toLocaleString('ru-RU')} рублей</div>
  {#if d.interestRatePercent !== undefined}
    <div>Процент: {d.interestRatePercent}%</div>
  {/if}
  {#if d.startDate}
    <div>Начало выплат: {d.startDate}</div>
  {/if}
  {#if d.termMonths}
    <div>Срок: {d.termMonths} месяцев</div>
  {/if}
</BaseFinancialNode>