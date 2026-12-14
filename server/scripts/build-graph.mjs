// Builds the road graph that Dijkstra runs on, from the OpenStreetMap files in data/osm/.
//
// Run it from the server folder:
//   node scripts/build-graph.mjs                 (reads data/osm, writes data/graph.json)
//   node scripts/build-graph.mjs <inDir> <outFile>
//
// A graph is junctions (nodes) joined by road pieces (edges).
// Every edge has a weight: the minutes it takes to drive along it.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Assumed driving speed in km/h per road type. Roads with a maxspeed tag use that value instead.
// These are guesses for city traffic; we check them against real timed trips later.
export const SPEED_KMH = {
  trunk: 40,
  primary: 35,
  secondary: 30,
  tertiary: 25,
  unclassified: 20,
  residential: 20,
  service: 10,
  living_street: 10,
};
const DEFAULT_SPEED_KMH = 15; // a road type that is not in the table

// 1. Loads every .json file in a folder and returns the roads ("ways") without duplicates.
// A road that crosses the edge of two map tiles appears in both files, so we keep one copy per id.
export function readWays(dir) {
  const ways = new Map();
  for (const file of readdirSync(dir).filter((name) =>
    name.endsWith('.json'),
  )) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    for (const element of data.elements) {
      if (element.type === 'way' && element.nodes && element.geometry) {
        ways.set(element.id, element);
      }
    }
  }
  return [...ways.values()];
}

// 2. How fast we assume traffic moves on this road, in km/h.
// Uses the road's own maxspeed tag when it is a plain number like "40"; otherwise the table above.
export function speedFor(tags) {
  const tagged = Number.parseFloat(tags.maxspeed);
  if (Number.isFinite(tagged) && tagged > 0 && !/mph/i.test(tags.maxspeed)) {
    return tagged;
  }
  return SPEED_KMH[tags.highway] ?? DEFAULT_SPEED_KMH;
}

// 3. Distance in km between two points on the earth (the haversine formula).
// It treats the earth as a sphere, which is accurate enough for city distances.
export function distanceKm(a, b) {
  const EARTH_RADIUS_KM = 6371;
  const toRad = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// 4. Which way(s) a road can be driven: 'forward', 'backward' or 'both'.
// oneway=yes: only in the drawn direction; oneway=-1: only against it; roundabouts are one-way too.
export function directionOf(tags) {
  if (
    tags.oneway === 'yes' ||
    tags.oneway === '1' ||
    tags.junction === 'roundabout'
  ) {
    return 'forward';
  }
  if (tags.oneway === '-1') return 'backward';
  return 'both';
}

// 5. Turns the roads into nodes and edges.
// Walks each road point by point; every pair of neighbouring points becomes one edge
// (two edges, one per direction, on a two-way road).
export function buildGraph(ways) {
  const nodes = new Map(); // OSM node id -> { lat, lon }
  const edges = []; // { from, to, minutes } using OSM node ids

  for (const way of ways) {
    const speed = speedFor(way.tags);
    const direction = directionOf(way.tags);

    for (let i = 0; i < way.nodes.length; i++) {
      nodes.set(way.nodes[i], way.geometry[i]);
    }
    for (let i = 0; i < way.nodes.length - 1; i++) {
      const from = way.nodes[i];
      const to = way.nodes[i + 1];
      if (from === to) continue;
      const minutes =
        (distanceKm(way.geometry[i], way.geometry[i + 1]) / speed) * 60;
      if (direction !== 'backward') edges.push({ from, to, minutes });
      if (direction !== 'forward') edges.push({ from: to, to: from, minutes });
    }
  }
  return { nodes, edges };
}

// 6. Keeps only the biggest connected part of the network.
// Small isolated road pieces (a private lane that touches nothing) cannot be reached from the rest,
// so a room snapped to one would get no travel time. Connection here ignores one-way direction.
export function keepLargestComponent({ nodes, edges }) {
  const neighbours = new Map();
  for (const { from, to } of edges) {
    if (!neighbours.has(from)) neighbours.set(from, []);
    if (!neighbours.has(to)) neighbours.set(to, []);
    neighbours.get(from).push(to);
    neighbours.get(to).push(from);
  }

  const seen = new Set();
  let largest = new Set();
  for (const start of neighbours.keys()) {
    if (seen.has(start)) continue;
    // Flood out from `start` to collect everything connected to it.
    const component = new Set([start]);
    const stack = [start];
    seen.add(start);
    while (stack.length > 0) {
      const current = stack.pop();
      for (const next of neighbours.get(current)) {
        if (!seen.has(next)) {
          seen.add(next);
          component.add(next);
          stack.push(next);
        }
      }
    }
    if (component.size > largest.size) largest = component;
  }

  const keptNodes = new Map([...nodes].filter(([id]) => largest.has(id)));
  const keptEdges = edges.filter((edge) => largest.has(edge.from));
  return { nodes: keptNodes, edges: keptEdges };
}

// 7. Packs the graph into compact lists. Junctions get numbers 0, 1, 2, ... in the order they
// are stored; edges refer to those numbers, which is faster and smaller than OSM's long ids.
export function packGraph({ nodes, edges }) {
  const osmIds = [...nodes.keys()];
  const indexOf = new Map(osmIds.map((id, index) => [id, index]));
  return {
    osmIds,
    lat: osmIds.map((id) => nodes.get(id).lat),
    lon: osmIds.map((id) => nodes.get(id).lon),
    edgeFrom: edges.map((edge) => indexOf.get(edge.from)),
    edgeTo: edges.map((edge) => indexOf.get(edge.to)),
    edgeMinutes: edges.map((edge) => Math.round(edge.minutes * 10000) / 10000),
  };
}

function main() {
  const inDir = process.argv[2] ?? 'data/osm';
  const outFile = process.argv[3] ?? 'data/graph.json';

  const ways = readWays(inDir);
  console.log(`roads read:        ${ways.length}`);

  const full = buildGraph(ways);
  console.log(`junctions (all):   ${full.nodes.size}`);
  console.log(`edges (all):       ${full.edges.length}`);

  const main = keepLargestComponent(full);
  console.log(`junctions (main):  ${main.nodes.size}`);
  console.log(`edges (main):      ${main.edges.length}`);
  const dropped = full.nodes.size - main.nodes.size;
  console.log(`dropped as islands: ${dropped} junctions`);

  const packed = packGraph(main);
  writeFileSync(outFile, JSON.stringify(packed));
  console.log(`written: ${outFile}`);
}

// Run main() only when this file is started directly, not when another file imports its functions.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
