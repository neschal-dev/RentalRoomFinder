import { describe, expect, it } from 'vitest';
import { buildReverseAdjacency } from './dijkstra.js';
import { buildGridIndex } from './grid-index.js';
import { rankByTravelTime } from './rank.js';
import type { RoadGraph } from './road-graph.js';

// A straight road with junctions about 220 m apart: 0 -- 1 -- 2 -- 3, two-way, 2 minutes per piece.
// Junction 4 is a lone island far to the east, joined to nothing.
const LAT = 27.7;
const lons = [85.3, 85.302, 85.304, 85.306, 85.4];
const graph: RoadGraph = {
  osmIds: [10, 11, 12, 13, 14],
  lat: lons.map(() => LAT),
  lon: lons,
  edgeFrom: [0, 1, 1, 2, 2, 3],
  edgeTo: [1, 0, 2, 1, 3, 2],
  edgeMinutes: [2, 2, 2, 2, 2, 2],
};
const grid = buildGridIndex(graph);
const adjacency = buildReverseAdjacency(graph);

const at = (id: string, junction: number) => ({
  id,
  lat: LAT,
  lon: lons[junction],
});

describe('rankByTravelTime', () => {
  it('puts the nearest listing first', () => {
    // destination = junction 0
    const ranked = rankByTravelTime(
      grid,
      adjacency,
      0,
      [at('far', 3), at('near', 1), at('mid', 2)],
      10,
    );
    expect(ranked.map((r) => r.id)).toEqual(['near', 'mid', 'far']);
    expect(ranked.map((r) => r.minutes)).toEqual([2, 4, 6]);
  });

  it('keeps listings with no travel time, last, in the order they were given', () => {
    const ranked = rankByTravelTime(
      grid,
      adjacency,
      0,
      [at('island', 4), at('near', 1), { id: 'nowhere', lat: 28.5, lon: 84 }],
      10,
    );
    expect(ranked).toEqual([
      { id: 'near', minutes: 2 },
      { id: 'island', minutes: null },
      { id: 'nowhere', minutes: null },
    ]);
  });

  it('returns only as many as are needed', () => {
    const ranked = rankByTravelTime(
      grid,
      adjacency,
      0,
      [at('a', 1), at('b', 2), at('c', 3)],
      2,
    );
    expect(ranked.map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('lists several rooms at the same junction together', () => {
    const ranked = rankByTravelTime(
      grid,
      adjacency,
      0,
      [at('x', 2), at('y', 2), at('z', 1)],
      10,
    );
    expect(ranked.map((r) => r.id)).toEqual(['z', 'x', 'y']);
  });

  it('gives 0 minutes to a room at the destination itself', () => {
    const ranked = rankByTravelTime(grid, adjacency, 0, [at('here', 0)], 5);
    expect(ranked).toEqual([{ id: 'here', minutes: 0 }]);
  });
});
