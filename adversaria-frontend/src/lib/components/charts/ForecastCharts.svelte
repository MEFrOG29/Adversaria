<script lang="ts">
  import type { RunSimulationResponse } from '#lib/types/simulation.types.ts';

  interface Props {
    result: RunSimulationResponse;
  }

  let { result }: Props = $props();

  let hoveredStep = $state<number | null>(null);
  let pinnedStep = $state<number | null>(null);

  $effect(() => {
    void result;
    hoveredStep = null;
    pinnedStep = null;
  });

  const steps = $derived(result.cashflow.byStep);
  const activeStepIndex = $derived(
    hoveredStep ?? pinnedStep ?? Math.max(0, steps.length - 1),
  );
  const targetAmount = $derived(result.goalEvaluation?.targetAmount ?? null);

  const svgWidth = 640;
  const svgHeight = 205;
  const padLeft = 62;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 26;

  const plotW = $derived(svgWidth - padLeft - padRight);
  const plotH = $derived(svgHeight - padTop - padBottom);

  const capitalBounds = $derived.by(() => {
    const values: number[] = [];
    for (const pt of steps) {
      values.push(pt.p10, pt.p50, pt.p90);
    }
    if (targetAmount !== null && targetAmount > 0) {
      values.push(targetAmount);
    }
    const minVal = Math.min(...values, 0);
    const maxVal = Math.max(...values, 1);
    const span = maxVal - minVal || 1;
    return {
      min: minVal - span * 0.06,
      max: maxVal + span * 0.06,
    };
  });

  const capitalTicks = $derived.by(() => {
    const { min, max } = capitalBounds;
    return [0, 0.33, 0.66, 1].map((ratio) => min + (max - min) * ratio);
  });

  function xForStep(stepIdx: number): number {
    const denom = Math.max(1, steps.length - 1);
    return padLeft + (stepIdx / denom) * plotW;
  }

  function yForCapital(val: number): number {
    const { min, max } = capitalBounds;
    const ratio = (val - min) / (max - min || 1);
    return padTop + (1 - ratio) * plotH;
  }

  const bandPolygonPoints = $derived.by(() => {
    if (steps.length === 0) return '';
    const upper = steps.map((pt, i) => `${xForStep(i).toFixed(1)},${yForCapital(pt.p90).toFixed(1)}`);
    const lower = [...steps]
      .reverse()
      .map((pt, revIdx) => {
        const i = steps.length - 1 - revIdx;
        return `${xForStep(i).toFixed(1)},${yForCapital(pt.p10).toFixed(1)}`;
      });
    return [...upper, ...lower].join(' ');
  });

  const medianPolylinePoints = $derived.by(() =>
    steps
      .map((pt, i) => `${xForStep(i).toFixed(1)},${yForCapital(pt.p50).toFixed(1)}`)
      .join(' '),
  );

  const runwayMax = $derived.by(() => {
    const finiteRunways = steps
      .map((pt) => pt.avgRunwayMonths)
      .filter((v) => Number.isFinite(v));
    return Math.max(...finiteRunways, 6);
  });

  const runwayTicks = $derived([0, Math.round(runwayMax / 2), Math.round(runwayMax)]);

  function yForRunway(months: number): number {
    const safeVal = Number.isFinite(months) ? Math.max(0, months) : runwayMax;
    const ratio = safeVal / (runwayMax || 1);
    return padTop + (1 - Math.min(1, ratio)) * plotH;
  }

  const runwayPolylinePoints = $derived.by(() =>
    steps
      .map((pt, i) => `${xForStep(i).toFixed(1)},${yForRunway(pt.avgRunwayMonths).toFixed(1)}`)
      .join(' '),
  );

  const xTicks = $derived.by(() => {
    if (steps.length <= 1) return;
    const mid = Math.floor((steps.length - 1) / 2);
    return [0, mid, steps.length - 1];
  });

  const stepHitWidth = $derived(plotW / Math.max(1, steps.length - 1));
  const selectedPoint = $derived(steps[activeStepIndex] ?? steps[steps.length - 1]);

  function formatShortRub(val: number): string {
    if (Math.abs(val) >= 1_000_000) {
      return `${(val / 1_000_000).toFixed(1)} млн`;
    }
    if (Math.abs(val) >= 1_000) {
      return `${Math.round(val / 1_000)} тыс`;
    }
    return `${Math.round(val)}`;
  }

  function formatFullRub(val: number): string {
    return `${Math.round(val).toLocaleString('ru-RU')} ₽`;
  }

  const finalPoint = $derived(steps[steps.length - 1]);
</script>

<div class="charts-panel">
  <div class="charts-header">
    <div>
      <h3 class="charts-title">Прогноз капитала и запаса прочности</h3>
      <p class="charts-subtitle">
        Горизонт: {result.horizonMonths} мес. · Сценариев Монте-Карло: {result.pathsCount}
        {#if result.benchmarkDepositRatePercent !== null}
          · Ставка по вкладам: {result.benchmarkDepositRatePercent}%
        {/if}
      </p>
    </div>

    {#if finalPoint}
      <div class="step-pill">
        <span>Итог ({finalPoint.step} мес.):</span>
        <strong>{formatFullRub(finalPoint.p50)}</strong>
        <span class="pill-muted">(коридор {formatShortRub(finalPoint.p10)} – {formatShortRub(finalPoint.p90)})</span>
        <span>· Подушка: <strong>{Number.isFinite(finalPoint.avgRunwayMonths) ? `${finalPoint.avgRunwayMonths.toFixed(1)} мес.` : '∞'}</strong></span>
      </div>
    {/if}
  </div>

  <div class="charts-grid">
    <div class="chart-card">
      <div class="chart-label">Капитал (медиана P50, разброс P10–P90 и цель)</div>
      <div class="svg-container">
        <svg
          viewBox="0 0 {svgWidth} {svgHeight}"
          class="chart-svg"
          role="img"
          onmouseleave={() => (hoveredStep = null)}
        >
          {#each capitalTicks as tickVal (tickVal)}
            {@const ty = yForCapital(tickVal)}
            <line
              x1={padLeft}
              y1={ty}
              x2={padLeft + plotW}
              y2={ty}
              stroke="var(--border-color)"
              stroke-opacity="0.55"
              stroke-dasharray="3 3"
            />
            <text x={padLeft - 8} y={ty + 3.5} text-anchor="end" class="axis-text">
              {formatShortRub(tickVal)}
            </text>
          {/each}

          {#if targetAmount !== null && targetAmount > 0}
            {@const targetY = yForCapital(targetAmount)}
            <line
              x1={padLeft}
              y1={targetY}
              x2={padLeft + plotW}
              y2={targetY}
              stroke="#d97706"
              stroke-dasharray="5 4"
              stroke-width="1.6"
            />
            <text x={padLeft + plotW - 4} y={targetY - 5} text-anchor="end" class="target-text">
              Цель: {formatShortRub(targetAmount)} ₽
            </text>
          {/if}

          {#if bandPolygonPoints}
            <polygon points={bandPolygonPoints} fill="rgba(21, 140, 94, 0.16)" />
          {/if}

          {#if medianPolylinePoints}
            <polyline
              fill="none"
              stroke="var(--accent-primary)"
              stroke-width="2.6"
              stroke-linejoin="round"
              points={medianPolylinePoints}
            />
          {/if}

          {#if selectedPoint}
            {@const activeX = xForStep(activeStepIndex)}
            {@const activeY = yForCapital(selectedPoint.p50)}
            <line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={padTop + plotH}
              stroke="var(--accent-primary)"
              stroke-width="1.2"
              stroke-dasharray="3 3"
            />
            <circle
              cx={activeX}
              cy={activeY}
              r="8"
              fill="var(--accent-primary)"
              fill-opacity="0.2"
            />
            <circle
              cx={activeX}
              cy={activeY}
              r="4.5"
              fill="var(--accent-primary)"
              stroke="#ffffff"
              stroke-width="1.5"
            />
          {/if}

          {#each xTicks as idx (idx)}
            <text
              x={xForStep(idx)}
              y={svgHeight - 6}
              text-anchor={idx === 0 ? 'start' : idx === steps.length - 1 ? 'end' : 'middle'}
              class="axis-text"
            >
              {steps[idx]?.step ?? idx} мес.
            </text>
          {/each}

          {#each steps as pt, i (pt.step)}
            <rect
              x={Math.max(padLeft, xForStep(i) - stepHitWidth / 2)}
              y={padTop}
              width={stepHitWidth}
              height={plotH}
              fill="transparent"
              class="hit-zone"
              role="button"
              tabindex="0"
              aria-label="Месяц {pt.step}: капитал {formatFullRub(pt.p50)}"
              onmouseenter={() => (hoveredStep = i)}
              onclick={() => (pinnedStep = i)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pinnedStep = i;
                }
              }}
            />
          {/each}
        </svg>

        {#if hoveredStep !== null && steps[hoveredStep]}
          {@const pt = steps[hoveredStep]}
          {@const isRightSide = hoveredStep * 2 > steps.length}
          <div
            class="hover-tooltip"
            style:left={isRightSide ? 'auto' : `calc(${(xForStep(hoveredStep) / svgWidth) * 100}% + 10px)`}
            style:right={isRightSide ? `calc(${((svgWidth - xForStep(hoveredStep)) / svgWidth) * 100}% + 10px)` : 'auto'}
          >
            <div class="tooltip-title">Месяц {pt.step}</div>
            <div class="tooltip-row">
              <span>Медиана (P50):</span>
              <strong>{formatFullRub(pt.p50)}</strong>
            </div>
            <div class="tooltip-row">
              <span>Оптимистично (P90):</span>
              <span>{formatFullRub(pt.p90)}</span>
            </div>
            <div class="tooltip-row">
              <span>Пессимистично (P10):</span>
              <span>{formatFullRub(pt.p10)}</span>
            </div>
            {#if targetAmount !== null && targetAmount > 0}
              {@const diff = pt.p50 - targetAmount}
              {@const isReached = !(diff < 0)}
              <div class="tooltip-row tooltip-divider">
                <span>До цели:</span>
                <strong class={isReached ? 'text-pos' : 'text-neg'}>
                  {isReached ? `+${formatShortRub(diff)} ₽` : `${formatShortRub(diff)} ₽`}
                </strong>
              </div>
            {/if}
          </div>
        {/if}
      </div>
    </div>

    <div class="chart-card">
      <div class="chart-label">Запас прочности (месяцев жизни без доходов)</div>
      <div class="svg-container">
        <svg
          viewBox="0 0 {svgWidth} {svgHeight}"
          class="chart-svg"
          role="img"
          onmouseleave={() => (hoveredStep = null)}
        >
          {#each runwayTicks as rTick (rTick)}
            {@const ry = yForRunway(rTick)}
            <line
              x1={padLeft}
              y1={ry}
              x2={padLeft + plotW}
              y2={ry}
              stroke="var(--border-color)"
              stroke-opacity="0.55"
              stroke-dasharray="3 3"
            />
            <text x={padLeft - 8} y={ry + 3.5} text-anchor="end" class="axis-text">
              {rTick} мес.
            </text>
          {/each}

          {#if runwayPolylinePoints}
            <polyline
              fill="none"
              stroke="#2563eb"
              stroke-width="2.4"
              stroke-linejoin="round"
              points={runwayPolylinePoints}
            />
          {/if}

          {#if selectedPoint}
            {@const activeX = xForStep(activeStepIndex)}
            {@const activeY = yForRunway(selectedPoint.avgRunwayMonths)}
            <line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={padTop + plotH}
              stroke="#2563eb"
              stroke-width="1.2"
              stroke-dasharray="3 3"
            />
            <circle cx={activeX} cy={activeY} r="8" fill="#2563eb" fill-opacity="0.2" />
            <circle
              cx={activeX}
              cy={activeY}
              r="4.5"
              fill="#2563eb"
              stroke="#ffffff"
              stroke-width="1.5"
            />
          {/if}

          {#each xTicks as idx (idx)}
            <text
              x={xForStep(idx)}
              y={svgHeight - 6}
              text-anchor={idx === 0 ? 'start' : idx === steps.length - 1 ? 'end' : 'middle'}
              class="axis-text"
            >
              {steps[idx]?.step ?? idx} мес.
            </text>
          {/each}

          {#each steps as pt, i (pt.step)}
            <rect
              x={Math.max(padLeft, xForStep(i) - stepHitWidth / 2)}
              y={padTop}
              width={stepHitWidth}
              height={plotH}
              fill="transparent"
              class="hit-zone"
              role="button"
              tabindex="0"
              aria-label="Месяц {pt.step}: запас прочности {pt.avgRunwayMonths.toFixed(1)} месяцев"
              onmouseenter={() => (hoveredStep = i)}
              onclick={() => (pinnedStep = i)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pinnedStep = i;
                }
              }}
            />
          {/each}
        </svg>

        {#if hoveredStep !== null && steps[hoveredStep]}
          {@const pt = steps[hoveredStep]}
          {@const isRightSide = hoveredStep * 2 > steps.length}
          <div
            class="hover-tooltip"
            style:left={isRightSide ? 'auto' : `calc(${(xForStep(hoveredStep) / svgWidth) * 100}% + 10px)`}
            style:right={isRightSide ? `calc(${((svgWidth - xForStep(hoveredStep)) / svgWidth) * 100}% + 10px)` : 'auto'}
          >
            <div class="tooltip-title">Месяц {pt.step}</div>
            <div class="tooltip-row">
              <span>Запас прочности:</span>
              <strong>
                {Number.isFinite(pt.avgRunwayMonths)
                  ? pt.avgRunwayMonths.toFixed(1) + ' мес.'
                  : 'Не ограничен'}
              </strong>
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .charts-panel {
padding: 14px 16px;
border-radius: 12px;
border: 1px solid var(--border-color);
background: var(--bg-surface);
}
.charts-header {
display: flex;
flex-wrap: wrap;
align-items: center;
justify-content: space-between;
gap: 10px;
margin-bottom: 12px;
padding-right: 38px;
}
.charts-title {
margin: 0;
font-size: 15px;
font-weight: 700;
}
.charts-subtitle {
margin: 2px 0 0;
font-size: 12px;
color: var(--text-muted);
}
.step-pill {
display: flex;
flex-wrap: wrap;
gap: 6px;
align-items: center;
padding: 5px 10px;
border-radius: 8px;
background: var(--bg-subtle);
font-size: 12px;
}
.pill-muted {
color: var(--text-muted);
}
.charts-grid {
display: grid;
grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
gap: 12px;
}
.chart-card {
padding: 10px 12px;
border-radius: 10px;
border: 1px solid var(--border-color);
background: var(--bg-surface);
}
.chart-label {
font-size: 12px;
font-weight: 600;
margin-bottom: 6px;
}
.svg-container {
position: relative;
}
.chart-svg {
width: 100%;
max-height: 175px;
height: auto;
display: block;
}
.axis-text {
font-size: 11px;
fill: var(--text-muted);
}
.target-text {
font-size: 11px;
fill: #d97706;
font-weight: 600;
}
.hit-zone {
cursor: crosshair;
outline: none;
}
.hover-tooltip {
position: absolute;
top: 8px;
z-index: 15;
min-width: 185px;
padding: 8px 10px;
border-radius: 8px;
border: 1px solid var(--border-color);
background: var(--bg-surface);
box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
font-size: 11.5px;
pointer-events: none;
}
.tooltip-title {
font-weight: 700;
margin-bottom: 5px;
color: var(--text-primary);
}
.tooltip-row {
display: flex;
justify-content: space-between;
gap: 12px;
line-height: 1.45;
color: var(--text-muted);
}
.tooltip-row strong {
color: var(--text-primary);
}
.tooltip-divider {
margin-top: 4px;
padding-top: 4px;
border-top: 1px solid var(--border-color);
}
.text-pos {
color: var(--accent-primary) !important;
}
.text-neg {
color: #dc2626 !important;
}
</style>