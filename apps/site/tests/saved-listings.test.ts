import assert from 'node:assert/strict';
import test from 'node:test';
import type { Db } from '@lasvegasfortransit/platform-storage/db';
import { memoryDb } from '@lasvegasfortransit/platform-storage/test-db';
import { readOpening, readOpenings } from '../functions/join/_saved-listings';

const broken = {
  prepare() {
    throw new Error('database unavailable');
  },
} as unknown as Db;

/** Stands in for Cloudflare's cache, and collects the work done after a page is sent. */
function visits() {
  const copies = new Map<string, Response>();
  const work: Promise<unknown>[] = [];
  const store = {
    put: (key: string, value: Response) => Promise.resolve(void copies.set(key, value)),
    match: (key: string) => Promise.resolve(copies.get(key)?.clone()),
    delete: (key: string) => Promise.resolve(copies.delete(key)),
  };
  Object.assign(globalThis, { caches: { open: () => Promise.resolve(store) } });
  return {
    visit: { waitUntil: (job: Promise<unknown>) => void work.push(job) },
    settled: () => Promise.all(work),
    copies,
  };
}

void test('without a saved copy, a database failure is reported to the page', async () => {
  const { visit } = visits();
  await assert.rejects(readOpenings(broken, visit), /database unavailable/);
  await assert.rejects(readOpening(broken, 'technical-lead', visit), /database unavailable/);
});

void test('listings stay up when the database fails, also ones nobody had opened', async () => {
  const db = memoryDb();
  const { visit, settled } = visits();
  const listed = await readOpenings(db, visit);
  await settled();
  assert.deepEqual(await readOpenings(broken, visit), listed);
  assert.equal((await readOpening(broken, 'technical-lead', visit))?.title, 'Technical Lead');
  await assert.rejects(readOpening(broken, 'never-existed', visit), /database unavailable/);
  db.raw.close();
});

void test('a saved listing closes once its last day passes', async () => {
  const db = memoryDb();
  db.raw.exec("UPDATE openings SET closes_on='2099-01-01' WHERE slug='technical-lead'");
  const { visit, settled, copies } = visits();
  await readOpenings(db, visit);
  await readOpening(db, 'technical-lead', visit);
  await settled();
  for (const [key, copy] of copies) {
    const text = await copy.text();
    copies.set(key, new Response(text.replaceAll('2099-01-01', '2020-01-01')));
  }
  assert.equal((await readOpening(broken, 'technical-lead', visit))?.status, 'closed');
  const listed = await readOpenings(broken, visit);
  assert.ok(!listed.some((opening) => opening.slug === 'technical-lead'));
  db.raw.close();
});

void test('a listing taken off the website loses its saved copy at the next visit', async () => {
  const db = memoryDb();
  const { visit, settled } = visits();
  await readOpening(db, 'technical-lead', visit);
  await settled();
  db.raw.exec("UPDATE openings SET status='draft' WHERE slug='technical-lead'");
  assert.equal(await readOpening(db, 'technical-lead', visit), null);
  await settled();
  await assert.rejects(readOpening(broken, 'technical-lead', visit), /database unavailable/);
  db.raw.close();
});
