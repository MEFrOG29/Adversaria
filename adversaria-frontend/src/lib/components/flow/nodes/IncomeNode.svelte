<script lang="ts">
  import type { Node, NodeProps } from '@xyflow/svelte';
  import BaseFinancialNode from '../BaseFinancialNode.svelte';
  import type { FinancialNodeData } from '#lib/types/graph.ts';

  let { data, selected }: NodeProps<Node<FinancialNodeData>> = $props();

  const kindLabel = $derived(data.incomeKind === 'variable' ? 'непостоянный' : 'постоянный');
  const freqLabel = $derived(
    data.frequency === 'yearly'
      ? 'ежегодно'
      : data.frequency === 'quarterly'
        ? 'ежеквартально'
        : 'ежемесячно',
  );
  const currencyLabel = $derived(
    data.currency === 'RUB' || !data.currency ? 'рублей' : data.currency,
  );
  const amountLabel = $derived(
    data.isVariableAmount
      ? `${(data.minAmount ?? 0).toLocaleString('ru-RU')} – ${(data.maxAmount ?? 0).toLocaleString('ru-RU')}`
      : data.amount.toLocaleString('ru-RU'),
  );
</script>

<BaseFinancialNode title={data.title || 'Доход'} {selected} showTopHandle={false}>
  <div>Тип: {kindLabel}</div>
  <div>Частота: {freqLabel}</div>
  <div>Размер: {amountLabel} {currencyLabel}</div>
</BaseFinancialNode>