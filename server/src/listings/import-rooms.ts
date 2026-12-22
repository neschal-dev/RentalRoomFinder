// The logic of "pnpm import-rooms": reads the spreadsheet, checks every row with the same rules
// as the website, and posts each room under its real owner's account. The things that need the
// outside world (Clerk, Cloudinary, the database) are passed in, so this file can be tested.

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateListingDto } from './dto/create-listing.dto.js';
import { MIN_PHOTOS } from './listings.constants.js';

export type Row = Record<string, string>;

// Splits CSV text into one object per line, using the first line as the column names.
// Handles "quoted, values", doubled quotes inside them, and the extras Excel adds.
export function parseCsv(text: string): Row[] {
  const lines: string[][] = [];
  let line: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < source.length; i++) {
    const c = source[i]!;
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      line.push(cell);
      cell = '';
    } else if (c === '\n') {
      line.push(cell);
      lines.push(line);
      line = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  line.push(cell);
  lines.push(line);

  const [header = [], ...body] = lines.filter((l) => l.some((v) => v.trim()));
  const names = header.map((n) => n.trim().toLowerCase());
  return body.map((values) =>
    Object.fromEntries(names.map((n, i) => [n, (values[i] ?? '').trim()])),
  );
}

// "a.jpg; b.jpg" -> ['a.jpg', 'b.jpg']
export const list = (value = '') =>
  value
    .split(';')
    .map((v) => v.trim())
    .filter(Boolean);

const number = (value: string | undefined) =>
  value ? Number(value) : undefined;
const yes = (value = '') => ['yes', 'true', '1'].includes(value.toLowerCase());

// Turns one row into what the website would have sent. Photos are added after uploading.
function toListing(row: Row, today: string) {
  return {
    title: row['title'],
    description: row['description'],
    propertyType: row['type']?.toLowerCase(),
    bedrooms: number(row['bedrooms']) ?? 1,
    sizeSqft: number(row['size_sqft']),
    furnishing: row['furnishing']?.toLowerCase() || undefined,
    parking: row['parking']?.toLowerCase() || undefined,
    smokingAllowed: yes(row['smoking']),
    alcoholAllowed: yes(row['alcohol']),
    petsAllowed: yes(row['pets']),
    rentPrice: number(row['rent']),
    city: row['city'],
    area: row['area'],
    latitude: number(row['latitude']),
    longitude: number(row['longitude']),
    showExactLocation: yes(row['show_exact_location']),
    availableFrom: row['available_from'] || today,
  };
}

export type ImportTools = {
  findOwnerId(email: string): Promise<string | null>; // null: nobody has signed up with it
  alreadyPosted(ownerId: string, title: string): Promise<boolean>;
  facilityId(name: string): Promise<string | null>;
  photoExists(file: string): boolean;
  uploadPhoto(file: string): Promise<string>; // returns the photo's web address
  create(ownerId: string, listing: CreateListingDto): Promise<void>;
};

export type RowResult = {
  line: number; // line in the spreadsheet, counting the header as 1
  title: string;
  status: 'added' | 'ready' | 'skipped';
  problems: string[];
};

// Checks and posts the rows one by one. A bad row is reported and the others still go in.
// With dryRun nothing is uploaded or saved: rows that would work come back as "ready".
export async function importRooms(
  rows: Row[],
  tools: ImportTools,
  { dryRun, today }: { dryRun: boolean; today: string },
): Promise<RowResult[]> {
  const results: RowResult[] = [];

  for (const [index, row] of rows.entries()) {
    const problems: string[] = [];
    const title = row['title'] ?? '';
    const done = (status: RowResult['status']) =>
      results.push({ line: index + 2, title, status, problems });

    try {
      const email = row['email'] ?? '';
      const ownerId = email ? await tools.findOwnerId(email) : null;
      if (!ownerId) {
        problems.push(
          email
            ? `${email} has not signed up on the site (or is suspended)`
            : 'email is empty',
        );
      }

      const photos = list(row['photos']);
      if (photos.length < MIN_PHOTOS) {
        problems.push(`needs at least ${MIN_PHOTOS} photos`);
      }
      for (const file of photos) {
        if (!tools.photoExists(file)) problems.push(`photo not found: ${file}`);
      }

      const facilityIds: string[] = [];
      for (const name of list(row['facilities'])) {
        const id = await tools.facilityId(name);
        if (id) facilityIds.push(id);
        else problems.push(`unknown facility: ${name}`);
      }

      const listing = plainToInstance(CreateListingDto, {
        ...toListing(row, today),
        facilityIds,
      });
      for (const error of await validate(listing)) {
        problems.push(...Object.values(error.constraints ?? {}));
      }

      if (ownerId && (await tools.alreadyPosted(ownerId, listing.title))) {
        problems.push('this owner already has a listing with this title');
      }

      if (!ownerId || problems.length > 0) {
        done('skipped');
        continue;
      }
      if (dryRun) {
        done('ready');
        continue;
      }

      const media = [];
      for (const file of photos) {
        media.push({
          url: await tools.uploadPhoto(file),
          mediaType: 'image' as const,
        });
      }
      listing.media = media;
      await tools.create(ownerId, listing);
      done('added');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      problems.push(
        message || 'a service did not answer. Check your internet and .env',
      );
      done('skipped');
    }
  }

  return results;
}
