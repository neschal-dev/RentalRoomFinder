// Makes one account an admin. This is the ONLY way to create an admin: there is no button for it
// on the website and the API never accepts a role from the browser.
//
//   pnpm make-admin you@example.com            make that account an admin
//   pnpm make-admin you@example.com --remove   take the admin role away again
//
// The person must have signed up on the site first (so the account exists in Clerk).

import { clerk } from '../src/clerk/clerk.js';
import { db } from '../src/prisma/db.js';

const [email, flag] = process.argv.slice(2);
if (!email || email.startsWith('--')) {
  console.error('Usage: pnpm make-admin <email> [--remove]');
  process.exit(1);
}
const remove = flag === '--remove';

// Find the Clerk account that has this email address.
const { data: people } = await clerk.users.getUserList({
  emailAddress: [email],
});
const person = people[0];
if (!person) {
  console.error(
    `No Clerk account has the email ${email}. Sign up on the site first.`,
  );
  process.exit(1);
}

// Our own row for that account (created the first time they use the API; make it now if missing).
let user = await db.orm.public.User.where({ clerkId: person.id }).first();
if (!user) user = await db.orm.public.User.create({ clerkId: person.id });

if (remove) {
  // Never leave the site without an admin.
  const { n } = await db.orm.public.User.where({ role: 'admin' }).aggregate(
    (a) => ({
      n: a.count(),
    }),
  );
  if (user.role === 'admin' && n <= 1) {
    console.error('This is the only admin. Make another admin first.');
    process.exit(1);
  }
}

await db.orm.public.User.where({ id: user.id }).update({
  role: remove ? 'user' : 'admin',
});
console.log(
  `${person.firstName ?? email} is now ${remove ? 'a normal user' : 'an admin'}. Sign out and in again to see the Admin menu.`,
);
process.exit(0);
