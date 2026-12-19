import { Injectable } from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import { db } from '../prisma/db.js';
import { fairPrice, type Rentable } from './fair-price.js';

// Compare against at most this many live listings of the same type (the newest ones).
const MAX_CANDIDATES = 1000;
// A saved result older than this is calculated again when the listing page is opened.
const STALE_HOURS = 24;

type Row = {
  id: string;
  propertyType: string;
  bedrooms: number;
  sizeSqft: number | null;
  furnishing: 'none' | 'semi' | 'full';
  parking: string;
  latitude: number;
  longitude: number;
  rentPrice: number;
};

// The database row, shaped the way the algorithm wants it.
function toRentable(row: Row): Rentable {
  return {
    propertyType: row.propertyType,
    bedrooms: row.bedrooms,
    sizeSqft: row.sizeSqft,
    furnishing: row.furnishing,
    hasParking: row.parking !== 'none',
    latitude: row.latitude,
    longitude: row.longitude,
    rentPrice: row.rentPrice,
  };
}

// Connects the pure fair-price function to the database: loads the neighbours,
// runs the algorithm, and saves the result on the listing so search never recomputes it.
@Injectable()
export class PricingService {
  // Works out and saves the fair price of one listing. Never throws: a price label is an
  // extra, so a failure here must not stop an owner from posting or editing.
  async refresh(id: string): Promise<void> {
    try {
      const target = await db.orm.public.Listing.where({ id }).first();
      if (!target) return;

      const now = Temporal.Now.instant();
      const others = await db.orm.public.Listing.where((l) =>
        and(
          l.status.eq('active'),
          l.expiresAt.gt(now),
          l.propertyType.eq(target.propertyType),
          l.id.neq(id), // never compare a listing with itself
        ),
      )
        .orderBy((l) => l.createdAt.desc())
        .limit(MAX_CANDIDATES)
        .all();

      const result = fairPrice(toRentable(target), others.map(toRentable));

      await db.orm.public.Listing.where({ id }).update({
        benchmarkPrice: result.benchmark,
        fairPriceLabel: result.label,
        comparableCount: result.neighbours,
        fairPriceUpdatedAt: now,
      });
    } catch (error) {
      console.warn(`Fair price for ${id} failed:`, (error as Error).message);
    }
  }

  // True when the saved result is missing or older than a day.
  isStale(listing: { fairPriceUpdatedAt: unknown }): boolean {
    if (!listing.fairPriceUpdatedAt) return true;
    const savedAt = new Date(String(listing.fairPriceUpdatedAt)).getTime();
    return Date.now() - savedAt > STALE_HOURS * 3_600_000;
  }

  // Calculates every live listing again (used by the seed script). Returns how many.
  async refreshAll(): Promise<number> {
    const rows = await db.orm.public.Listing.where({ status: 'active' }).all();
    for (const row of rows) await this.refresh(row.id);
    return rows.length;
  }
}
