import { useMemo } from 'react';
import type { Graph } from '../api/routes';
import { forceLayout, graphEdges, graphNodes, isEdgeOnPath } from '../lib/graph';

interface Props {
  graph: Graph;
  depots: string[];
  accident: string;
  path: string[];
}

const W = 640;
const H = 420;

export default function GraphView({ graph, depots, accident, path }: Props) {
  const nodes = useMemo(() => graphNodes(graph), [graph]);
  const edges = useMemo(() => graphEdges(graph), [graph]);
  // El layout solo depende del grafo: no se recalcula al cambiar bases o ruta.
  const pos = useMemo(() => forceLayout(nodes, edges, W, H), [nodes, edges]);

  const nodeClass = (n: string) =>
    [
      'node',
      depots.includes(n) && 'depot',
      n === accident && 'accident',
      path.includes(n) && 'route',
      path[0] === n && 'origin',
    ]
      .filter(Boolean)
      .join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="graph" role="img" aria-label="Red de distritos">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#9aa3b2" />
        </marker>
      </defs>
      {edges.map((e) => {
        const a = pos[e.from];
        const b = pos[e.to];
        if (!a || !b) return null;
        const hot = isEdgeOnPath(path, e.from, e.to);
        return (
          <g key={`${e.from}-${e.to}`}>
            <line
              x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              className={hot ? 'edge hot' : 'edge'}
              markerEnd={e.bidirectional ? undefined : 'url(#arrow)'}
            />
            <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 4} className={hot ? 'weight hot' : 'weight'}>
              {e.weight}
            </text>
          </g>
        );
      })}
      {nodes.map((n) => (
        <g key={n} transform={`translate(${pos[n].x}, ${pos[n].y})`} className={nodeClass(n)}>
          <circle r={13} />
          {depots.includes(n) ? (
            <text className="icon" y={4}>🚚</text>
          ) : n === accident ? (
            <text className="icon" y={4}>⚠</text>
          ) : null}
          <text className="label" y={28}>{n}</text>
        </g>
      ))}
    </svg>
  );
}
