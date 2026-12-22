import assert from 'node:assert/strict';
import test from 'node:test';
import { CommitteeApplicationService } from '../src/committee-applications';
import { MemberTaskService, StaffTaskService } from '../src/volunteer-tasks';
import { journeyFor } from '../src/volunteer-journeys';
import { firstTask } from './support/first-task';
import { later, NOW, volunteers } from './support/volunteers';

const target = { committeeId: null, roleSlug: 'shade-map', roleTitle: 'Shade map' };

void test('someone can be accepted onto a project without joining a team', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  const service = new CommitteeApplicationService(f.db);
  const sent = await service.submit(ana, target, { note: '', availability: '' }, NOW);
  assert.ok(sent.kind === 'ok');
  const accept = { operationId: 'accept', note: '', task: firstTask(NOW) };
  assert.equal(
    (await service.accept(f.adminActor, sent.id, { ...accept, committeeId: '' }, NOW)).kind,
    'invalid',
    'no team has to be a choice',
  );
  assert.equal(
    (await service.accept(f.leadActor, sent.id, { ...accept, committeeId: null }, NOW)).kind,
    'not_found',
  );
  assert.equal(
    (await service.accept(f.adminActor, sent.id, { ...accept, committeeId: null }, NOW)).kind,
    'ok',
  );
  assert.deepEqual([...(await service.memberCommittees(ana))], []);
  assert.equal((await service.own(ana, sent.id))?.state, 'accepted');
  const mine = new MemberTaskService(f.db);
  const [task] = await mine.list(ana);
  assert.ok(task);
  assert.equal(task.committeeId, null);
  assert.equal((await journeyFor(f.db, ana))?.step, 'finish_task');

  // Giving it back means they need another one, not a team.
  await mine.giveBack(ana, task.id, later(1));
  const waiting = await journeyFor(f.db, ana);
  assert.equal(waiting?.step, 'first_task');
  assert.equal(waiting.projectTitle, 'Shade map');
  const staff = new StaffTaskService(f.db);
  const again = { personId: ana, committeeId: null, task: firstTask(later(1)) };
  assert.equal(await staff.give(f.leadActor, again, later(1)), 'forbidden');
  assert.equal(await staff.give(f.adminActor, again, later(1)), 'ok');
  const [second] = await mine.list(ana);
  assert.ok(second);
  assert.equal(await staff.confirm(f.adminActor, second.id, later(2)), true);
  assert.equal((await journeyFor(f.db, ana))?.step, 'check_in');
  f.db.raw.close();
});

void test('an application to a team cannot be accepted without one', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  const service = new CommitteeApplicationService(f.db);
  const sent = await service.submit(
    ana,
    { committeeId: 'events', roleSlug: null, roleTitle: null },
    { note: '', availability: '' },
    NOW,
  );
  assert.ok(sent.kind === 'ok');
  const input = { committeeId: null, operationId: 'accept', note: '', task: firstTask(NOW) };
  assert.equal((await service.accept(f.adminActor, sent.id, input, NOW)).kind, 'invalid');
  f.db.raw.close();
});
