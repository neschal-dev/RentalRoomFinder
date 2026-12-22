import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, or } from '@prisma/orm-postgres/orm-client';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { db } from '../prisma/db.js';
import { ProfileService } from '../profiles/profile.service.js';
import { PricingService } from '../pricing/pricing.service.js';
import { RoutingService } from '../routing/routing.service.js';
import type { CreateListingDto } from './dto/create-listing.dto.js';
import type { SearchListingsDto } from './dto/search-listings.dto.js';
import type { UpdateListingDto } from './dto/update-listing.dto.js';
import {
  CLEARABLE_FIELDS,
  DEFAULT_PAGE_SIZE,
  LISTING_DURATION_DAYS,
  MY_LISTINGS_LIMIT,
} from './listings.constants.js';
import { toOwnerView, toPublicCard, toPublicDetail } from './listings.views.js';
import { assertMediaRules } from './media-rules.js';

// Makes text safe to put inside a LIKE pattern: "50%" must not mean "50 and anything".
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

// The moment, in `days` days from now, when a listing stops being shown.
function expiryFromNow(days: number) {
  return Temporal.Now.instant().add({ hours: days * 24 });
}

// Travel-time search ranks at most this many matching listings (the newest ones if there are more).
const MAX_RANKED_LISTINGS = 5000;

@Injectable()
export class ListingsService {
  constructor(
    @Inject(RoutingService) private readonly routing: RoutingService,
    @Inject(PricingService) private readonly pricing: PricingService,
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  // -------------------------------------------------------------------------
  // Create
  // -------------------------------------------------------------------------

  async create(user: LocalUser, input: CreateListingDto) {
    const facilityIds = [...new Set(input.facilityIds ?? [])];
    await this.assertFacilitiesExist(facilityIds);
    // A new listing must come with its photos (checked before anything is saved).
    assertMediaRules(input.media ?? []);

    const listingId = await db.transaction(async (tx) => {
      const listing = await tx.orm.public.Listing.create({
        ownerId: user.id,
        title: input.title,
        description: input.description,
        propertyType: input.propertyType,
        bedrooms: input.bedrooms,
        sizeSqft: input.sizeSqft ?? null,
        furnishing: input.furnishing ?? 'none',
        parking: input.parking ?? 'none',
        smokingAllowed: input.smokingAllowed ?? false,
        alcoholAllowed: input.alcoholAllowed ?? false,
        petsAllowed: input.petsAllowed ?? false,
        rentPrice: input.rentPrice,
        city: input.city,
        area: input.area,
        latitude: input.latitude,
        longitude: input.longitude,
        showExactLocation: input.showExactLocation ?? false,
        availableFrom: Temporal.PlainDate.from(input.availableFrom),
        // Posting is free: a new listing goes live at once and stays visible for 30 days.
        status: 'active',
        expiresAt: expiryFromNow(LISTING_DURATION_DAYS),
      });

      for (const facilityId of facilityIds) {
        await tx.orm.public.ListingFacility.create({
          listingId: listing.id,
          facilityId,
        });
      }

      const media = input.media ?? [];
      for (const [index, item] of media.entries()) {
        await tx.orm.public.ListingMedia.create({
          listingId: listing.id,
          url: item.url,
          mediaType: item.mediaType,
          sortOrder: index,
        });
      }

      return listing.id;
    });

    await this.pricing.refresh(listingId);
    return this.getFull(listingId);
  }

  // -------------------------------------------------------------------------
  // Read
  // -------------------------------------------------------------------------

  // Public search page. Only listings that are active and not expired.
  async search(query: SearchListingsDto) {
    // Missing query values fall back to defaults.
    const hasDestination =
      query.destLat !== undefined || query.destLng !== undefined;
    if (
      hasDestination &&
      (query.destLat === undefined || query.destLng === undefined)
    ) {
      throw new BadRequestException(
        'destLat and destLng must be sent together',
      );
    }
    if (hasDestination && query.sort && query.sort !== 'travel_time') {
      throw new BadRequestException(
        'With a destination, rooms are sorted by travel time. Remove "sort" or use sort=travel_time',
      );
    }
    if (query.sort === 'travel_time' && !hasDestination) {
      throw new BadRequestException(
        'sort=travel_time needs a destination (destLat and destLng)',
      );
    }
    if (query.maxTravelMinutes !== undefined && !hasDestination) {
      throw new BadRequestException(
        'maxTravelMinutes needs a destination (destLat and destLng)',
      );
    }
    const sort = hasDestination ? 'travel_time' : (query.sort ?? 'newest');
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;

    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException(
        'minPrice must not be greater than maxPrice',
      );
    }

    const now = Temporal.Now.instant();

    const filtered = db.orm.public.Listing.where((l) => {
      const conditions = [l.status.eq('active'), l.expiresAt.gt(now)];

      if (query.city) conditions.push(l.city.eq(query.city));
      if (query.area)
        conditions.push(l.area.ilike(`%${escapeLike(query.area)}%`));
      if (query.propertyType)
        conditions.push(l.propertyType.eq(query.propertyType));
      if (query.minPrice !== undefined)
        conditions.push(l.rentPrice.gte(query.minPrice));
      if (query.maxPrice !== undefined)
        conditions.push(l.rentPrice.lte(query.maxPrice));
      if (query.bedrooms !== undefined)
        conditions.push(l.bedrooms.gte(query.bedrooms));
      if (query.furnishing) conditions.push(l.furnishing.eq(query.furnishing));
      if (query.parking) conditions.push(l.parking.eq(query.parking));
      // "?petsAllowed=true" means "must allow pets". "false" adds no filter,
      // because a listing that allows pets is still fine for someone without a pet.
      if (query.petsAllowed) conditions.push(l.petsAllowed.eq(true));
      if (query.smokingAllowed) conditions.push(l.smokingAllowed.eq(true));
      if (query.alcoholAllowed) conditions.push(l.alcoholAllowed.eq(true));

      return and(...conditions);
    });

    const { total } = await filtered.aggregate((a) => ({ total: a.count() }));

    // With a destination: the matching rooms, quickest to reach first.
    // Rooms we cannot work out a travel time for (no road nearby, cut off by one-way roads) are not
    // hidden: they come after all the others, newest first, with travelMinutes null.
    if (sort === 'travel_time') {
      if (!this.routing.isReady) {
        throw new ServiceUnavailableException(
          'Travel-time search is not available right now',
        );
      }
      const destination = this.routing.snapDestination(
        query.destLat!,
        query.destLng!,
      );
      if (destination === null) {
        throw new BadRequestException(
          'That destination is outside the area we cover (Kathmandu, Bhaktapur and Banepa)',
        );
      }

      // Newest first, so rooms without a travel time are listed newest first too.
      const rows = await filtered
        .orderBy([(l) => l.createdAt.desc(), (l) => l.id.asc()])
        .include('media', (m) => m.orderBy((x) => x.sortOrder.asc()).limit(1))
        .limit(MAX_RANKED_LISTINGS)
        .all();

      const offset = (page - 1) * pageSize;
      const limit = query.maxTravelMinutes;
      const candidates = rows.map((row) => ({
        id: row.id,
        lat: row.latitude,
        lon: row.longitude,
      }));
      // With a time limit every room must be ranked (not only the first page), because the
      // number of rooms inside the limit is not known until they are all worked out.
      const ranked = this.routing.rank(
        destination,
        candidates,
        limit === undefined ? offset + pageSize : candidates.length,
      );
      const inside =
        limit === undefined
          ? ranked
          : ranked.filter((r) => r.minutes !== null && r.minutes <= limit);
      const matching = limit === undefined ? total : inside.length;

      const byId = new Map(rows.map((row) => [row.id, row]));
      return {
        items: inside
          .slice(offset, offset + pageSize)
          .map(({ id, minutes }) => {
            const row = byId.get(id)!;
            return {
              ...toPublicCard(row),
              cover: row.media[0] ?? null,
              travelMinutes: minutes,
            };
          }),
        page,
        pageSize,
        total: matching,
        totalPages: Math.ceil(matching / pageSize),
      };
    }

    // The id is the last sort key so listings with equal price or time keep a stable order
    // between pages.
    const items = await filtered
      .orderBy(
        sort === 'price_asc'
          ? [(l) => l.rentPrice.asc(), (l) => l.id.asc()]
          : sort === 'price_desc'
            ? [(l) => l.rentPrice.desc(), (l) => l.id.asc()]
            : [(l) => l.createdAt.desc(), (l) => l.id.asc()],
      )
      // Each card shows only the first photo.
      .include('media', (m) => m.orderBy((x) => x.sortOrder.asc()).limit(1))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all();

    return {
      items: items.map((row) => ({
        ...toPublicCard(row),
        cover: row.media[0] ?? null,
      })),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  // One listing page for the public. Hidden, expired and removed listings look like they do not exist.
  // One query loads the listing and its relations together, with the visibility rules in the filter,
  // so the listing cannot change status between a check and a second read.
  async findPublic(id: string) {
    const now = Temporal.Now.instant();
    const row = await db.orm.public.Listing.where((l) =>
      and(l.id.eq(id), l.status.eq('active'), l.expiresAt.gt(now)),
    )
      .include('media', (m) => m.orderBy((x) => x.sortOrder.asc()))
      .include('facilities', (f) => f.include('facility'))
      .first();

    if (!row) {
      throw new NotFoundException('Listing not found');
    }
    // A saved fair price older than a day is calculated again, because other listings came and went.
    if (this.pricing.isStale(row)) {
      await this.pricing.refresh(id);
      const fresh = await db.orm.public.Listing.where({ id })
        .include('media', (m) => m.orderBy((x) => x.sortOrder.asc()))
        .include('facilities', (f) => f.include('facility'))
        .first();
      if (fresh) return this.withOwner(fresh);
    }
    return this.withOwner(row);
  }

  // The public detail plus "who listed it": the owner's name, picture and join date.
  // The name is public on purpose (like "Hosted by" on other sites). Their contact details are not.
  private async withOwner<
    Row extends Parameters<typeof toPublicDetail>[0] & { ownerId: string },
  >(row: Row) {
    const owner = await this.profiles.get(row.ownerId);
    return { ...toPublicDetail(row), owner };
  }

  // The facilities an owner can tick on the listing form (WiFi, water ...), A to Z.
  async findFacilities() {
    return db.orm.public.Facility.orderBy((f) => f.name.asc()).all();
  }

  // Everything the logged-in user has posted, in every status except removed.
  async findMine(user: LocalUser) {
    const rows = await db.orm.public.Listing.where((l) =>
      // A listing the owner deleted is gone for them. One an admin removed has a reason,
      // and stays in the list so the owner can read it.
      and(
        l.ownerId.eq(user.id),
        or(l.status.neq('removed'), l.hiddenReason.isNotNull()),
      ),
    )
      .orderBy([(l) => l.createdAt.desc(), (l) => l.id.asc()])
      .include('media', (m) => m.orderBy((x) => x.sortOrder.asc()))
      .include('facilities', (f) => f.include('facility'))
      .limit(MY_LISTINGS_LIMIT)
      .all();

    return rows.map((row) => toOwnerView(row));
  }

  // -------------------------------------------------------------------------
  // Update / delete (owner only)
  // -------------------------------------------------------------------------

  async update(user: LocalUser, id: string, input: UpdateListingDto) {
    // PartialType makes every field optional, and "optional" also lets null through validation.
    // Reject null for fields that must always have a value, so it never reaches the database.
    for (const [key, value] of Object.entries(input)) {
      if (value === null && !CLEARABLE_FIELDS.includes(key)) {
        throw new BadRequestException(`${key} must not be null`);
      }
    }

    await this.assertOwner(user, id);

    // Sending a new media list replaces the old one, so the new list must follow the rules too.
    if (input.media) {
      assertMediaRules(input.media);
    }

    const facilityIds = input.facilityIds
      ? [...new Set(input.facilityIds)]
      : undefined;
    if (facilityIds) {
      await this.assertFacilitiesExist(facilityIds);
    }

    // Only the fields the owner actually sent. Things like status or fair price are not in the
    // DTO, so the validation step rejects them before they get here.
    const {
      facilityIds: _facilityIds,
      media,
      availableFrom,
      ...fields
    } = input;
    // The validation step can leave unsent fields as undefined. Keep only the real values.
    const sent = Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== undefined),
    );
    const changes = {
      ...sent,
      ...(availableFrom !== undefined && {
        availableFrom: Temporal.PlainDate.from(availableFrom),
      }),
    };

    await db.transaction(async (tx) => {
      if (Object.keys(changes).length > 0) {
        // Owner id is in the filter too, so even a bug above cannot touch someone else's listing.
        await tx.orm.public.Listing.where((l) =>
          and(l.id.eq(id), l.ownerId.eq(user.id)),
        ).update(changes);
      }

      // Sending a new list replaces the old one. Leaving it out keeps the old one.
      if (facilityIds) {
        await tx.orm.public.ListingFacility.where({
          listingId: id,
        }).deleteAll();
        for (const facilityId of facilityIds) {
          await tx.orm.public.ListingFacility.create({
            listingId: id,
            facilityId,
          });
        }
      }

      if (media) {
        await tx.orm.public.ListingMedia.where({ listingId: id }).deleteAll();
        for (const [index, item] of media.entries()) {
          await tx.orm.public.ListingMedia.create({
            listingId: id,
            url: item.url,
            mediaType: item.mediaType,
            sortOrder: index,
          });
        }
      }
    });

    // Rent, place, size or bedrooms may have changed, so the fair price may have too.
    await this.pricing.refresh(id);
    return this.getFull(id);
  }

  // "Delete" keeps the row and marks it removed. Payments and reports still point at it.
  async remove(user: LocalUser, id: string) {
    await this.assertOwner(user, id);

    await db.orm.public.Listing.where((l) =>
      and(l.id.eq(id), l.ownerId.eq(user.id)),
    ).update({
      status: 'removed',
      hiddenReason: null,
    });
  }

  // Puts a listing back online for another 30 days. Free.
  // Allowed when the listing has ended: marked "expired", past its end date, or (an older
  // listing from when posting needed payment) still waiting for payment.
  // A listing hidden by a moderator is not "ended", so it cannot be brought back this way.
  async renew(user: LocalUser, id: string) {
    await this.assertOwner(user, id);
    const listing = await db.orm.public.Listing.where({ id }).first();

    const pastEndDate =
      listing?.status === 'active' &&
      listing.expiresAt !== null &&
      new Date(listing.expiresAt.toString()).getTime() <= Date.now();
    const ended =
      listing?.status === 'expired' ||
      listing?.status === 'pending_payment' ||
      pastEndDate;
    if (!ended) {
      throw new BadRequestException('This listing is already live');
    }

    await db.orm.public.Listing.where((l) =>
      and(l.id.eq(id), l.ownerId.eq(user.id)),
    ).update({
      status: 'active',
      expiresAt: expiryFromNow(LISTING_DURATION_DAYS),
    });
    await this.pricing.refresh(id); // it is a neighbour again, and the market has moved
    return this.getFull(id);
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  // 404 when the listing does not exist (or was removed), 403 when it belongs to someone else.
  private async assertOwner(user: LocalUser, id: string) {
    const listing = await db.orm.public.Listing.where((l) =>
      and(l.id.eq(id), l.status.neq('removed')),
    ).first();

    if (!listing) {
      throw new NotFoundException('Listing not found');
    }
    if (listing.ownerId !== user.id) {
      throw new ForbiddenException('You can only change your own listings');
    }
  }

  private async assertFacilitiesExist(facilityIds: string[]) {
    if (facilityIds.length === 0) return;

    const found = await db.orm.public.Facility.where((f) =>
      f.id.in(facilityIds),
    ).all();
    if (found.length !== facilityIds.length) {
      throw new BadRequestException('One or more facilityIds do not exist');
    }
  }

  // The listing with its photos and facility names.
  private async getFull(id: string) {
    const row = await db.orm.public.Listing.where({ id })
      .include('media', (m) => m.orderBy((x) => x.sortOrder.asc()))
      .include('facilities', (f) => f.include('facility'))
      .first();

    if (!row) {
      throw new NotFoundException('Listing not found');
    }
    return toOwnerView(row);
  }
}
