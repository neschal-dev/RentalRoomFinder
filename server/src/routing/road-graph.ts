import { readFileSync } from 'node:fs';

// The road network as built by scripts/build-graph.mjs.
// Junction number i has OSM id osmIds[i] and the position (lat[i], lon[i]).
// Edge number k goes from junction edgeFrom[k] to junction edgeTo[k] and takes edgeMinutes[k] minutes.
export type RoadGraph = {
  osmIds: number[];
  lat: number[];
  lon: number[];
  edgeFrom: number[];
  edgeTo: number[];
  edgeMinutes: number[];
};

// Reads the graph file made by `node scripts/build-graph.mjs`.
export function loadRoadGraph(file: string): RoadGraph {
  return JSON.parse(readFileSync(file, 'utf8')) as RoadGraph;
}
