import { derived, writable } from "svelte/store";
import {
  createNodeFromKind,
  POPULAR_TEMPLATES,
} from "#lib/data/graph-catalog.ts";
import type {
  CanvasEdge,
  CanvasNode,
  FinancialNodeKind,
  SavedGraph,
  FinancialNodeData,
} from "#lib/types/graph.ts";

import {
  createScenarioInDb,
  deleteScenarioInDb,
  fetchUserScenarios,
  updateScenarioInDb,
} from "#lib/api/scenarios.api.ts";
import { authStore } from "#lib/stores/auth.store.ts";

const STORAGE_KEY = "adversaria_graphs_v1";

function createInitialGraphs(): SavedGraph[] {
  const now = new Date().toISOString();
  return [
    {
      id: "graph-1",
      title: "Новый граф 1",
      nodes: [],
      edges: [],
      updatedAt: now,
    },
    {
      id: "graph-2",
      title: "Новый граф 2",
      nodes: [],
      edges: [],
      updatedAt: now,
    },
  ];
}

function loadGraphsFromStorage(): { graphs: SavedGraph[]; activeId: string } {
  const fallback = createInitialGraphs();
  if (typeof window === "undefined") {
    return { graphs: fallback, activeId: fallback[0].id };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { graphs: fallback, activeId: fallback[0].id };
    }
    const parsed = JSON.parse(raw) as {
      graphs?: SavedGraph[];
      activeId?: string;
    };
    if (!parsed.graphs || parsed.graphs.length === 0) {
      return { graphs: fallback, activeId: fallback[0].id };
    }
    const activeId =
      parsed.activeId && parsed.graphs.some((g) => g.id === parsed.activeId)
        ? parsed.activeId
        : parsed.graphs[0].id;
    return { graphs: parsed.graphs, activeId };
  } catch {
    return { graphs: fallback, activeId: fallback[0].id };
  }
}

const initialState = loadGraphsFromStorage();

export const graphsStore = writable<SavedGraph[]>(initialState.graphs);
export const activeGraphIdStore = writable<string>(initialState.activeId);
export const selectedNodeIdStore = writable<string | null>(null);

export const activeGraphStore = derived(
  [graphsStore, activeGraphIdStore],
  ([$graphs, $activeId]) =>
    $graphs.find((g) => g.id === $activeId) ?? $graphs[0] ?? null,
);

export function persistGraphsSnapshot(
  graphs: SavedGraph[],
  activeId: string,
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ graphs, activeId }),
  );
}

export async function saveCurrentGraph(): Promise<void> {
  let currentGraphs: SavedGraph[] = [];
  let currentActiveId = "";
  let isAuth = false;
  graphsStore.subscribe((v) => (currentGraphs = v))();
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();
  authStore.subscribe((v) => (isAuth = v.isAuthenticated))();

  const target = currentGraphs.find((g) => g.id === currentActiveId);
  if (!target) return;

  const updatedLocal: SavedGraph = {
    ...target,
    updatedAt: new Date().toISOString(),
  };

  let savedGraph = updatedLocal;
  if (isAuth) {
    try {
      const numericId = Number(target.id);
      savedGraph = Number.isNaN(numericId)
        ? await createScenarioInDb(updatedLocal)
        : await updateScenarioInDb(numericId, updatedLocal);
    } catch (err) {
      console.error("Ошибка сохранения графа в БД:", err);
    }
  }

  const nextList = currentGraphs.map((g) =>
    g.id === currentActiveId ? savedGraph : g,
  );
  graphsStore.set(nextList);
  activeGraphIdStore.set(savedGraph.id);
  persistGraphsSnapshot(nextList, savedGraph.id);
}

export function renameActiveGraph(newTitle: string): void {
  const cleanTitle = newTitle.trim();
  if (!cleanTitle) return;

  let currentActiveId = "";
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();

  graphsStore.update((list) => {
    const next = list.map((g) =>
      g.id === currentActiveId
        ? { ...g, title: cleanTitle, updatedAt: new Date().toISOString() }
        : g,
    );
    persistGraphsSnapshot(next, currentActiveId);
    return next;
  });
}

export function clearActiveGraph(): void {
  let currentActiveId = "";
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();

  graphsStore.update((list) => {
    const next = list.map((g) =>
      g.id === currentActiveId
        ? { ...g, nodes: [], edges: [], updatedAt: new Date().toISOString() }
        : g,
    );
    persistGraphsSnapshot(next, currentActiveId);
    return next;
  });
  selectedNodeIdStore.set(null);
}

export function addElementToActiveGraph(
  kind: FinancialNodeKind,
  position?: { x: number; y: number },
): void {
  let currentActiveId = "";
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();

  graphsStore.update((list) => {
    const next = list.map((g) => {
      if (g.id !== currentActiveId) return g;
      const offset = g.nodes.length * 36;
      const pos = position ?? {
        x: 240 + (offset % 180),
        y: 80 + (offset % 280),
      };
      const newNode = createNodeFromKind(kind, pos);
      selectedNodeIdStore.set(newNode.id);
      return {
        ...g,
        nodes: [...g.nodes, newNode],
        updatedAt: new Date().toISOString(),
      };
    });
    persistGraphsSnapshot(next, currentActiveId);
    return next;
  });
}

export function applyTemplateToActiveGraph(templateId: string): void {
  const tpl = POPULAR_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return;

  let currentActiveId = "";
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();

  const built = tpl.build();
  graphsStore.update((list) => {
    const next = list.map((g) =>
      g.id === currentActiveId
        ? {
            ...g,
            nodes: built.nodes,
            edges: built.edges,
            updatedAt: new Date().toISOString(),
          }
        : g,
    );
    persistGraphsSnapshot(next, currentActiveId);
    return next;
  });
  selectedNodeIdStore.set(built.nodes[0]?.id ?? null);
}

export function setActiveGraphState(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
): void {
  let currentActiveId = "";
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();

  graphsStore.update((list) => {
    const next = list.map((g) =>
      g.id === currentActiveId
        ? { ...g, nodes, edges, updatedAt: new Date().toISOString() }
        : g,
    );
    persistGraphsSnapshot(next, currentActiveId);
    return next;
  });
}

export async function deleteGraphById(graphId: string): Promise<void> {
  let currentActiveId = "";
  let isAuth = false;
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();
  authStore.subscribe((v) => (isAuth = v.isAuthenticated))();

  const numericId = Number(graphId);
  if (isAuth && !Number.isNaN(numericId)) {
    try {
      await deleteScenarioInDb(numericId);
    } catch (err) {
      console.error("Ошибка удаления графа из БД:", err);
    }
  }

  graphsStore.update((list) => {
    const remaining = list.filter((g) => g.id !== graphId);
    const finalList = remaining.length > 0 ? remaining : createInitialGraphs();
    const nextActiveId =
      currentActiveId === graphId ? finalList[0].id : currentActiveId;
    activeGraphIdStore.set(nextActiveId);
    persistGraphsSnapshot(finalList, nextActiveId);
    return finalList;
  });
}

export function updateActiveGraphNodeData(
  nodeId: string,
  patch: Partial<FinancialNodeData>,
): void {
  let currentActiveId = "";
  activeGraphIdStore.subscribe((v) => (currentActiveId = v))();

  graphsStore.update((list) => {
    const next = list.map((g) => {
      if (g.id !== currentActiveId) return g;
      return {
        ...g,
        nodes: g.nodes.map((n): CanvasNode => {
          if (n.id !== nodeId || n.data.kind === "result") return n;
          return {
            ...n,
            data: {
              ...n.data,
              ...patch,
              kind: n.data.kind,
            },
          };
        }),
        updatedAt: new Date().toISOString(),
      };
    });
    persistGraphsSnapshot(next, currentActiveId);
    return next;
  });
}

export async function syncGraphsFromBackend(): Promise<void> {
  try {
    const remoteGraphs = await fetchUserScenarios();
    if (remoteGraphs.length > 0) {
      graphsStore.set(remoteGraphs);
      activeGraphIdStore.set(remoteGraphs[0].id);
      selectedNodeIdStore.set(null);
      persistGraphsSnapshot(remoteGraphs, remoteGraphs[0].id);
    } else {
      resetGraphsToInitial();
    }
  } catch {
    resetGraphsToInitial();
  }
}

export function resetGraphsToInitial(): void {
  const initial = createInitialGraphs();
  graphsStore.set(initial);
  activeGraphIdStore.set(initial[0].id);
  selectedNodeIdStore.set(null);
  persistGraphsSnapshot(initial, initial[0].id);
}
