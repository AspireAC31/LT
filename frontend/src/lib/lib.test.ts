import { describe, expect, it } from 'vitest';
import { ROUTES_EXAMPLE } from '../examples';
import { buildFlatPayload, valuesFromPayload } from './form';
import { forceLayout, graphEdges, graphNodes, isEdgeOnPath } from './graph';

describe('graph helpers', () => {
  it('lista nodos (orígenes y destinos) ordenados', () => {
    expect(graphNodes({ B: { C: 1 }, A: {} })).toEqual(['A', 'B', 'C']);
  });

  it('colapsa aristas bidireccionales con el mismo peso', () => {
    const edges = graphEdges(ROUTES_EXAMPLE.graph);
    expect(edges).toHaveLength(6);
    expect(edges.every((e) => e.bidirectional)).toBe(true);
  });

  it('mantiene aristas dirigidas', () => {
    expect(graphEdges({ A: { B: 1 }, B: { A: 2 } })).toHaveLength(2);
  });

  it('detecta aristas del camino en cualquier sentido', () => {
    expect(isEdgeOnPath(['A', 'B', 'C'], 'C', 'B')).toBe(true);
    expect(isEdgeOnPath(['A', 'B', 'C'], 'A', 'C')).toBe(false);
  });

  it('el layout ubica todos los nodos dentro del viewport', () => {
    const nodes = graphNodes(ROUTES_EXAMPLE.graph);
    const pos = forceLayout(nodes, graphEdges(ROUTES_EXAMPLE.graph), 600, 400);
    for (const n of nodes) {
      expect(pos[n].x).toBeGreaterThanOrEqual(0);
      expect(pos[n].x).toBeLessThanOrEqual(600);
      expect(pos[n].y).toBeGreaterThanOrEqual(0);
      expect(pos[n].y).toBeLessThanOrEqual(400);
    }
  });
});

describe('form helpers', () => {
  const fields = [
    { name: 'idEnvio', dataType: 'NUMBER' as const, isRequired: true, hasDefault: false },
    { name: 'moneda', dataType: 'STRING' as const, isRequired: false, hasDefault: true },
    { name: 'policyNumber', dataType: 'STRING' as const, isRequired: true, hasDefault: false },
  ];

  it('convierte tipos y omite vacíos para que apliquen los defaults', () => {
    expect(buildFlatPayload(fields, { idEnvio: '5984', moneda: '  ', policyNumber: '0082' })).toEqual({
      idEnvio: 5984,
      policyNumber: '0082',
    });
  });

  it('valuesFromPayload ignora objetos y nulos', () => {
    expect(valuesFromPayload({ a: 1, b: null, c: { x: 1 }, d: 'x' })).toEqual({ a: '1', d: 'x' });
  });
});
