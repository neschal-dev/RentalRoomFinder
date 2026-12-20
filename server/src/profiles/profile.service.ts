import { Injectable } from '@nestjs/common';
import { clerk } from '../clerk/clerk.js';
import { db } from '../prisma/db.js';

export type Profile = {
  name: string;
  imageUrl: string | null;
  memberSince: string | null; // when they joined FindMeAPlace, an ISO date
};

const CACHE_MINUTES = 10;
const FALLBACK: Profile = {
  name: 'FindMeAPlace user',
  imageUrl: null,
  memberSince: null,
};

// The name and profile picture of a person, as they set them in Clerk. We do not copy them into our
// own table, so they are always current. Each answer is remembered for 10 minutes so an open
// chat does not ask Clerk every few seconds.
@Injectable()
export class ProfileService {
  private readonly cache = new Map<string, { at: number; profile: Profile }>();

  async get(userId: string): Promise<Profile> {
    const hit = this.cache.get(userId);
    if (hit && Date.now() - hit.at < CACHE_MINUTES * 60_000) return hit.profile;

    let profile = FALLBACK;
    try {
      const row = await db.orm.public.User.where({ id: userId }).first();
      if (row) {
        const person = await clerk.users.getUser(row.clerkId);
        const name = [person.firstName, person.lastName]
          .filter(Boolean)
          .join(' ')
          .trim();
        profile = {
          name: name || person.username || FALLBACK.name,
          imageUrl: person.imageUrl || null,
          memberSince: String(row.createdAt),
        };
      }
    } catch {
      // Clerk unreachable: show the generic name now and try again after the cache expires.
      return FALLBACK;
    }

    if (this.cache.size > 2000) this.cache.clear();
    this.cache.set(userId, { at: Date.now(), profile });
    return profile;
  }
}
