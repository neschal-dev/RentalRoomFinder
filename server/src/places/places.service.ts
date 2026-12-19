import { Injectable, Logger } from '@nestjs/common';
import { env } from '../env.js';
import { mapPhoton, VALLEY, type PlaceSuggestion } from './photon.js';

const CACHE_MINUTES = 10;
const MAX_CACHED = 500;
const PER_MINUTE = 40; // requests one visitor may make in a minute

// Suggests place names as the visitor types. It asks the Photon search service, which is
// built for this, and keeps recent answers so the same letters are never asked twice.
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);
  private readonly cache = new Map<string, { at: number; found: PlaceSuggestion[] }>();
  private readonly visits = new Map<string, number[]>();

  // False when this visitor has asked too often. Protects the free service we depend on.
  allow(visitor: string): boolean {
    const now = Date.now();
    const recent = (this.visits.get(visitor) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= PER_MINUTE) return false;
    recent.push(now);
    this.visits.set(visitor, recent);
    if (this.visits.size > 5000) this.visits.clear(); // never grows without limit
    return true;
  }

  async search(raw: string): Promise<PlaceSuggestion[]> {
    const q = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (q.length < 2) return [];

    const key = q.toLowerCase();
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MINUTES * 60_000) return hit.found;

    const url = new URL(env.placesSearchUrl);
    url.searchParams.set('q', q);
    url.searchParams.set('limit', '12'); // more than shown, because some are dropped
    url.searchParams.set('lang', 'en');
    // bbox is west,south,east,north. The lat/lon pull the middle of the valley to the top.
    url.searchParams.set(
      'bbox',
      `${VALLEY.west},${VALLEY.south},${VALLEY.east},${VALLEY.north}`,
    );
    url.searchParams.set('lat', '27.69');
    url.searchParams.set('lon', '85.33');

    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'FindMeAPlace-student-project' },
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const found = mapPhoton(await response.json());

      if (this.cache.size >= MAX_CACHED) {
        // Forget the oldest answer (a Map keeps the order things were added).
        this.cache.delete(this.cache.keys().next().value!);
      }
      this.cache.set(key, { at: Date.now(), found });
      return found;
    } catch (error) {
      // Suggestions are a nice extra. If the service is down the site still works, so an
      // empty list is returned instead of an error.
      this.logger.warn(`Place search failed for "${q}": ${(error as Error).message}`);
      return [];
    }
  }
}
