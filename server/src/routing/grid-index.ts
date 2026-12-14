import { distanceKm } from './geo.js';
import type { RoadGraph } from './road-graph.js';

// The map is cut into square cells of this many degrees (about 200 m in Kathmandu).
const CELL_DEGREES = 0.002;
const KM_PER_DEGREE = 111.19;

// A point further than this from every junction is "off the map" (a destination outside our cities).
export const MAX_SNAP_KM = 0.3;

export type GridIndex = {
  graph: RoadGraph;
  cells: Map<number, number[]>; // cell number -> the junctions inside that cell
};

export type SnapResult = {
  index: number; // junction number in the graph (what Dijkstra uses)
  osmId: number; // OpenStreetMap id of that junction (what we store as nearestNodeId)
  distanceKm: number; // how far the point is from the junction
};

// Which cell a point falls in. Row and column are folded into one number so it can be a Map key.
function cellKey(row: number, col: number): number {
  return row * 100000 + col;
}
const rowOf = (lat: number) => Math.floor(lat / CELL_DEGREES);
const colOf = (lon: number) => Math.floor(lon / CELL_DEGREES);

// 1. Puts every junction into its cell, once, when the server starts.
export function buildGridIndex(graph: RoadGraph): GridIndex {
  const cells = new Map<number, number[]>();
  for (let i = 0; i < graph.osmIds.length; i++) {
    const key = cellKey(rowOf(graph.lat[i]), colOf(graph.lon[i]));
    const bucket = cells.get(key);
    if (bucket) bucket.push(i);
    else cells.set(key, [i]);
  }
  return { graph, cells };
}

// 2. Finds the junction nearest to a point, or null if none is within maxKm.
// It looks at the point's own cell first, then at rings of cells further out, and stops as soon as
// the best junction found is closer than anything an unchecked ring could still hold.
export function nearestNode(
  grid: GridIndex,
  lat: number,
  lon: number,
  maxKm: number = MAX_SNAP_KM,
): SnapResult | null {
  const { graph, cells } = grid;
  // The narrowest side of a cell in km (a degree of longitude is shorter than one of latitude).
  const cellKm =
    CELL_DEGREES * KM_PER_DEGREE * Math.min(1, Math.cos((lat * Math.PI) / 180));
  const maxRing = Math.ceil(maxKm / cellKm) + 1;
  const centerRow = rowOf(lat);
  const centerCol = colOf(lon);

  let best = null as SnapResult | null;
  for (let ring = 0; ring <= maxRing; ring++) {
    // The cells exactly `ring` steps away from the centre cell form a square outline.
    for (let row = centerRow - ring; row <= centerRow + ring; row++) {
      const onEdgeRow = row === centerRow - ring || row === centerRow + ring;
      // Top and bottom rows of the outline are complete; the rows between only have their two ends.
      const step = onEdgeRow || ring === 0 ? 1 : 2 * ring;
      for (let col = centerCol - ring; col <= centerCol + ring; col += step) {
        for (const i of cells.get(cellKey(row, col)) ?? []) {
          const d = distanceKm(
            { lat, lon },
            { lat: graph.lat[i], lon: graph.lon[i] },
          );
          if (best === null || d < best.distanceKm) {
            best = { index: i, osmId: graph.osmIds[i], distanceKm: d };
          }
        }
      }
    }
    // Everything within `ring` cells of the point has been checked, so nothing unchecked is
    // closer than ring * cellKm. If the best found is already inside that, it cannot be beaten.
    if (best !== null && best.distanceKm <= ring * cellKm) break;
  }
  return best !== null && best.distanceKm <= maxKm ? best : null;
}
