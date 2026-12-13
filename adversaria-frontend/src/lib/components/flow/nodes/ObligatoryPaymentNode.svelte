<script lang="ts">
    import type { Node, NodeProps } from '@xyflow/svelte';
    import BaseFinancialNode from '../BaseFinancialNode.svelte';
    import type { FinancialNodeData } from '#lib/types/graph.ts';

    let { data, selected }: NodeProps<Node<FinancialNodeData>> = $props();

    const freqLabel = $derived(
      data.frequency === 'yearly'
        ? 'ежегодно'
        : data.frequency === 'quarterly'
          ? 'ежеквартально'
          : data.frequency === 'one_time'
            ? 'разово'
            : 'ежемесячно',
    );

    const amountLabel = $derived(
      data.isVariableAmount
        ? `${(data.minAmount ?? 0).toLocaleString('ru-RU')} – ${(data.maxAmount ?? 0).toLocaleString('ru-RU')}`
        : data.amount.toLocaleString('ru-RU'),
    );
  </script>

  <BaseFinancialNode title={data.title || 'Регулярные выплаты'} {selected}>
    <div>Частота: {freqLabel}</div>
    <div>Размер: {amountLabel} рублей</div>
  </BaseFinancialNode>