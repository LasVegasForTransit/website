import assert from 'node:assert/strict';
import test from 'node:test';
import { CommitteeApplicationService } from '../src/committee-applications';
import { leaveLvbt, leaveTeam, leavingSummary } from '../src/departures';
import { loadActor } from '../src/staff-roles';
import { applyMigrations } from './support/db';
import { firstTask } from './support/first-task';
import { mergeFixture } from './support/merge-fixture';

const role = {
  committeeId: 'events',
  roleSlug: 'events-coordinator',
  roleTitle: 'Events Coordinator',
};
const blank = { note: '', availability: '' };
type Fixture = Awaited<ReturnType<typeof mergeFixture>>;
const status = async (f: Fixture, id: string) => (await f.people.getPerson(id))?.membership_status;
const unsubscribe = (f: Fixture, id: string) =>
  f.people.withdrawConsent(id, {
    scope: 'newsletter',
    source: 'account',
    withdrawnAt: new Date().toISOString(),
  });
async function lead(f: Fixture, personId: string, committeeId = 'events') {
  const assigned = await f.committees.assign({
    personId,
    committeeId,
    role: 'lead',
    actorId: f.actor.personId,
    operationId: `lead-${personId}-${committeeId}`,
  });
  assert.equal(assigned.kind, 'ok');
}

void test('turning off the newsletter keeps membership, the join date, teams and applications', async () => {
  const f = await mergeFixture();
  const applications = new CommitteeApplicationService(f.db);
  const sent = await applications.submit(f.survivor.id, role, blank);
  assert.ok(sent.kind === 'ok');
  const memberSince = async () => {
    const person = await f.people.getPerson(f.survivor.id, { withCounts: true });
    return person?.counts.member_since;
  };
  const since = await memberSince();
  assert.ok(since);
  await unsubscribe(f, f.survivor.id);
  assert.equal(await status(f, f.survivor.id), 'member');
  assert.equal(await memberSince(), since);
  const accepted = await applications.accept(f.actor, sent.id, {
    committeeId: '',
    operationId: 'accept-after-newsletter',
    note: '',
    task: firstTask(),
  });
  assert.equal(accepted.kind, 'ok');
});

void test('a lead and an administrator keep staff access after turning off the newsletter', async () => {
  const f = await mergeFixture();
  await lead(f, f.survivor.id);
  await unsubscribe(f, f.survivor.id);
  await unsubscribe(f, f.actor.personId);
  assert.equal((await loadActor(f.db, f.survivor.id))?.membershipStatus, 'member');
  const administrator = await loadActor(f.db, f.actor.personId);
  assert.equal(administrator?.membershipStatus, 'member');
  assert.equal(administrator.staffAdmin, true);
});

void test('leaving one team ends only that team and keeps its history', async () => {
  const f = await mergeFixture();
  await lead(f, f.survivor.id, 'events');
  await lead(f, f.survivor.id, 'media');
  assert.equal(await leaveTeam(f.db, f.survivor.id, 'events'), true);
  assert.equal(await leaveTeam(f.db, f.survivor.id, 'events'), false);
  assert.equal(await status(f, f.survivor.id), 'member');
  assert.deepEqual(
    (await leavingSummary(f.db, f.survivor.id)).teams.map((team) => team.committeeId),
    ['media'],
  );
  const ended = f.db.raw
    .prepare(
      "SELECT end_reason,ended_by FROM committee_assignments WHERE person_id=? AND committee_id='events'",
    )
    .get(f.survivor.id);
  assert.deepEqual({ ...ended }, { end_reason: 'stepped_back', ended_by: f.survivor.id });
});

void test('leaving LVBT ends everything together, and rejoining restores only membership', async () => {
  const f = await mergeFixture();
  const applications = new CommitteeApplicationService(f.db);
  await lead(f, f.survivor.id, 'media');
  await applications.submit(f.survivor.id, role, blank);
  assert.equal(await leaveLvbt(f.db, f.survivor.id), 'left');
  assert.equal(await leaveLvbt(f.db, f.survivor.id), 'unavailable');
  assert.equal(await status(f, f.survivor.id), 'former_member');
  const [application] = await applications.forPerson(f.survivor.id);
  assert.equal(application?.state, 'withdrawn');
  assert.equal(application.closedReason, 'left_lvbt');
  // The team sees why the application closed, and that it can no longer be accepted.
  assert.deepEqual(
    (await applications.decided(f.actor)).map((entry) => entry.closedReason),
    ['left_lvbt'],
  );
  assert.deepEqual((await loadActor(f.db, f.survivor.id))?.committees, []);
  assert.equal(
    f.db.raw
      .prepare(
        'SELECT count(*) AS n FROM consent_records WHERE person_id=? AND withdrawn_at IS NULL',
      )
      .get(f.survivor.id)?.n,
    0,
  );
  await new Promise((resolve) => setTimeout(resolve, 2));
  await f.people.recordConsent(f.survivor.id, {
    scope: 'newsletter',
    source: 'account',
    method: 'checkbox',
    wordingVersion: 'fixture',
    givenAt: new Date().toISOString(),
    renew: true,
  });
  assert.equal(await status(f, f.survivor.id), 'member');
  assert.deepEqual((await loadActor(f.db, f.survivor.id))?.committees, []);
});

void test('the only administrator must add another before leaving', async () => {
  const f = await mergeFixture();
  assert.equal((await leavingSummary(f.db, f.actor.personId)).onlyAdministrator, true);
  assert.equal(await leaveLvbt(f.db, f.actor.personId), 'only_administrator');
  assert.equal(await status(f, f.actor.personId), 'member');
  f.db.raw
    .prepare(
      'INSERT INTO staff_administrators(person_id,designated_by,designated_at) VALUES(?,?,?)',
    )
    .run(f.survivor.id, f.actor.personId, new Date().toISOString());
  assert.equal(await leaveLvbt(f.db, f.actor.personId), 'left');
  assert.equal((await loadActor(f.db, f.actor.personId))?.staffAdmin, false);
});

void test('combining two records carries the applications of both', async () => {
  const f = await mergeFixture();
  const applications = new CommitteeApplicationService(f.db);
  await applications.submit(f.merged.id, role, blank);
  const combined = await f.mergePeople(f.db, f.actor, f.input);
  assert.ok(combined.kind === 'ok');
  assert.deepEqual(
    (await applications.queue(f.actor)).map((entry) => entry.personId),
    [f.survivor.id],
  );
  assert.equal(
    (
      await f.undoMerge(f.db, f.actor, {
        mergeId: combined.value.mergeId,
        reason: 'Two people',
        operationId: 'undo-applications',
      })
    ).kind,
    'ok',
  );
  assert.deepEqual(
    (await applications.queue(f.actor)).map((entry) => entry.personId),
    [f.merged.id],
  );
});

void test('nobody’s membership changes when the new rule takes effect', async () => {
  const f = await mergeFixture('0068_discord_region_roles.sql');
  const raw = f.db.raw;
  // The fixture installs the rule early for the services. Put the database back to how it was.
  raw.exec(`DROP VIEW volunteer_journeys; DROP VIEW membership_standing; DROP TABLE membership_departures;
    ALTER TABLE committee_applications DROP COLUMN closed_reason;
    DELETE FROM membership_rules WHERE version=3; DELETE FROM d1_migrations WHERE name LIKE '0069%' OR name LIKE '0072%';`);
  raw.exec('UPDATE people SET membership_rules_version=2');
  const add = raw.prepare(
    "INSERT INTO people(id,email,membership_status,membership_rules_version,created_at,updated_at) VALUES(?,?,'not_member',2,'2026-01-01','2026-01-01')",
  );
  const consent = raw.prepare(
    `INSERT INTO consent_records(id,person_id,scope,given_at,source,method,wording_version,withdrawn_at,created_at,updated_at)
     VALUES(?,?,'newsletter','2026-01-02','join_form','checkbox','v1',?,'2026-01-02','2026-01-02')`,
  );
  const roll = raw.prepare(
    `INSERT INTO membership_roll(external_id,person_id,status,observed_at,entitled,recognized_at,revoked_at,revision_token)
     VALUES(?,?,?,'2026-02-01',?,'2026-02-01',?,'r')`,
  );
  for (const id of ['active', 'left', 'rolled', 'unrolled', 'none', 'back'])
    add.run(id, `${id}@example.invalid`);
  consent.run('c1', 'active', null);
  consent.run('c2', 'left', '2026-03-01');
  consent.run('c3', 'back', '2026-03-01');
  consent.run('c4', 'back', null);
  roll.run('s1', 'rolled', 'active', 1, null);
  roll.run('s2', 'unrolled', 'inactive', 0, '2026-03-01');
  const read = () =>
    raw
      .prepare('SELECT id,membership_status FROM people ORDER BY id')
      .all()
      .map((row) => `${String(row.id)}:${String(row.membership_status)}`);
  const before = read();
  assert.ok(before.includes('left:former_member') && before.includes('rolled:member'));
  applyMigrations(raw);
  assert.deepEqual(read(), before);
  // The new rule agrees with every stored status, so the next change to a record is safe too.
  assert.deepEqual(
    raw
      .prepare(
        'SELECT p.id FROM people p JOIN membership_standing s ON s.person_id=p.id WHERE s.status<>p.membership_status',
      )
      .all(),
    [],
  );
});
