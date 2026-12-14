import { describe, expect, it } from 'vitest';
// @ts-expect-error build-graph.mjs is a plain JavaScript script without type declarations
import * as lib from './build-graph.mjs';

const {
  speedFor,
  distanceKm,
  directionOf,
  buildGraph,
  keepLargestComponent,
  packGraph,
} = lib;

describe('speedFor', () => {
  it('uses the table for a road type', () => {
    expect(speedFor({ highway: 'residential' })).toBe(20);
  });
  it('prefers a plain maxspeed tag', () => {
    expect(speedFor({ highway: 'primary', maxspeed: '50' })).toBe(50);
  });
  it('ignores mph and falls back to the table', () => {
    expect(speedFor({ highway: 'trunk', maxspeed: '30 mph' })).toBe(40);
  });
  it('falls back to a default for unknown road types', () => {
    expect(speedFor({ highway: 'mystery' })).toBe(15);
  });
});

describe('distanceKm', () => {
  it('is 0 for the same point', () => {
    expect(distanceKm({ lat: 27.7, lon: 85.3 }, { lat: 27.7, lon: 85.3 })).toBe(
      0,
    );
  });
  it('is about 111 km for one degree of latitude', () => {
    const km = distanceKm({ lat: 27, lon: 85 }, { lat: 28, lon: 85 });
    expect(km).toBeGreaterThan(110);
    expect(km).toBeLessThan(112);
  });
});

describe('directionOf', () => {
  it('reads one-way tags', () => {
    expect(directionOf({ oneway: 'yes' })).toBe('forward');
    expect(directionOf({ oneway: '-1' })).toBe('backward');
    expect(directionOf({ junction: 'roundabout' })).toBe('forward');
    expect(directionOf({})).toBe('both');
  });
});

// Two roads: A-B-C (two-way, 15 km/h) and a one-way B->D, plus an island E-F that touches nothing.
const way = (id: number, nodes: number[], tags: Record<string, string>) => ({
  id,
  type: 'way',
  nodes,
  tags: { highway: 'service', ...tags },
  geometry: nodes.map((n) => ({ lat: 27 + n * 0.001, lon: 85 })),
});

describe('buildGraph', () => {
  const ways = [
    way(1, [1, 2, 3], {}),
    way(2, [2, 4], { oneway: 'yes' }),
    way(3, [8, 9], {}),
  ];

  it('makes one edge per direction on two-way roads and one on one-way roads', () => {
    const { edges } = buildGraph(ways);
    expect(edges).toHaveLength(2 + 2 + 1 + 2); // A-B, B-C (both ways), B->D, E-F (both ways)
    expect(
      edges.filter((e: { from: number; to: number }) => e.from === 4),
    ).toHaveLength(0);
  });

  it('gives each edge a positive travel time', () => {
    const { edges } = buildGraph(ways);
    expect(edges.every((e: { minutes: number }) => e.minutes > 0)).toBe(true);
  });

  it('drops islands that are not connected to the main network', () => {
    const main = keepLargestComponent(buildGraph(ways));
    expect([...main.nodes.keys()].sort()).toEqual([1, 2, 3, 4]);
  });

  it('packs the graph with edge numbers that point into the junction list', () => {
    const packed = packGraph(keepLargestComponent(buildGraph(ways)));
    expect(packed.osmIds).toHaveLength(4);
    expect(packed.edgeFrom).toHaveLength(packed.edgeTo.length);
    expect(Math.max(...packed.edgeTo)).toBeLessThan(packed.osmIds.length);
  });
});
