import assert from 'node:assert/strict';
import test from 'node:test';
import { CommitteeApplicationService } from '@lasvegasfortransit/platform-storage/committee-applications';
import { saveNextMeeting } from '@lasvegasfortransit/platform-storage/team-details';
import {
  failedNotices,
  queueOverdueSummaries,
} from '@lasvegasfortransit/platform-storage/member-notices';
import { sendMemberNotices } from '../src/member-notices';
import { firstTask } from '../../platform-storage/tests/support/first-task';
import { blank, later, NOW, volunteers } from '../../platform-storage/tests/support/volunteers';

interface Sent {
  to: string[];
  subject: string;
  text: string;
  html: string;
}
function outbox(status = 200) {
  const sent: Sent[] = [];
  const fetcher: typeof fetch = (_url, init) => {
    sent.push(JSON.parse(init?.body as string) as Sent);
    return Promise.resolve(new Response('{}', { status }));
  };
  return { sent, fetcher };
}

void test('an application tells the applicant who reads it and by when, and gives the lead a link', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  const applications = new CommitteeApplicationService(f.db);
  const target = { committeeId: 'events', roleSlug: null, roleTitle: null };
  const application = await applications.submit(ana, target, blank, NOW);
  assert.ok(application.kind === 'ok');
  const env = { PLATFORM_DB: f.db, LVBT_RESEND_API_KEY: 'key' };
  const { sent, fetcher } = outbox();
  assert.deepEqual(await sendMemberNotices(env, { now: NOW, fetcher }), { sent: 2, failed: 0 });
  const toAna = sent.find((email) => email.to[0] === 'ana@example.org');
  const toLead = sent.find((email) => email.to[0] === 'lead@example.org');
  assert.match(
    toAna?.text ?? '',
    /Lead is reading your application for Events Committee. You will hear back by Sun, Dec 13/,
  );
  assert.match(toAna?.text ?? '', /Write to Lead at lead@example.org/);
  assert.match(
    toLead?.text ?? '',
    new RegExp(`staff.lasvegasfortransit.org/applications/${application.id}/`),
  );
  await saveNextMeeting(f.db, f.leadActor, 'events', {
    on: '2026-12-17',
    details: '6 pm <library>',
  });
  await applications.accept(
    f.leadActor,
    application.id,
    { committeeId: '', operationId: 'accept', note: 'Glad to have you', task: firstTask(later(1)) },
    later(1),
  );
  await sendMemberNotices(env, { now: later(1), fetcher });
  const accepted = sent.at(-1);
  assert.equal(sent.length, 3, 'one email covers the team, the task, the lead and the meeting');
  assert.match(accepted?.text ?? '', /First task: Help set up the November meeting/);
  assert.match(accepted?.text ?? '', /Finish by: Fri, Dec 18/);
  assert.match(accepted?.text ?? '', /Next team meeting: Thu, Dec 17. 6 pm <library>/);
  assert.match(accepted?.html ?? '', /6 pm &lt;library&gt;/);
  assert.doesNotMatch(sent.map((email) => email.text).join(''), /\{\w+\}|undefined/);
  f.db.raw.close();
});

void test('an email that fails, or cannot be sent yet, stays queued and shows to administrators', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  const target = { committeeId: 'events', roleSlug: null, roleTitle: null };
  await new CommitteeApplicationService(f.db).submit(ana, target, blank, NOW);
  const { fetcher } = outbox(500);
  const env = { PLATFORM_DB: f.db, LVBT_RESEND_API_KEY: 'key' };
  assert.deepEqual(await sendMemberNotices(env, { now: NOW, fetcher }), { sent: 0, failed: 2 });
  assert.equal((await failedNotices(f.db, f.adminActor)).length, 2);
  await sendMemberNotices({ PLATFORM_DB: f.db }, { now: later(1) });
  assert.deepEqual(
    (await failedNotices(f.db, f.adminActor)).map((entry) => entry.error),
    ['not_configured', 'not_configured'],
  );
  f.db.raw.close();
});

void test('the overdue email says what each volunteer is waiting for', async () => {
  const f = await volunteers();
  const ana = await f.member('Ana');
  const target = { committeeId: 'events', roleSlug: null, roleTitle: null };
  await new CommitteeApplicationService(f.db).submit(ana, target, blank, NOW);
  await f.member('Ben');
  const env = { PLATFORM_DB: f.db, LVBT_RESEND_API_KEY: 'key' };
  const { sent, fetcher } = outbox();
  await sendMemberNotices(env, { now: NOW, fetcher });
  await queueOverdueSummaries(f.db, later(10), '2026-12-20');
  await sendMemberNotices(env, { now: later(10), fetcher });
  const summary = sent.find(
    (email) => email.subject.includes('overdue') && email.text.includes('Ben'),
  );
  assert.match(summary?.text ?? '', /Applied for Events Committee, due .+: Ana/);
  assert.match(summary?.text ?? '', /New member, needs a welcome, due .+: Ben/);
  f.db.raw.close();
});
