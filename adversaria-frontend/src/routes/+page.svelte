<script lang="ts">
  import '#lib/styles/theme.css';
  import { SvelteFlowProvider } from '@xyflow/svelte';
  import LeftSidebar from '#lib/components/sidebar/LeftSidebar.svelte';
  import FlowCanvas from '#lib/components/flow/FlowCanvas.svelte';
  import RightInspector from '#lib/components/inspector/RightInspector.svelte';
  import ForecastCharts from '#lib/components/charts/ForecastCharts.svelte';
  import ModalsHost from '#lib/components/modals/ModalsHost.svelte';
  import {
    activeGraphIdStore,
    deleteGraphById,
    graphsStore,
    persistGraphsSnapshot,
    syncGraphsFromBackend,
  } from '#lib/stores/graphs.store.ts';
  import { simulationStore } from '#lib/stores/simulation.store.ts';
  import { mapSimulationResponseToResultNodeData } from '#lib/utils/simulationResultToNodeData.ts';
  import type { CanvasNode } from '#lib/types/graph.ts';
  import type { RunSimulationResponse } from '#lib/types/simulation.types.ts';
  import { onMount } from 'svelte';
  import { fetchCurrentUserRequest } from '#lib/api/auth.api.ts';
  import { clearAuthenticatedUser, setAuthenticatedUser } from '#lib/stores/auth.store.ts';


    onMount(async () => {
    try {
      const profile = await fetchCurrentUserRequest();
      setAuthenticatedUser({ id: profile.id, login: profile.login, email: profile.email });
      await syncGraphsFromBackend();
    } catch {
      clearAuthenticatedUser();
    }
  });


  let isChartsOpen = $state(true);

  function handleSimulationSuccess(response: RunSimulationResponse) {
    isChartsOpen = true;
    const resultData = mapSimulationResponseToResultNodeData(response);

    let currentActiveId = '';
    activeGraphIdStore.subscribe((v) => (currentActiveId = v))();

    graphsStore.update((list) => {
      const next = list.map((g) => {
        if (g.id !== currentActiveId) return g;

        const existingIndex = g.nodes.findIndex((n) => n.type === 'result');
        if (existingIndex >= 0) {
          const updatedNodes = g.nodes.map((n, idx) =>
            idx === existingIndex ? { ...n, data: resultData } : n,
          );
          return { ...g, nodes: updatedNodes, updatedAt: new Date().toISOString() };
        }

        const maxX = g.nodes.reduce(
          (acc, n) => Math.max(acc, n.position.x),
          220,
        );
        const firstY = g.nodes[0]?.position.y ?? 140;
        const resultNode: CanvasNode = {
          id: `result-${currentActiveId}`,
          type: 'result',
          position: { x: maxX + 280, y: firstY + 80 },
          data: resultData,
        };

        return {
          ...g,
          nodes: [...g.nodes, resultNode],
          updatedAt: new Date().toISOString(),
        };
      });

      persistGraphsSnapshot(next, currentActiveId);
      return next;
    });
  }

  $effect(() => {
  void $activeGraphIdStore;
  simulationStore.update((s) => ({ ...s, result: null, error: null }));
});
</script>

<div class="app-shell">
  <LeftSidebar />

  <main class="center-column">
    <div class="canvas-slot">
      <SvelteFlowProvider>
        <FlowCanvas />
      </SvelteFlowProvider>

      {#if $simulationStore.result && !isChartsOpen}
        <button
          type="button"
          class="reopen-charts-btn"
          onclick={() => (isChartsOpen = true)}
        >
          Показать графики прогноза
        </button>
      {/if}
    </div>

    {#if $simulationStore.result && isChartsOpen}
      <div class="charts-slot">
        <div class="charts-card-wrap">
          <button
            type="button"
            class="close-charts-btn"
            title="Скрыть графики"
            aria-label="Скрыть графики"
            onclick={() => (isChartsOpen = false)}
          >
            ✕
          </button>
          <ForecastCharts result={$simulationStore.result} />
        </div>
      </div>
    {/if}
  </main>

  <RightInspector onSimulationSuccess={handleSimulationSuccess} />
</div>

<ModalsHost onDeleteGraph={deleteGraphById} />

<style>
  :global(*),
  :global(*::before),
  :global(*::after) {
    box-sizing: border-box;
  }

  :global(html),
  :global(body) {
    margin: 0;
    padding: 0;
    height: 100%;
    overflow: hidden;
  }

  .app-shell {
    display: grid;
    grid-template-columns: 260px 1fr 320px;
    height: 100dvh;
    width: 100vw;
    overflow: hidden;
    background: var(--bg-canvas);
    color: var(--text-primary);
  }

  .app-shell > :global(*) {
    min-height: 0;
    height: 100%;
  }

  .center-column {
    position: relative;
    height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .canvas-slot {
    width: 100%;
    height: 100%;
    position: relative;
  }

  .charts-slot {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 12px;
    z-index: 20;
    pointer-events: none;
    display: flex;
    flex-direction: column;
  }

  .close-charts-btn:hover {
    color: var(--text-primary);
    border-color: var(--accent-primary);
  }

  .reopen-charts-btn {
    position: absolute;
    bottom: 14px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    padding: 8px 16px;
    border-radius: 8px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 13px;
    font-weight: 500;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    cursor: pointer;
  }

  .reopen-charts-btn:hover {
    border-color: var(--accent-primary);
    color: var(--accent-primary);
  }

  .charts-card-wrap {
    position: relative;
    pointer-events: auto;
    overflow: hidden;
  }

  .close-charts-btn {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 10;
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    border: 1px solid var(--border-color);
    background: var(--bg-surface);
    color: var(--text-muted);
    font-size: 14px;
    cursor: pointer;
  }
</style>
