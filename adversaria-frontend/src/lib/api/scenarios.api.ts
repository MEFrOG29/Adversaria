import type { CanvasEdge, CanvasNode, SavedGraph } from "#lib/types/graph.ts";

interface BackendScenario {
  id: number;
  userId: number;
  title: string;
  graphData: {
    nodes?: CanvasNode[];
    edges?: CanvasEdge[];
  };
  updatedAt: string;
}

function mapScenarioToSavedGraph(item: BackendScenario): SavedGraph {
  return {
    id: String(item.id),
    title: item.title,
    nodes: Array.isArray(item.graphData?.nodes) ? item.graphData.nodes : [],
    edges: Array.isArray(item.graphData?.edges) ? item.graphData.edges : [],
    updatedAt: item.updatedAt,
  };
}

export async function fetchUserScenarios(): Promise<SavedGraph[]> {
  const res = await fetch("/scenarios?limit=50", {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Не удалось загрузить графы из базы данных");
  const list = (await res.json()) as BackendScenario[];
  return list.map(mapScenarioToSavedGraph);
}

export async function createScenarioInDb(
  graph: SavedGraph,
): Promise<SavedGraph> {
  const res = await fetch("/scenarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      title: graph.title,
      graphData: { nodes: graph.nodes, edges: graph.edges },
    }),
  });
  if (!res.ok) throw new Error("Не удалось сохранить граф в БД");
  const created = (await res.json()) as BackendScenario;
  return mapScenarioToSavedGraph(created);
}

export async function updateScenarioInDb(
  dbId: number,
  graph: SavedGraph,
): Promise<SavedGraph> {
  const res = await fetch(`/scenarios/${dbId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      title: graph.title,
      graphData: { nodes: graph.nodes, edges: graph.edges },
    }),
  });
  if (!res.ok) throw new Error("Не удалось обновить граф в БД");
  const updated = (await res.json()) as BackendScenario;
  return mapScenarioToSavedGraph(updated);
}

export async function deleteScenarioInDb(dbId: number): Promise<void> {
  const res = await fetch(`/scenarios/${dbId}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Не удалось удалить граф из БД");
}
