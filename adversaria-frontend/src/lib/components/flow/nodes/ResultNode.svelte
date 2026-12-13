<script lang="ts">
  import type { NodeProps } from '@xyflow/svelte';
  import BaseFinancialNode from '../BaseFinancialNode.svelte';
  import type { ResultNodeData } from '#lib/types/graph.ts';

  let { data, selected }: NodeProps = $props();
  const d = $derived(data as ResultNodeData);

  function formatRub(val?: number): string {
    if (val === undefined || !Number.isFinite(val)) return '—';
    return `${Math.round(val).toLocaleString('ru-RU')} рублей`;
  }
</script>

<BaseFinancialNode
  title={d.title || 'Результат'}
  {selected}
  accentBorder={true}
  showTopHandle={false}
  showBottomHandle={false}
>
  {#if d.hasResult && d.finalBalanceP50 !== undefined}
    <div class="result-line">
      <strong>Итоговый баланс:</strong> {formatRub(d.finalBalanceP50)}
    </div>
    {#if d.goalCloseLabel}
      <div class="result-line">
        <strong>Срок закрытия цели:</strong> {d.goalCloseLabel}
      </div>
    {/if}
    {#if d.riskIndicatorLabel}
      <div class="result-line">
        <strong>Индикатор риска:</strong> {d.riskIndicatorLabel}
      </div>
    {/if}
  {:else}
    <div class="result-muted">Нажмите «Рассчитать», чтобы получить прогноз</div>
  {/if}
</BaseFinancialNode>

<style>
  .result-line {
    font-size: 12px;
    line-height: 1.4;
  }

  .result-muted {
    font-size: 11px;
    color: var(--text-muted);
    margin-top: 2px;
  }
</style>