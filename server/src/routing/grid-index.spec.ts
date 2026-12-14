import { describe, expect, it } from 'vitest';
import { distanceKm } from './geo.js';
import { buildGridIndex, nearestNode } from './grid-index.js';
import type { RoadGraph } from './road-graph.js';

// A small made-up graph. Only the junction positions matter for snapping.
function graphOf(points: Array<[number, number]>): RoadGraph {
  return {
    osmIds: points.map((_, i) => 1000 + i),
    lat: points.map((p) => p[0]),
    lon: points.map((p) => p[1]),
    edgeFrom: [],
    edgeTo: [],
    edgeMinutes: [],
  };
}

const THAMEL: [number, number] = [27.7154, 85.3123];
const NEAR_THAMEL: [number, number] = [27.7156, 85.3125]; // about 30 m away
const DURBAR: [number, number] = [27.7048, 85.307]; // about 1.3 km away

describe('nearestNode', () => {
  const grid = buildGridIndex(graphOf([THAMEL, NEAR_THAMEL, DURBAR]));

  it('snaps to the junction the point sits on', () => {
    const hit = nearestNode(grid, THAMEL[0], THAMEL[1]);
    expect(hit?.osmId).toBe(1000);
    expect(hit?.distanceKm).toBeCloseTo(0, 5);
  });

  it('picks the closest of two junctions in the same area', () => {
    const hit = nearestNode(grid, 27.71562, 85.31252);
    expect(hit?.osmId).toBe(1001);
  });

  it('finds a junction in a neighbouring cell when its own cell is empty', () => {
    // about 270 m south of Thamel: in the next row of cells, with no junction of its own
    const hit = nearestNode(grid, 27.713, 85.3123);
    expect(hit?.osmId).toBe(1000);
  });

  it('returns null for a point far from every junction', () => {
    expect(nearestNode(grid, 28.2, 85.3)).toBeNull();
  });

  it('returns null when the nearest junction is beyond the limit', () => {
    // 1.3 km from Durbar's neighbourhood is fine, but only 0.3 km is allowed by default
    expect(nearestNode(grid, 27.7048, 85.3185)).toBeNull();
  });

  it('gives the same answer as checking every junction', () => {
    const points: Array<[number, number]> = [];
    for (let i = 0; i < 300; i++) {
      // a pseudo-random spread over roughly 5 km x 5 km, always the same values
      points.push([
        27.65 + ((i * 7919) % 1000) / 20000,
        85.28 + ((i * 104729) % 1000) / 20000,
      ]);
    }
    const big = buildGridIndex(graphOf(points));
    for (let q = 0; q < 200; q++) {
      const lat = 27.65 + ((q * 3571) % 1000) / 20000;
      const lon = 85.28 + ((q * 7727) % 1000) / 20000;
      let bestDistance = Infinity;
      for (const p of points) {
        bestDistance = Math.min(
          bestDistance,
          distanceKm({ lat, lon }, { lat: p[0], lon: p[1] }),
        );
      }
      const hit = nearestNode(big, lat, lon, 50);
      expect(hit?.distanceKm).toBeCloseTo(bestDistance, 9);
    }
  });
});
