// Posts many REAL rooms at once from a spreadsheet, each under its owner's own account.
// Only add rooms that exist, with the owner's permission.
//
//   pnpm import-rooms import/rooms.csv --check   only check the file, save nothing
//   pnpm import-rooms import/rooms.csv           post the rooms
//
// The owner must have signed up on the site with the email in their row. Photo files go in a
// "photos" folder next to the CSV. The columns are shown in scripts/rooms-template.csv.

import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module.js';
import { clerk } from '../src/clerk/clerk.js';
import { importRooms, parseCsv } from '../src/listings/import-rooms.js';
import { ListingsService } from '../src/listings/listings.service.js';
import { MediaService } from '../src/media/media.service.js';
import { db } from '../src/prisma/db.js';
import { UsersService } from '../src/users/users.service.js';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--check');
if (!file || !existsSync(file)) {
  console.error('Usage: pnpm import-rooms <file.csv> [--check]');
  process.exit(1);
}
const photoPath = (name: string) => resolve(dirname(file), 'photos', name);

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error'],
});
const listings = app.get(ListingsService);
const media = app.get(MediaService);
const users = app.get(UsersService);

const results = await importRooms(
  parseCsv(readFileSync(file, 'utf8')),
  {
    async findOwnerId(email) {
      const { data } = await clerk.users.getUserList({
        emailAddress: [email],
      });
      if (!data[0]) return null;
      const user = await users.findOrCreateByClerkId(data[0].id);
      return user.bannedAt ? null : user.id;
    },
    async alreadyPosted(ownerId, title) {
      return !!(await db.orm.public.Listing.where({ ownerId, title }).first());
    },
    async facilityId(name) {
      const all = await db.orm.public.Facility.where((f) =>
        f.id.isNotNull(),
      ).all();
      const found = all.find(
        (f) => f.name.toLowerCase() === name.toLowerCase(),
      );
      return found?.id ?? null;
    },
    photoExists: (name) => existsSync(photoPath(name)),
    // The same signed upload the website uses, sent from here instead of the browser.
    async uploadPhoto(name) {
      const s = media.createUploadSignature('image');
      const form = new FormData();
      form.set(
        'file',
        new Blob([readFileSync(photoPath(name))]),
        basename(name),
      );
      form.set('api_key', s.apiKey);
      form.set('timestamp', String(s.timestamp));
      form.set('folder', s.folder);
      form.set('signature', s.signature);
      const response = await fetch(s.uploadUrl, { method: 'POST', body: form });
      if (!response.ok) throw new Error(`could not upload ${name}`);
      return ((await response.json()) as { secure_url: string }).secure_url;
    },
    async create(ownerId, listing) {
      const owner = await db.orm.public.User.where({ id: ownerId }).first();
      await listings.create(owner!, listing);
    },
  },
  { dryRun, today: new Date().toISOString().slice(0, 10) },
);

for (const r of results) {
  console.log(`line ${r.line}  ${r.status.padEnd(7)} ${r.title}`);
  for (const problem of r.problems) console.log(`          - ${problem}`);
}
const count = (status: string) =>
  results.filter((r) => r.status === status).length;
console.log(
  dryRun
    ? `\n${count('ready')} ready, ${count('skipped')} with problems. Nothing was saved.`
    : `\n${count('added')} added, ${count('skipped')} skipped.`,
);
await app.close();
process.exit(0);
