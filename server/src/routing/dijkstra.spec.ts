import { describe, expect, it } from 'vitest';
import { buildReverseAdjacency, shortestTimes } from './dijkstra.js';
import type { RoadGraph } from './road-graph.js';

// Junctions 0..4. Roads (one direction each): 0->1 2 min, 1->2 2 min, 0->2 5 min, 2->3 1 min,
// 3->0 1 min. Junction 4 has no roads at all.
function smallGraph(): RoadGraph {
  const edges: Array<[number, number, number]> = [
    [0, 1, 2],
    [1, 2, 2],
    [0, 2, 5],
    [2, 3, 1],
    [3, 0, 1],
  ];
  return {
    osmIds: [100, 101, 102, 103, 104],
    lat: [0, 0, 0, 0, 0],
    lon: [0, 0, 0, 0, 0],
    edgeFrom: edges.map((e) => e[0]),
    edgeTo: edges.map((e) => e[1]),
    edgeMinutes: edges.map((e) => e[2]),
  };
}

describe('buildReverseAdjacency', () => {
  it('lists, for each junction, the roads that arrive at it', () => {
    const { offsets, sources, minutes } = buildReverseAdjacency(smallGraph());
    // junction 2 is reached by 1->2 (2 min) and 0->2 (5 min)
    const arriving = [];
    for (let e = offsets[2]; e < offsets[3]; e++)
      arriving.push([sources[e], minutes[e]]);
    expect(arriving.sort()).toEqual([
      [0, 5],
      [1, 2],
    ]);
    // junction 4 is reached by nothing
    expect(offsets[5] - offsets[4]).toBe(0);
  });
});

describe('shortestTimes', () => {
  const adjacency = buildReverseAdjacency(smallGraph());

  it('gives the travel time from every junction TO the destination', () => {
    const { minutes } = shortestTimes(adjacency, 3);
    expect(minutes[3]).toBe(0);
    expect(minutes[2]).toBe(1); // 2->3
    expect(minutes[1]).toBe(3); // 1->2->3
    expect(minutes[0]).toBe(5); // 0->1->2->3 beats 0->2->3 (6)
  });

  it('respects one-way roads: the way back is not the same as the way there', () => {
    // Going to junction 0 is: 3->0 only 1 min from junction 3
    expect(shortestTimes(adjacency, 0).minutes[3]).toBe(1);
    // ... while going to junction 3 from junction 0 takes 5
    expect(shortestTimes(adjacency, 3).minutes[0]).toBe(5);
  });

  it('leaves unreachable junctions at Infinity', () => {
    expect(shortestTimes(adjacency, 3).minutes[4]).toBe(Infinity);
  });

  it('settles junctions in order of increasing time', () => {
    const order: number[] = [];
    const times: number[] = [];
    shortestTimes(adjacency, 3, (junction, minutes) => {
      order.push(junction);
      times.push(minutes);
    });
    expect(order).toEqual([3, 2, 1, 0]);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('can stop early', () => {
    let count = 0;
    const { minutes, settled } = shortestTimes(adjacency, 3, () => {
      count++;
      return count >= 2; // stop once two junctions are finished
    });
    expect(settled).toBe(2);
    expect(minutes[2]).toBe(1); // finished before stopping
    expect(minutes[0]).toBe(Infinity); // never reached
  });
});
