import assert from 'node:assert/strict';
import test from 'node:test';
import { hashWithSecret } from '@lasvegasfortransit/platform-core/signing';
import { createSession } from '@lasvegasfortransit/platform-storage/auth';
import { CommitteeApplicationService } from '@lasvegasfortransit/platform-storage/committee-applications';
import { leaveLvbt } from '@lasvegasfortransit/platform-storage/departures';
import { collectFullExport } from '@lasvegasfortransit/platform-storage/full-export';
import { updatePreferences } from '@lasvegasfortransit/platform-storage/member-preferences';
import { collectPersonExport } from '@lasvegasfortransit/platform-storage/person-export';
import { firstTask } from '../../platform-storage/tests/support/first-task';
import { NOW, later, volunteers } from '../../platform-storage/tests/support/volunteers';
import { nestedExport } from '../src/export-json';

/** Ana applied, answered a question, was accepted with a first task, and left. */
async function history() {
  const f = await volunteers();
  const ana = await f.member('Ana');
  await updatePreferences(
    f.db,
    ana,
    {
      teamIds: ['events'],
      availableHours: ['mon-18'],
      ifNeededHours: [],
      availability: 'No Fridays',
    },
    NOW,
  );
  const service = new CommitteeApplicationService(f.db);
  const sent = await service.submit(
    ana,
    { committeeId: 'events', roleSlug: null, roleTitle: null },
    { note: 'I can help', availability: '' },
    NOW,
  );
  assert.equal(sent.kind, 'ok');
  await service.ask(f.leadActor, sent.id, 'Can you lift a table?', later(1));
  assert.equal(await service.answer(ana, sent.id, 'Yes I can', later(1.5)), true);
  const accepted = await service.accept(
    f.leadActor,
    sent.id,
    { committeeId: '', operationId: 'accept', note: '', task: firstTask(later(2)) },
    later(2),
  );
  assert.equal(accepted.kind, 'ok');
  return { ...f, ana };
}

void test('someone’s own download has their applications, questions and answers, tasks and choices, without staff details', async (t) => {
  const f = await history();
  t.after(() => f.db.raw.close());
  const secret = 'volunteer-export';
  const session = await createSession(
    { PLATFORM_DB: f.db, LVBT_SIGN_IN_SECRET: secret },
    f.ana,
    'member',
  );
  const data = await collectPersonExport(f.db, f.ana, {
    kind: 'member',
    personId: f.ana,
    sessionHash: await hashWithSecret(secret, `session:${session.token}`),
  });
  assert.ok(data);
  const list = (key: string) => data[key] as Record<string, unknown>[];
  assert.deepEqual(
    list('application_messages').map((row) => [row.sent_by, row.body]),
    [
      ['team', 'Can you lift a table?'],
      ['you', 'Yes I can'],
    ],
  );
  assert.equal(list('volunteer_tasks')[0]?.title, 'Help set up the November meeting');
  assert.equal(list('volunteering_choices')[0]?.interested_teams, '["Events Committee"]');
  assert.deepEqual(list('times_you_left'), []);
  assert.equal(JSON.stringify(data).includes(f.lead), false);
});

void test('the full download keeps volunteer records with their person and the listings once', async (t) => {
  const f = await history();
  t.after(() => f.db.raw.close());
  assert.equal(await leaveLvbt(f.db, f.ana, later(3)), 'left');
  const data = await collectFullExport(f.db, f.adminActor, later(4));
  assert.ok(data);
  const nested = nestedExport(data);
  const ana = nested.people.find((person) => person.id === f.ana);
  assert.ok(ana);
  assert.equal(ana.membership_departures.length, 1);
  assert.equal(ana.member_preferences.length, 1);
  assert.equal(ana.committee_applications.length, 1);
  assert.equal(ana.application_messages.length, 2);
  assert.equal(ana.volunteer_tasks[0]?.release_reason, 'left_lvbt');
  assert.ok(nested.openings.some((row) => row.title === 'Events Coordinator'));
});
