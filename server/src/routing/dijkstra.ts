import { MinHeap } from './min-heap.js';
import type { RoadGraph } from './road-graph.js';

// For every junction, the roads that ARRIVE at it, stored in three flat lists ("compressed rows").
// The roads arriving at junction j are the entries from offsets[j] up to (but not including)
// offsets[j + 1], and entry e says: "you can come from junction sources[e], and it takes minutes[e]".
export type ReverseAdjacency = {
  offsets: Int32Array;
  sources: Int32Array;
  minutes: Float64Array;
};

// 1. Flips the graph around. We search outward from the DESTINATION, but a person travels from the
// room TO the destination, and one-way roads only work in one direction. Searching along the
// flipped roads gives the true "room to destination" time for every junction.
export function buildReverseAdjacency(graph: RoadGraph): ReverseAdjacency {
  const junctionCount = graph.osmIds.length;
  const edgeCount = graph.edgeFrom.length;

  // Count how many roads arrive at each junction, then turn the counts into start positions.
  const offsets = new Int32Array(junctionCount + 1);
  for (let e = 0; e < edgeCount; e++) offsets[graph.edgeTo[e] + 1]++;
  for (let j = 0; j < junctionCount; j++) offsets[j + 1] += offsets[j];

  // Drop every road into its junction's slot.
  const sources = new Int32Array(edgeCount);
  const minutes = new Float64Array(edgeCount);
  const nextSlot = offsets.slice(0, junctionCount);
  for (let e = 0; e < edgeCount; e++) {
    const slot = nextSlot[graph.edgeTo[e]]++;
    sources[slot] = graph.edgeFrom[e];
    minutes[slot] = graph.edgeMinutes[e];
  }
  return { offsets, sources, minutes };
}

export type ShortestTimes = {
  // minutes[j] = travel time from junction j to the destination (Infinity if not reached)
  minutes: Float64Array;
  // how many junctions were finished before the search ended
  settled: number;
};

// 2. Dijkstra's algorithm, run from the destination over the flipped roads.
// A junction is "settled" when the heap hands it back for the first time: because the heap always
// gives the closest unfinished junction, its time is then final.
// `onSettle(junction, minutes)` is called for every finished junction, in order of increasing time.
// Return true from it to stop early, for example once the K nearest rooms have been found.
export function shortestTimes(
  adjacency: ReverseAdjacency,
  destination: number,
  onSettle?: (junction: number, minutes: number) => boolean | void,
): ShortestTimes {
  const { offsets, sources, minutes: roadMinutes } = adjacency;
  const best = new Float64Array(offsets.length - 1).fill(Infinity);
  const heap = new MinHeap<number>();
  let settled = 0;

  best[destination] = 0;
  heap.push(destination, 0);

  for (let next = heap.pop(); next !== undefined; next = heap.pop()) {
    const { item: junction, priority } = next;
    // The heap may hold an older, slower entry for a junction that was improved later; skip it.
    if (priority > best[junction]) continue;

    settled++;
    if (onSettle?.(junction, priority) === true) break;

    // Try to improve every junction that has a road arriving here.
    for (let e = offsets[junction]; e < offsets[junction + 1]; e++) {
      const from = sources[e];
      const viaHere = priority + roadMinutes[e];
      if (viaHere < best[from]) {
        best[from] = viaHere;
        heap.push(from, viaHere);
      }
    }
  }
  return { minutes: best, settled };
}
