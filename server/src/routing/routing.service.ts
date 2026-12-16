import { existsSync } from 'node:fs';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { env } from '../env.js';
import { buildReverseAdjacency, type ReverseAdjacency } from './dijkstra.js';
import { buildGridIndex, nearestNode, type GridIndex } from './grid-index.js';
import { rankByTravelTime, type Candidate, type Ranked } from './rank.js';
import { loadRoadGraph, type RoadGraph } from './road-graph.js';

// Holds the road network in memory and answers "which rooms are quickest to reach from here?".
// The graph is read once when the server starts (see scripts/build-graph.mjs for how it is made).
@Injectable()
export class RoutingService implements OnModuleInit {
  private readonly logger = new Logger(RoutingService.name);
  private grid: GridIndex | null = null;
  private adjacency: ReverseAdjacency | null = null;

  onModuleInit(): void {
    if (!existsSync(env.graphFile)) {
      this.logger.warn(
        `Road graph not found at ${env.graphFile}. Travel-time search is off. ` +
          'Build it with: node scripts/build-graph.mjs',
      );
      return;
    }
    this.useGraph(loadRoadGraph(env.graphFile));
    this.logger.log(`Road graph loaded from ${env.graphFile}`);
  }

  // Makes a graph the one used for searches. Also used by tests to plug in a small made-up graph.
  useGraph(graph: RoadGraph): void {
    this.grid = buildGridIndex(graph);
    this.adjacency = buildReverseAdjacency(graph);
  }

  // false when no graph file was found at startup
  get isReady(): boolean {
    return this.grid !== null && this.adjacency !== null;
  }

  // Finds the road junction for a destination point. null if the point is off our map.
  snapDestination(lat: number, lon: number): number | null {
    if (this.grid === null) return null;
    return nearestNode(this.grid, lat, lon)?.index ?? null;
  }

  // The first `needed` candidates by travel time to the destination junction (see rank.ts).
  rank(
    destinationJunction: number,
    candidates: Candidate[],
    needed: number,
  ): Ranked[] {
    if (this.grid === null || this.adjacency === null) {
      throw new Error('The road graph is not loaded');
    }
    return rankByTravelTime(
      this.grid,
      this.adjacency,
      destinationJunction,
      candidates,
      needed,
    );
  }
}
