import type { Graph } from '../api/routes';

export interface Edge {
  from: string;
  to: string;
  weight: number;
  bidirectional: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export function graphNodes(graph: Graph): string[] {
  const set = new Set<string>();
  for (const [from, edges] of Object.entries(graph)) {
    set.add(from);
    Object.keys(edges ?? {}).forEach((to) => set.add(to));
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** Aristas únicas para dibujar: si existe A→B y B→A con el mismo peso se dibuja una sola. */
export function graphEdges(graph: Graph): Edge[] {
  const edges: Edge[] = [];
  const seen = new Set<string>();
  for (const [from, targets] of Object.entries(graph)) {
    for (const [to, weight] of Object.entries(targets ?? {})) {
      const key = [from, to].sort().join('\u0000');
      const reverse = graph[to]?.[from];
      if (seen.has(key) && reverse === weight) continue;
      seen.add(key);
      edges.push({ from, to, weight, bidirectional: reverse === weight });
    }
  }
  return edges;
}

export function isEdgeOnPath(path: string[], a: string, b: string): boolean {
  for (let i = 1; i < path.length; i++) {
    if ((path[i - 1] === a && path[i] === b) || (path[i - 1] === b && path[i] === a)) return true;
  }
  return false;
}

/**
 * Layout de fuerzas determinista (parte de un círculo). Suficiente para grafos
 * de decenas de nodos sin depender de librerías externas.
 */
export function forceLayout(nodes: string[], edges: Edge[], width: number, height: number, iterations = 300): Record<string, Point> {
  const n = nodes.length;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2.6;
  const pos: Record<string, Point> = {};
  nodes.forEach((node, i) => {
    const angle = (2 * Math.PI * i) / Math.max(n, 1);
    pos[node] = { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
  if (n < 3) return pos;

  const k = Math.sqrt((width * height) / n) * 0.75;
  for (let iter = 0; iter < iterations; iter++) {
    const temp = (1 - iter / iterations) * (k / 2);
    const disp: Record<string, Point> = Object.fromEntries(nodes.map((v) => [v, { x: 0, y: 0 }]));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = pos[nodes[i]];
        const b = pos[nodes[j]];
        const dx = a.x - b.x || 0.01;
        const dy = a.y - b.y || 0.01;
        const dist = Math.max(Math.hypot(dx, dy), 0.01);
        const force = (k * k) / dist;
        disp[nodes[i]].x += (dx / dist) * force;
        disp[nodes[i]].y += (dy / dist) * force;
        disp[nodes[j]].x -= (dx / dist) * force;
        disp[nodes[j]].y -= (dy / dist) * force;
      }
    }
    for (const e of edges) {
      const a = pos[e.from];
      const b = pos[e.to];
      if (!a || !b || e.from === e.to) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dist = Math.max(Math.hypot(dx, dy), 0.01);
      const force = (dist * dist) / k;
      disp[e.from].x -= (dx / dist) * force;
      disp[e.from].y -= (dy / dist) * force;
      disp[e.to].x += (dx / dist) * force;
      disp[e.to].y += (dy / dist) * force;
    }
    for (const v of nodes) {
      const d = disp[v];
      const len = Math.max(Math.hypot(d.x, d.y), 0.01);
      pos[v].x += (d.x / len) * Math.min(len, temp);
      pos[v].y += (d.y / len) * Math.min(len, temp);
      // gravedad suave al centro
      pos[v].x += (cx - pos[v].x) * 0.01;
      pos[v].y += (cy - pos[v].y) * 0.01;
    }
  }
  // Normaliza al viewport con margen
  const margin = 56;
  const xs = nodes.map((v) => pos[v].x);
  const ys = nodes.map((v) => pos[v].y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (const v of nodes) {
    pos[v] = {
      x: margin + ((pos[v].x - minX) / Math.max(maxX - minX, 1)) * (width - 2 * margin),
      y: margin + ((pos[v].y - minY) / Math.max(maxY - minY, 1)) * (height - 2 * margin),
    };
  }
  return pos;
}
