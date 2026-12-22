import assert from 'node:assert/strict';
import test from 'node:test';
import { OpeningService, publicOpening, publicOpenings, type OpeningInput } from '../src/openings';
import { later, NOW, volunteers } from './support/volunteers';

const poster: OpeningInput = {
  kind: 'project',
  title: 'Put up 10 posters',
  summary: 'Posters for the January meeting.',
  body: '',
  committeeId: 'events',
  ownerId: '',
  timeEstimate: 'About 1 hour',
  workType: 'events',
  closesOn: '2027-06-30',
  publish: true,
};

void test('the roles that were on the website keep their addresses, and the one without a team is flagged', async () => {
  const { db, adminActor } = await volunteers();
  const listed = await publicOpenings(db, NOW);
  assert.deepEqual(
    listed.map((entry) => entry.slug),
    ['technical-lead', 'events-coordinator', 'policy-researcher', 'development-coordinator'],
  );
  const staff = await new OpeningService(db).list(adminActor, NOW);
  assert.equal(staff.find((entry) => entry.slug === 'events-coordinator')?.needsOwner, false);
  assert.equal(staff.find((entry) => entry.slug === 'development-coordinator')?.needsOwner, true);
  db.raw.close();
});

void test('a lead lists work for their own team only, and it needs everything a volunteer has to know', async () => {
  const { db, leadActor, adminActor } = await volunteers();
  const service = new OpeningService(db);
  const saved = await service.save(leadActor, poster, NOW);
  assert.equal(saved.kind, 'ok');
  assert.equal(
    (await publicOpening(db, 'put-up-10-posters', NOW))?.committeeName,
    'Events Committee',
  );
  assert.deepEqual(await service.save(leadActor, { ...poster, committeeId: 'media' }, NOW), {
    kind: 'forbidden',
  });
  const problems = await service.save(
    adminActor,
    {
      ...poster,
      committeeId: '',
      summary: '',
      timeEstimate: '',
      workType: '',
      closesOn: '2026-11-29',
    },
    NOW,
  );
  assert.deepEqual(problems, {
    kind: 'invalid',
    fields: ['summary', 'timeEstimate', 'workType', 'committeeId', 'closesOn'],
  });
  const draft = await service.save(
    leadActor,
    { ...poster, title: 'Later', summary: '', publish: false },
    NOW,
  );
  assert.equal(draft.kind, 'ok');
  assert.equal(await publicOpening(db, 'later', NOW), null, 'a draft is not public');
  const second = await service.save(leadActor, poster, NOW);
  assert.equal(second.kind === 'ok' && second.slug, 'put-up-10-posters-2');
  db.raw.close();
});

void test('a listing never takes the address of the pages for roles and projects', async () => {
  const f = await volunteers();
  const service = new OpeningService(f.db);
  for (const title of ['Roles', 'Projects']) {
    const saved = await service.save(f.adminActor, { ...poster, title }, NOW);
    assert.ok(saved.kind === 'ok');
    assert.equal(saved.slug, `${title.toLowerCase()}-2`);
  }
  f.db.raw.close();
});

void test('a listing leaves the website the day after its last day, and an outdated edit is refused', async () => {
  const { db, leadActor } = await volunteers();
  const service = new OpeningService(db);
  const saved = await service.save(leadActor, { ...poster, closesOn: '2026-12-12' }, NOW);
  assert.ok(saved.kind === 'ok');
  const names = async (at: Date) => (await publicOpenings(db, at)).map((entry) => entry.slug);
  // 11:30 pm on Dec 12 in Las Vegas is already Dec 13 in UTC.
  assert.ok((await names(new Date('2026-12-13T07:30:00.000Z'))).includes(saved.slug));
  assert.ok(!(await names(new Date('2026-12-13T08:30:00.000Z'))).includes(saved.slug));
  assert.equal((await publicOpening(db, saved.slug, later(5)))?.status, 'closed');
  const edit = { ...poster, id: saved.id, revision: 1, closesOn: '2026-12-30' };
  assert.equal((await service.save(leadActor, edit, later(5))).kind, 'ok', 'extending reopens it');
  assert.equal((await publicOpening(db, saved.slug, later(5)))?.status, 'open');
  assert.equal((await service.save(leadActor, edit, later(5))).kind, 'conflict');
  assert.equal(await service.close(leadActor, saved.id, later(6)), true);
  assert.equal((await publicOpening(db, saved.slug, later(6)))?.status, 'closed');
  db.raw.close();
});

void test('a project can have no team when an administrator is its contact', async () => {
  const { db, leadActor, adminActor } = await volunteers();
  const service = new OpeningService(db);
  const alone = { ...poster, committeeId: '', ownerId: adminActor.personId };
  assert.equal((await service.save(leadActor, alone, NOW)).kind, 'forbidden');
  const saved = await service.save(adminActor, alone, NOW);
  assert.ok(saved.kind === 'ok');
  assert.equal((await publicOpening(db, saved.slug, NOW))?.committeeId, null);
  assert.equal((await service.entry(adminActor, saved.id, NOW))?.needsOwner, false);
  db.raw.close();
});
