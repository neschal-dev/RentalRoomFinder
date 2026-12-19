import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mapPhoton } from './photon.js';
import { PlacesService } from './places.service.js';

// What Photon sends back, cut down to the parts we use.
const feature = (
  name: string,
  lon: number,
  lat: number,
  extra: Record<string, string> = {},
) => ({
  geometry: { coordinates: [lon, lat] },
  properties: { name, ...extra },
});

describe('mapPhoton', () => {
  it('keeps name, nearby names and rounded coordinates', () => {
    const out = mapPhoton({
      features: [
        feature('Tribhuvan University', 85.28972, 27.68061, {
          locality: 'Kirtipur',
          city: 'Kathmandu',
        }),
      ],
    });
    expect(out).toEqual([
      {
        name: 'Tribhuvan University',
        detail: 'Kirtipur, Kathmandu',
        latitude: 27.68061,
        longitude: 85.28972,
      },
    ]);
  });

  it('drops places outside the valley, nameless ones and repeats', () => {
    const out = mapPhoton({
      features: [
        feature('Pokhara Lakeside', 83.95, 28.2), // far outside
        { geometry: { coordinates: [85.3, 27.7] }, properties: {} }, // no name
        feature('Patan Hospital', 85.3217, 27.6683),
        feature('Patan Hospital', 85.32171, 27.66831), // the same hospital drawn twice
      ],
    });
    expect(out.map((p) => p.name)).toEqual(['Patan Hospital']);
  });

  it('survives an answer in an unexpected shape', () => {
    expect(mapPhoton(null)).toEqual([]);
    expect(mapPhoton({ features: 'nope' })).toEqual([]);
    expect(mapPhoton({ features: [{ properties: { name: 'X' } }] })).toEqual([]);
  });
});

describe('PlacesService', () => {
  const answer = { features: [feature('Thamel', 85.3123, 27.7154)] };
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn(async () => ({ ok: true, json: async () => answer }));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks the search service once and then answers from its memory', async () => {
    const service = new PlacesService();
    expect(await service.search('thamel')).toHaveLength(1);
    expect(await service.search('  THAMEL ')).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(url.searchParams.get('q')).toBe('thamel');
    expect(url.searchParams.get('bbox')).toBe('85.15,27.55,85.62,27.85');
  });

  it('does not ask for fewer than 2 letters', async () => {
    const service = new PlacesService();
    expect(await service.search('t')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns an empty list, not an error, when the service is down', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const service = new PlacesService();
    expect(await service.search('kirtipur')).toEqual([]);
  });

  it('stops a visitor who asks too often', () => {
    const service = new PlacesService();
    const results = Array.from({ length: 41 }, () => service.allow('1.2.3.4'));
    expect(results.filter(Boolean)).toHaveLength(40);
    expect(service.allow('5.6.7.8')).toBe(true);
  });
});
