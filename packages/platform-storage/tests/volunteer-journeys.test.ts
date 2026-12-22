import assert from 'node:assert/strict';
import test from 'node:test';
import { CommitteeApplicationService } from '../src/committee-applications';
import { leaveLvbt, leaveTeam } from '../src/departures';
import {
  finishNotice,
  NOTICE_ATTEMPTS,
  failedNotices,
  retryNotices,
  takeNotices,
  queueOverdueSummaries,
} from '../src/member-notices';
import { noticeDetails } from '../src/member-notice-details';
import { memberInterests, updatePreferences } from '../src/member-preferences';
import {
  joinTeamNow,
  saveNextMeeting,
  setInstantJoin,
  teamDetails,
  teamsWithoutLead,
} from '../src/team-details';
import { JourneyService, journeyFor } from '../src/volunteer-journeys';
import { MemberTaskService, StaffTaskService } from '../src/volunteer-tasks';
import { WelcomeService } from '../src/welcome';
import { firstTask } from './support/first-task';
import { blank, later, NOW, volunteers } from './support/volunteers';

const events = { committeeId: 'events', roleSlug: null, roleTitle: null };
type Fixture = Awaited<ReturnType<typeof volunteers>>;
const at = async (f: Fixture, id: string) => {
  const found = await journeyFor(f.db, id);
  return [found?.stage, found?.step, found?.stepDueAt?.slice(0, 10) ?? found?.stepDueOn ?? null];
};

void test('one volunteer moves from joining to regular, and both portals see each step', async () => {
  const f = await volunteers();
  const applications = new CommitteeApplicationService(f.db);
  const mine = new MemberTaskService(f.db);
  const staff = new StaffTaskService(f.db);
  const ana = await f.member('Ana');
  assert.deepEqual(await at(f, ana), ['joined', 'welcome', '2026-12-17']);

  const sent = await applications.submit(ana, events, blank, NOW);
  assert.ok(sent.kind === 'ok');
  assert.deepEqual(await at(f, ana), ['joined', 'reply_application', '2026-12-13']);
  assert.deepEqual(f.notices(), ['application_sent to Ana', 'application_received to Lead']);

  assert.equal(
    (await applications.ask(f.leadActor, sent.id, 'Can you lift a table?', later(1))).kind,
    'ok',
  );
  assert.deepEqual(await at(f, ana), ['joined', 'answer_question', null]);
  assert.equal((await applications.entry(f.leadActor, sent.id, later(9)))?.overdue, false);
  assert.equal(await applications.answer(ana, sent.id, 'Yes', later(2)), true);
  assert.equal(await applications.answer(ana, sent.id, 'Also this', later(2)), false);
  assert.deepEqual(await at(f, ana), ['joined', 'reply_application', '2026-12-15']);
  assert.deepEqual(
    (await applications.messages(sent.id)).map((entry) => [
      entry.fromApplicant,
      entry.authorName,
      entry.body,
    ]),
    [
      [false, 'Lead', 'Can you lift a table?'],
      [true, 'Ana', 'Yes'],
    ],
  );

  const accepted = await applications.accept(
    f.leadActor,
    sent.id,
    {
      committeeId: '',
      operationId: 'accept',
      note: 'Glad you are here.',
      task: firstTask(later(2)),
    },
    later(2),
  );
  assert.equal(accepted.kind, 'ok');
  assert.deepEqual(await at(f, ana), ['on_team', 'finish_task', '2026-12-19']);
  assert.deepEqual(f.notices().slice(2), [
    'question_asked to Ana',
    'question_answered to Lead',
    'application_accepted to Ana',
  ]);

  const [task] = await mine.list(ana);
  assert.ok(task);
  assert.equal(await mine.submit(ana, task.id, 'All set up', later(5)), true);
  assert.deepEqual(await at(f, ana), ['on_team', 'confirm_task', '2026-12-18']);
  assert.equal(await staff.confirm(f.leadActor, task.id, later(6)), true);
  assert.deepEqual(await at(f, ana), ['first_task_done', 'next_task', '2026-12-23']);

  assert.equal(
    await staff.give(
      f.leadActor,
      { personId: ana, committeeId: 'events', task: firstTask(later(7)) },
      later(7),
    ),
    'ok',
  );
  const next = (await mine.list(ana)).find((entry) => entry.state === 'assigned');
  assert.ok(next);
  assert.equal(await staff.confirm(f.leadActor, next.id, later(8)), true);
  assert.deepEqual(await at(f, ana), ['regular', 'check_in', '2027-02-01']);
  assert.deepEqual(f.notices().slice(5), [
    'task_submitted to Lead',
    'task_confirmed to Ana',
    'task_given to Ana',
    'task_confirmed to Ana',
  ]);
  f.db.raw.close();
});

void test('nobody is accepted without a first task and a day to finish it', async () => {
  const f = await volunteers();
  const applications = new CommitteeApplicationService(f.db);
  const ana = await f.member('Ana');
  const sent = await applications.submit(ana, events, blank, NOW);
  assert.ok(sent.kind === 'ok');
  for (const task of [
    { ...firstTask(NOW), title: ' ' },
    { ...firstTask(NOW), dueOn: '' },
    { ...firstTask(NOW), dueOn: '2026-02-30' },
    { ...firstTask(NOW), dueOn: '2026-12-09' },
  ])
    assert.equal(
      (
        await applications.accept(
          f.leadActor,
          sent.id,
          { committeeId: '', operationId: 'x', note: '', task },
          NOW,
        )
      ).kind,
      'invalid',
    );
  assert.equal((await applications.own(ana, sent.id))?.state, 'submitted');
  f.db.raw.close();
});

void test('leads see how to reach an applicant, and only what the applicant agreed to', async () => {
  const f = await volunteers();
  const applications = new CommitteeApplicationService(f.db);
  const ana = await f.member('Ana');
  await updatePreferences(
    f.db,
    ana,
    {
      teamIds: ['media', 'events', 'nowhere'],
      availableHours: ['sat-9'],
      ifNeededHours: ['sat-9', 'sun-9'],
      availability: '',
    },
    NOW,
  );
  const saved = await memberInterests(f.db, ana);
  assert.deepEqual(
    [saved.teamIds, saved.availableHours, saved.ifNeededHours],
    [['events', 'media'], ['sat-9'], ['sun-9']],
  );
  const sent = await applications.submit(ana, events, blank, NOW);
  assert.ok(sent.kind === 'ok');
  const before = await applications.entry(f.leadActor, sent.id, NOW);
  assert.deepEqual(
    [before?.email, before?.phone, before?.mayCall],
    ['ana@example.org', '+17025550103', false],
  );
  assert.deepEqual(before?.interests, ['Events Committee', 'Media Committee']);
  await f.people.recordConsent(ana, {
    scope: 'volunteer_contact',
    source: 'account',
    method: 'checkbox',
    wordingVersion: 'v1',
    givenAt: NOW.toISOString(),
  });
  assert.equal((await applications.entry(f.leadActor, sent.id, NOW))?.mayCall, true);
  const interested = await new JourneyService(f.db).interestedIn(f.leadActor, 'events');
  assert.deepEqual(
    interested.map((entry) => [entry.name, entry.applied]),
    [['Ana', true]],
  );
  assert.equal(
    JSON.stringify(interested).includes('@'),
    false,
    'interest alone shares no contact details',
  );
  assert.deepEqual(await new JourneyService(f.db).interestedIn(f.leadActor, 'media'), []);
  f.db.raw.close();
});

void test('Needs you lists what is waiting for each person, the most overdue first', async () => {
  const f = await volunteers();
  const applications = new CommitteeApplicationService(f.db);
  const journeys = new JourneyService(f.db);
  const early = await f.member('Early', later(-12));
  const ana = await f.member('Ana');
  await applications.submit(ana, events, blank, later(-5));
  const media = await applications.submit(ana, { ...events, committeeId: 'media' }, blank, NOW);
  assert.equal(media.kind, 'ok');
  const forLead = await journeys.needsYou(f.leadActor, NOW);
  assert.deepEqual(
    forLead.items.map((item) => [item.kind, item.name, item.overdue]),
    [['reply_application', 'Ana', true]],
  );
  const forAdmin = await journeys.needsYou(f.adminActor, NOW);
  assert.deepEqual(
    forAdmin.items
      .filter((item) => item.personId)
      .map((item) => [item.kind, item.name, item.overdue]),
    [
      ['welcome', 'Early', true],
      ['reply_application', 'Ana', true],
      ['reply_application', 'Ana', false],
    ],
  );
  assert.ok(forAdmin.items.some((item) => item.kind === 'choose_lead' && item.id === 'media'));
  assert.ok(
    forAdmin.items.some(
      (item) => item.kind === 'listing_owner' && item.name === 'Development Coordinator',
    ),
  );
  await queueOverdueSummaries(f.db, NOW, '2026-12-10');
  await queueOverdueSummaries(f.db, later(0.1), '2026-12-10');
  assert.deepEqual(
    f
      .notices()
      .filter((entry) => entry.startsWith('overdue'))
      .sort(),
    ['overdue_summary to Admin', 'overdue_summary to Lead'],
  );
  const pipeline = await journeys.pipeline(f.adminActor, { stage: 'joined', limit: 1 }, NOW);
  assert.equal(pipeline.counts.joined, 2);
  assert.equal(pipeline.counts.regular, 2, 'leads and administrators count as regular volunteers');
  assert.equal(pipeline.items[0]?.personId, early);
  assert.ok(pipeline.nextCursor);
  const rest = await journeys.pipeline(
    f.adminActor,
    { stage: 'joined', limit: 1, cursor: pipeline.nextCursor },
    NOW,
  );
  assert.deepEqual([rest.items.map((entry) => entry.personId), rest.nextCursor], [[ana], null]);
  const own = await journeys.pipeline(f.leadActor, { stage: 'joined' }, NOW);
  assert.deepEqual(
    own.items.map((entry) => entry.personId),
    [ana],
  );
  f.db.raw.close();
});

void test('leaving a team or LVBT hands back unfinished work and tells the lead', async () => {
  const f = await volunteers();
  const staff = new StaffTaskService(f.db);
  const ids = [await f.member('Ana'), await f.member('Ben')] as const;
  for (const id of ids) {
    await f.committees.assign({
      personId: id,
      committeeId: 'events',
      role: 'member',
      actorId: f.lead,
      operationId: `add-${id}`,
    });
    await staff.give(
      f.leadActor,
      { personId: id, committeeId: 'events', task: firstTask(NOW) },
      NOW,
    );
  }
  f.db.raw.exec('DELETE FROM member_notices');
  assert.equal(await leaveTeam(f.db, ids[0], 'events', later(1)), true);
  assert.equal(await leaveLvbt(f.db, ids[1], later(1)), 'left');
  assert.deepEqual(f.notices(), ['team_left to Lead', 'lvbt_left to Lead']);
  assert.deepEqual(await staff.open(f.leadActor), []);
  assert.deepEqual((await at(f, ids[1])).slice(0, 2), ['left', null]);
  assert.deepEqual(
    (await teamsWithoutLead(f.db)).some((team) => team.id === 'events'),
    false,
  );
  assert.equal(await leaveLvbt(f.db, f.lead, later(2)), 'left');
  assert.ok((await teamsWithoutLead(f.db)).some((team) => team.id === 'events'));
  assert.equal(f.notices().at(-1), 'lvbt_left to Admin');
  f.db.raw.close();
});

void test('a new lead is not told to wait for a first task', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  const { CommitteeService } = await import('../src/committees');
  const assigned = await new CommitteeService(f.db).assign({
    personId: ana,
    committeeId: 'events',
    role: 'lead',
    actorId: f.admin,
    operationId: 'make-lead',
  });
  assert.equal(assigned.kind, 'ok');
  assert.equal(f.notices().includes('team_joined to Ana'), false);
  f.db.raw.close();
});

void test('a team that tries instant joining takes people right away, then stops after 60 days', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  assert.equal(await joinTeamNow(f.db, ana, 'events', NOW), 'closed');
  assert.equal(
    await setInstantJoin(f.db, f.leadActor, { committeeId: 'events', on: true }, NOW),
    false,
  );
  assert.equal(
    await setInstantJoin(f.db, f.adminActor, { committeeId: 'events', on: true }, NOW),
    true,
  );
  assert.equal(await joinTeamNow(f.db, ana, 'events', NOW), 'joined');
  assert.equal(await joinTeamNow(f.db, ana, 'events', NOW), 'already');
  assert.deepEqual(await at(f, ana), ['on_team', 'first_task', '2026-12-13']);
  assert.deepEqual(f.notices(), ['team_joined to Ana', 'team_joined to Lead']);
  assert.equal(await joinTeamNow(f.db, await f.member('Ben'), 'events', later(61)), 'closed');
  f.db.raw.close();
});

void test('a failed email is tried again, then shown to administrators until someone sends it', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  await saveNextMeeting(f.db, f.leadActor, 'events', {
    on: '2026-12-18',
    details: '6 pm at the library',
  });
  assert.equal((await teamDetails(f.db, 'events', NOW))?.nextMeetingDetails, '6 pm at the library');
  assert.equal((await teamDetails(f.db, 'events', later(10)))?.nextMeetingOn, null);
  await new CommitteeApplicationService(f.db).submit(ana, events, blank, NOW);
  const [first, second] = await takeNotices(f.db, NOW);
  assert.ok(first);
  assert.ok(second);
  assert.deepEqual(await takeNotices(f.db, NOW), [], 'nobody else sends the same email');
  const details = await noticeDetails(f.db, first, NOW);
  assert.deepEqual(
    [
      details?.to.email,
      details?.contact?.name,
      details?.application?.title,
      details?.team?.nextMeetingOn,
    ],
    ['ana@example.org', 'Lead', 'Events Committee', '2026-12-18'],
  );
  await finishNotice(f.db, second.id, 'sent', NOW);
  let time = NOW;
  for (let attempt = 1; attempt <= NOTICE_ATTEMPTS; attempt += 1) {
    if (attempt > 1)
      assert.deepEqual(
        (await takeNotices(f.db, time)).map((entry) => entry.id),
        [first.id],
      );
    await finishNotice(f.db, first.id, 'failed', time);
    time = new Date(time.getTime() + 3_600_000);
  }
  assert.deepEqual(await takeNotices(f.db, later(30)), []);
  const [stuck] = await failedNotices(f.db, f.adminActor);
  assert.deepEqual([stuck?.recipientName, stuck?.retrying], ['Ana', false]);
  assert.deepEqual(await failedNotices(f.db, f.leadActor), []);
  assert.equal(await retryNotices(f.db, f.leadActor, time), 0);
  assert.equal(await retryNotices(f.db, f.adminActor, time), 1);
  assert.equal((await takeNotices(f.db, time)).length, 1);
  f.db.raw.close();
});

void test('a welcome moves someone on, and members and subscribers are counted separately', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  const welcome = new WelcomeService(f.db);
  await welcome.claim(f.adminActor, ana, { operationId: 'claim', now: NOW });
  await welcome.complete(f.adminActor, ana, {
    operationId: 'done',
    now: later(1),
    method: 'email',
    note: '',
  });
  assert.deepEqual(await at(f, ana), ['welcomed', 'suggest_team', '2026-12-18']);
  assert.equal((await journeyFor(f.db, ana))?.welcomedByName, 'Admin');
  await f.people.withdrawConsent(ana, {
    scope: 'newsletter',
    source: 'account',
    withdrawnAt: later(2).toISOString(),
  });
  assert.deepEqual(await new JourneyService(f.db).totals(), { members: 3, subscribers: 2 });
  f.db.raw.close();
});

void test('merging duplicates keeps tasks and preferences, within the statement limits', async () => {
  const { RELATED_TABLES } = await import('../src/merge-state');
  assert.ok('volunteer_tasks' in RELATED_TABLES && 'member_preferences' in RELATED_TABLES);
  // D1 allows 100 bound values in a statement; the merge receipt binds four per table and seven more.
  assert.ok(Object.keys(RELATED_TABLES).length * 4 + 7 + 24 < 100);
});
