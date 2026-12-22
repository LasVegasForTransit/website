import assert from 'node:assert/strict';
import test from 'node:test';
import {
  alertPeople,
  alertSettings,
  failedAlerts,
  finishApplicationAlert,
  retryAlerts,
  saveAlertSettings,
  takeApplicationAlerts,
} from '../src/application-alerts';
import { CommitteeApplicationService } from '../src/committee-applications';
import { JourneyService } from '../src/volunteer-journeys';
import { blank, later, NOW, volunteers } from './support/volunteers';

const LEADERSHIP = {
  guildId: '111111111111111111',
  channelId: '222222222222222222',
  channelName: 'leadership',
  pingPersonId: null,
  pingRole: null,
};
const EVENTS = { committeeId: 'events', roleSlug: null, roleTitle: null };
const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000);

async function fixture() {
  const f = await volunteers();
  const applications = new CommitteeApplicationService(f.db);
  const apply = async (
    name: string,
    target: Parameters<typeof applications.submit>[1] = EVENTS,
  ) => {
    const outcome = await applications.submit(await f.member(name), target, blank, NOW);
    assert.equal(outcome.kind, 'ok');
    return outcome.kind === 'ok' ? outcome.id : '';
  };
  const connectDiscord = (personId: string, account: string) =>
    f.db.raw
      .prepare(
        "INSERT INTO identities(id,person_id,platform,external_id,link_method,linked_at,created_at,updated_at) VALUES(?,?,'discord',?,'self_linked',?,?,?)",
      )
      .run(`discord-${account}`, personId, account, ...Array<string>(3).fill(NOW.toISOString()));
  const states = () =>
    (f.db.raw.prepare('SELECT state FROM application_alerts').all() as { state: string }[]).map(
      (row) => row.state,
    );
  return { ...f, applications, apply, connectDiscord, states };
}

void test('an application queues one alert, and only while alerts are on', async () => {
  const f = await fixture();
  await f.apply('Before');
  assert.deepEqual(f.states(), []);
  assert.equal(await saveAlertSettings(f.db, f.adminActor, LEADERSHIP), true);
  const team = await f.apply('Ana');
  const role = await f.apply('Ben', {
    committeeId: 'events',
    roleSlug: 'events-coordinator',
    roleTitle: 'Events Coordinator',
  });
  const due = await takeApplicationAlerts(f.db, NOW);
  assert.deepEqual(
    due
      .map(({ applicationId, title, team: on, replyBy, waiting }) => [
        applicationId,
        title,
        on,
        replyBy,
        waiting,
      ])
      .sort(),
    [
      [team, 'Events Committee', null, later(3).toISOString(), true],
      [role, 'Events Coordinator', 'Events Committee', later(3).toISOString(), true],
    ].sort(),
  );
  assert.deepEqual(await takeApplicationAlerts(f.db, NOW), [], 'a second run takes nothing');
});

void test('only administrators change where alerts go, and each change is recorded', async () => {
  const f = await fixture();
  assert.equal(await saveAlertSettings(f.db, f.leadActor, LEADERSHIP), false);
  assert.equal(await alertSettings(f.db), null);
  await saveAlertSettings(f.db, f.adminActor, LEADERSHIP);
  assert.equal(await saveAlertSettings(f.db, f.leadActor, null), false);
  assert.equal((await alertSettings(f.db))?.channelName, 'leadership');
  await f.apply('Ana');
  assert.equal(await saveAlertSettings(f.db, f.adminActor, null), true);
  assert.equal(await alertSettings(f.db), null);
  assert.deepEqual(f.states(), ['skipped'], 'turning alerts off drops the ones not sent');
  const audits = f.db.raw
    .prepare("SELECT count(*) AS n FROM staff_audits WHERE action='application_alerts.save'")
    .get() as { n: number };
  assert.equal(audits.n, 2);
});

void test('a person can be pinged while they are an administrator with Discord connected', async () => {
  const f = await fixture();
  const people = async () => (await alertPeople(f.db)).map((person) => ({ ...person }));
  assert.deepEqual(await people(), [{ id: f.admin, name: 'Admin', discordId: null }]);
  f.connectDiscord(f.admin, '333333333333333333');
  f.connectDiscord(f.lead, '444444444444444444');
  assert.deepEqual(await people(), [
    { id: f.admin, name: 'Admin', discordId: '333333333333333333' },
  ]);
  await saveAlertSettings(f.db, f.adminActor, { ...LEADERSHIP, pingPersonId: f.admin });
  assert.equal((await alertSettings(f.db))?.pingDiscordId, '333333333333333333');
  f.db.raw.prepare('DELETE FROM identities WHERE external_id=?').run('333333333333333333');
  const settings = await alertSettings(f.db);
  assert.equal(settings?.pingName, 'Admin');
  assert.equal(settings?.pingDiscordId, null);
});

void test('a failed alert is tried five times, then shown until someone sends it again', async () => {
  const f = await fixture();
  await saveAlertSettings(f.db, f.adminActor, LEADERSHIP);
  const id = await f.apply('Ana');
  let clock = 0;
  for (const wait of [5, 10, 20, 40, 0]) {
    assert.equal((await takeApplicationAlerts(f.db, minutes(clock))).length, 1);
    await finishApplicationAlert(f.db, id, 'permission_denied', minutes(clock));
    if (wait) assert.deepEqual(await takeApplicationAlerts(f.db, minutes(clock + wait - 1)), []);
    clock += wait;
  }
  assert.deepEqual(f.states(), ['failed']);
  assert.equal(await failedAlerts(f.db, f.adminActor), 1);
  assert.equal(await failedAlerts(f.db, f.leadActor), 0);
  const needs = await new JourneyService(f.db).needsYou(f.adminActor, NOW);
  assert.equal(needs.items.find((item) => item.kind === 'failed_alerts')?.count, 1);
  await retryAlerts(f.db, f.adminActor, minutes(clock));
  assert.equal((await takeApplicationAlerts(f.db, minutes(clock))).length, 1);
  await finishApplicationAlert(f.db, id, 'sent', minutes(clock));
  assert.deepEqual(f.states(), ['sent']);
  assert.equal(await failedAlerts(f.db, f.adminActor), 0);
});

void test('an application withdrawn before its alert goes out is no longer waiting', async () => {
  const f = await fixture();
  await saveAlertSettings(f.db, f.adminActor, LEADERSHIP);
  await f.apply('Ana');
  f.db.raw.exec(
    `UPDATE committee_applications SET state='withdrawn',decided_at='${NOW.toISOString()}'`,
  );
  assert.equal((await takeApplicationAlerts(f.db, NOW))[0]?.waiting, false);
});
