import { describe, expect, it } from 'vitest';
import { difference, fairPrice, median, type Rentable } from './fair-price.js';

const flat = (over: Partial<Rentable> = {}): Rentable => ({
  propertyType: 'flat',
  bedrooms: 1,
  sizeSqft: null,
  furnishing: 'none',
  hasParking: false,
  latitude: 27.7,
  longitude: 85.3,
  rentPrice: 15000,
  ...over,
});

describe('median', () => {
  it('takes the middle of an odd list and the average of an even one', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('difference', () => {
  it('is zero for identical listings and grows with each difference', () => {
    expect(difference(flat(), flat())).toBe(0);
    expect(difference(flat(), flat({ bedrooms: 2 }))).toBeGreaterThan(0);
    expect(difference(flat(), flat({ bedrooms: 3 }))).toBeGreaterThan(
      difference(flat(), flat({ bedrooms: 2 })),
    );
  });

  it('ignores size when one of them has none', () => {
    expect(difference(flat({ sizeSqft: 500 }), flat())).toBe(0);
    expect(
      difference(flat({ sizeSqft: 500 }), flat({ sizeSqft: 1000 })),
    ).toBeGreaterThan(0);
  });
});

describe('fairPrice', () => {
  const rents = [15000, 16000, 16000, 17000, 18000, 18000, 20000];
  const others = rents.map((rentPrice) => flat({ rentPrice }));

  it('labels a cheap listing below, an average one fair, a dear one above', () => {
    expect(fairPrice(flat({ rentPrice: 14000 }), others)).toEqual({
      label: 'below',
      benchmark: 17000,
      neighbours: 7,
    });
    expect(fairPrice(flat({ rentPrice: 17500 }), others).label).toBe('fair');
    expect(fairPrice(flat({ rentPrice: 21000 }), others).label).toBe('above');
  });

  it('is not fooled by one absurd rent among the neighbours', () => {
    const withSpam = [...others.slice(0, 6), flat({ rentPrice: 900000 })];
    expect(fairPrice(flat({ rentPrice: 17000 }), withSpam).benchmark).toBe(17000);
  });

  it('prefers the most similar listings when there are more than K', () => {
    const similar = Array.from({ length: 7 }, () => flat({ rentPrice: 10000 }));
    const different = Array.from({ length: 10 }, () =>
      flat({ rentPrice: 50000, bedrooms: 4, furnishing: 'full' }),
    );
    expect(fairPrice(flat(), [...different, ...similar]).benchmark).toBe(10000);
  });

  it('only compares the same kind of property', () => {
    const houses = others.map((o) => ({ ...o, propertyType: 'house' }));
    expect(fairPrice(flat(), houses).label).toBe('not_enough_data');
  });

  it('ignores listings far away', () => {
    const far = others.map((o) => ({ ...o, latitude: 28.5 }));
    expect(fairPrice(flat(), far).label).toBe('not_enough_data');
  });

  it('says not enough data with fewer than 3 neighbours', () => {
    expect(fairPrice(flat(), others.slice(0, 2))).toEqual({
      label: 'not_enough_data',
      benchmark: null,
      neighbours: 2,
    });
  });
});
