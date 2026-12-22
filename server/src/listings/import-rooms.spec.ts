import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { importRooms, parseCsv, type ImportTools } from './import-rooms.js';

const HEADER =
  'email,title,description,type,rent,city,area,latitude,longitude,photos';
const GOOD =
  'a@x.com,"Sunny room, near park","A clean room with water and a shared kitchen.",room,6000,Banepa,Banepa Bazaar,27.6297,85.5215,1.jpg;2.jpg;3.jpg';

function tools(extra: Partial<ImportTools> = {}) {
  const created: { ownerId: string; photos: number }[] = [];
  const all: ImportTools = {
    findOwnerId: async (email) => (email === 'a@x.com' ? 'owner-1' : null),
    alreadyPosted: async () => false,
    facilityId: async () => null,
    photoExists: () => true,
    uploadPhoto: async (file) => `https://example.com/${file}`,
    create: async (ownerId, listing) => {
      created.push({ ownerId, photos: listing.media!.length });
    },
    ...extra,
  };
  return { all, created };
}

const run = (lines: string[], t: ImportTools, dryRun = false) =>
  importRooms(parseCsv([HEADER, ...lines].join('\r\n')), t, {
    dryRun,
    today: '2026-12-22',
  });

describe('parseCsv', () => {
  it('reads quotes, commas inside them and the Excel byte mark', () => {
    expect(
      parseCsv('\uFEFFTitle,Area\r\n"A ""big"", room",Banepa\r\n\r\n'),
    ).toEqual([{ title: 'A "big", room', area: 'Banepa' }]);
  });
});

describe('importRooms', () => {
  it('posts a good row under its owner', async () => {
    const t = tools();
    const [result] = await run([GOOD], t.all);
    expect(result).toMatchObject({ line: 2, status: 'added', problems: [] });
    expect(t.created).toEqual([{ ownerId: 'owner-1', photos: 3 }]);
  });

  it('saves and uploads nothing on a dry run', async () => {
    const t = tools({
      uploadPhoto: async () => {
        throw new Error('should not upload');
      },
    });
    expect((await run([GOOD], t.all, true))[0]!.status).toBe('ready');
    expect(t.created).toEqual([]);
  });

  it('skips unknown owners and bad values but still adds the rest', async () => {
    const t = tools();
    const results = await run(
      [
        GOOD.replace('a@x.com', 'nobody@x.com'),
        GOOD.replace(',6000,', ',cheap,'),
        GOOD,
      ],
      t.all,
    );
    expect(results.map((r) => r.status)).toEqual([
      'skipped',
      'skipped',
      'added',
    ]);
    expect(results[0]!.problems[0]).toContain('has not signed up');
    expect(results[1]!.problems.join()).toContain('rentPrice');
  });

  it('does not post the same room twice', async () => {
    const t = tools({ alreadyPosted: async () => true });
    expect((await run([GOOD], t.all))[0]!.status).toBe('skipped');
    expect(t.created).toEqual([]);
  });
});
