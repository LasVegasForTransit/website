/// <reference types="@cloudflare/workers-types" />

// Reads the role and project listings, and keeps the last copy that worked. When the database
// can't be read, the pages use that copy, so an outage doesn't take the listings off the site.
// Cloudflare keeps a copy in each location that has served the page, for up to a week.
// Everything saved here is already public.
import type { Db } from '@lasvegasfortransit/platform-storage/db';
import {
  openingOn,
  publicOpening,
  publicOpenings,
  type Opening,
} from '@lasvegasfortransit/platform-storage/openings';
import { lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';

// Change the number when the saved fields change, so an older copy is never read.
const STORE = 'volunteer-listings-1';
const KEEP_SECONDS = 7 * 24 * 60 * 60;
const ALL = 'https://listings.invalid/all';
const one = (slug: string) => `https://listings.invalid/one/${encodeURIComponent(slug)}`;

/** The request's own waitUntil, so a copy is saved after the page is sent. */
interface Visit {
  waitUntil: (work: Promise<unknown>) => void;
}

const errorName = (error: unknown) => (error instanceof Error ? error.name : '');

/** Saving is a bonus: a page that was read must never fail because its copy wasn't kept. */
async function save(key: string, value: unknown): Promise<void> {
  try {
    const store = await caches.open(STORE);
    if (value === null) {
      await store.delete(key);
      return;
    }
    await store.put(
      key,
      Response.json(value, { headers: { 'Cache-Control': `max-age=${KEEP_SECONDS}` } }),
    );
  } catch (error) {
    console.error('join: a listing copy could not be saved', errorName(error));
  }
}

async function saved<T>(key: string): Promise<T | null> {
  try {
    const store = await caches.open(STORE);
    const copy = await store.match(key);
    return copy ? await copy.json<T>() : null;
  } catch (error) {
    console.error('join: a listing copy could not be read', errorName(error));
    return null;
  }
}

async function savedOpenings(): Promise<Opening[] | null> {
  const copies = await saved<Opening[]>(ALL);
  const today = lasVegasDay(new Date());
  return copies?.map((copy) => openingOn(copy, today)).filter((o) => o.status === 'open') ?? null;
}

/** Every open listing. Throws when the database fails and there is no copy. */
export async function readOpenings(db: Db, { waitUntil }: Visit) {
  try {
    const openings = await publicOpenings(db);
    waitUntil(save(ALL, openings));
    return openings;
  } catch (error) {
    const copies = await savedOpenings();
    if (!copies) throw error;
    console.error('join: showing saved listings, the database failed', errorName(error));
    return copies;
  }
}

/** One listing, or null when it doesn't exist. Throws when the database fails with no copy. */
export async function readOpening(db: Db, slug: string, { waitUntil }: Visit) {
  try {
    const opening = await publicOpening(db, slug);
    waitUntil(save(one(slug), opening));
    return opening;
  } catch (error) {
    const own = await saved<Opening>(one(slug));
    // Nobody may have opened this page here yet. The saved list holds every open listing.
    const copy = own
      ? openingOn(own, lasVegasDay(new Date()))
      : (await savedOpenings())?.find((opening) => opening.slug === slug);
    if (!copy) throw error;
    console.error('join: showing a saved listing, the database failed', errorName(error));
    return copy;
  }
}
