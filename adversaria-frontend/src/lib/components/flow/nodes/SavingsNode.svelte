<script lang="ts">
  import type { Node, NodeProps } from '@xyflow/svelte';
  import BaseFinancialNode from '../BaseFinancialNode.svelte';
  import type { FinancialNodeData } from '#lib/types/graph.ts';

  let { data, selected }: NodeProps<Node<FinancialNodeData>> = $props();

  const isDeposit = $derived(
    data.savingsKind === 'deposit' ||
      (data.savingsKind === undefined && Boolean(data.termMonths && data.termMonths > 0)),
  );
  const typeLabel = $derived(isDeposit ? 'вклад' : 'счёт');
</script>

<BaseFinancialNode title={data.title || 'Накопления'} {selected}>
  <div>Тип: {typeLabel}</div>
  <div>Размер: {data.amount.toLocaleString('ru-RU')} рублей</div>
  {#if data.interestRatePercent !== undefined}
    <div>Ставка: {data.interestRatePercent}%</div>
  {/if}
  {#if isDeposit && data.termMonths}
    <div>Период: {data.termMonths} мес.</div>
  {/if}
</BaseFinancialNode>
