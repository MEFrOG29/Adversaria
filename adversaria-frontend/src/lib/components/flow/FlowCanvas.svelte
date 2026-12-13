<script lang="ts">
  import {
    SvelteFlow,
    SvelteFlowProvider,
    Background,
    BackgroundVariant,
    useSvelteFlow,
    type Node,
    type Edge,
    type Connection,
  } from '@xyflow/svelte';
  import '@xyflow/svelte/dist/style.css';

  import IncomeNode from './nodes/IncomeNode.svelte';
  import SavingsNode from './nodes/SavingsNode.svelte';
  import CreditNode from './nodes/CreditNode.svelte';
  import PurchaseNode from './nodes/PurchaseNode.svelte';
  import ObligatoryPaymentNode from './nodes/ObligatoryPaymentNode.svelte';
  import GoalNode from './nodes/GoalNode.svelte';
  import ResultNode from './nodes/ResultNode.svelte';

  import {
    activeGraphStore,
    addElementToActiveGraph,
    selectedNodeIdStore,
    setActiveGraphState,
  } from '#lib/stores/graphs.store.ts';
  import type { FinancialNodeKind } from '#lib/types/graph.ts';
  import { untrack } from 'svelte';

  const nodeTypes = {
    income: IncomeNode,
    savings: SavingsNode,
    credit: CreditNode,
    purchase: PurchaseNode,
    obligatory_payment: ObligatoryPaymentNode,
    goal: GoalNode,
    result: ResultNode,
  };

  let nodes = $state<Node[]>([]);
  let edges = $state<Edge[]>([]);
  let lastSyncedGraphId = $state<string | null>(null);

  const { screenToFlowPosition } = useSvelteFlow();

  $effect(() => {
    const graph = $activeGraphStore;
    const selectedId = $selectedNodeIdStore;
    if (!graph) return;

    untrack(() => {
      const graphChanged = graph.id !== lastSyncedGraphId;
      const countOrIdsChanged =
        graph.nodes.length !== nodes.length ||
        graph.edges.length !== edges.length ||
        graph.nodes.some((gn, i) => gn.id !== nodes[i]?.id || gn.data !== nodes[i]?.data);

      if (graphChanged || countOrIdsChanged) {
        lastSyncedGraphId = graph.id;
        nodes = graph.nodes.map((n) => ({
          id: n.id,
          type: n.type,
          position: { ...n.position },
          data: n.data, // передаём без лишнего клонирования, чтобы не ломать сравнение ссылок
          selected: n.id === selectedId,
        }));
        edges = graph.edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
        }));
      }
    });
  });

  function syncBackToStore() {
    setActiveGraphState(
      nodes.map((n) => ({
        id: n.id,
        type: (n.type ?? 'income') as FinancialNodeKind,
        position: { x: n.position.x, y: n.position.y },
        data: n.data as never,
      })),
      edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      })),
    );
  }

  function handleConnect(connection: Connection) {
    if (!connection.source || !connection.target) return;
    const newEdge: Edge = {
      id: `e-${connection.source}-${connection.target}-${crypto.randomUUID().slice(0, 6)}`,
      source: connection.source,
      target: connection.target,
    };
    edges = [...edges, newEdge];
    syncBackToStore();
  }

  function handleNodeClick({ node }: { node: Node }) {
    selectedNodeIdStore.set(node.id);
  }

  function handlePaneClick() {
    selectedNodeIdStore.set(null);
  }

  function handleDragOver(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    const rawKind = event.dataTransfer?.getData(
      'application/x-adversaria-node',
    ) as FinancialNodeKind | undefined;

    if (!rawKind) return;

    const flowPosition = screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });

    addElementToActiveGraph(rawKind, flowPosition);
  }

    function removeNodeById(nodeId: string) {
    const targetNode = nodes.find((n) => n.id === nodeId);
    if (!targetNode || targetNode.type === 'result') return;

    nodes = nodes.filter((n) => n.id !== nodeId);
    edges = edges.filter((e) => e.source !== nodeId && e.target !== nodeId);

    if ($selectedNodeIdStore === nodeId) {
      selectedNodeIdStore.set(null);
    }
    syncBackToStore();
  }

  let wrapperEl: HTMLDivElement | null = null;

  function handleNodeDragStop({
    event,
    targetNode,
  }: {
    event: MouseEvent | TouchEvent;
    targetNode: Node | null;
  }) {
    if (!targetNode || !wrapperEl) {
      syncBackToStore();
      return;
    }

    const clientX =
      'changedTouches' in event
        ? event.changedTouches[0]?.clientX
        : event.clientX;

    if (clientX !== undefined) {
      const rect = wrapperEl.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right) {
        removeNodeById(targetNode.id);
        return;
      }
    }

    syncBackToStore();
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;

    const active = document.activeElement;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        (active as HTMLElement).isContentEditable)
    ) {
      return;
    }

    const selectedId = $selectedNodeIdStore;
    if (!selectedId) return;

    event.preventDefault();
    removeNodeById(selectedId);
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<div
  bind:this={wrapperEl}
  class="flow-wrapper"
  role="region"
  aria-label="Нодовая доска сценария"
  ondragover={handleDragOver}
  ondrop={handleDrop}
>
  <SvelteFlow
    bind:nodes
    bind:edges
    {nodeTypes}
    fitView={false}
    autoPanOnNodeDrag={false}
    proOptions={{ hideAttribution: true }}
    deleteKey={null}
    onconnect={handleConnect}
    onnodeclick={handleNodeClick}
    onpaneclick={handlePaneClick}
    onnodedragstop={handleNodeDragStop}
  >
    <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} />
  </SvelteFlow>
</div>
<style>
  .flow-wrapper {
    width: 100%;
    height: 100%;
    background: var(--bg-canvas);
  }
</style>