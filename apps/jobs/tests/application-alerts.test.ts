import assert from 'node:assert/strict';
import test from 'node:test';
import { memoryDb } from '@lasvegasfortransit/platform-storage/test-db';
import { PersonService } from '@lasvegasfortransit/platform-storage/person-service';
import { CommitteeApplicationService } from '@lasvegasfortransit/platform-storage/committee-applications';
import { alertSettings } from '@lasvegasfortransit/platform-storage/application-alerts';
import { handleApplicationAlertsRequest } from '../src/application-alerts-request';
import { sendApplicationAlerts } from '../src/application-alerts-send';

const GUILD = '111111111111111111',
  BOT = '333333333333333333',
  BOT_ROLE = '444444444444444444',
  MEMBER_ROLE = '555555555555555555',
  BOARD_ROLE = '666666666666666666',
  QUIET_ROLE = '777777777777777777',
  PRESIDENT = '888888888888888888',
  CATEGORY = '100000000000000001',
  LEADERSHIP = '100000000000000002',
  GENERAL = '100000000000000003',
  LOCKED = '100000000000000004',
  VOICE = '100000000000000005';
const VIEW = 1024,
  SEND = 2048;
interface Sent {
  channel: string;
  body: {
    allowed_mentions: unknown;
    components: { content?: string; components?: { url: string }[] }[];
    nonce: string;
  };
}

async function fixture() {
  const db = memoryDb(),
    people = new PersonService(db);
  const add = async (name: string) =>
    (
      await people.upsertFromSource({
        source: 'join_form',
        fields: { email: `${name}@example.invalid`, given_name: name },
        consent: {
          scope: 'newsletter',
          source: 'join_form',
          method: 'checkbox',
          wordingVersion: 'fixture',
        },
      })
    ).person.id;
  const president = await add('Amina');
  const stamp = new Date().toISOString();
  db.raw.prepare('INSERT INTO staff_administrators VALUES(?,?,?)').run(president, 'fixture', stamp);
  db.raw
    .prepare(
      "INSERT INTO identities(id,person_id,platform,external_id,link_method,linked_at,created_at,updated_at) VALUES('d',?,'discord',?,'self_linked',?,?,?)",
    )
    .run(president, PRESIDENT, stamp, stamp, stamp);
  db.raw.exec("UPDATE committees SET taking_applications=1 WHERE id='events'");
  const env = {
    PLATFORM_DB: db,
    LVBT_DEPLOYMENT_ENV: 'preview',
    LVBT_DISCORD_SYNC_ENABLED: 'true',
    LVBT_DISCORD_APPLICATION_ID: '222222222222222222',
    LVBT_DISCORD_GUILD_ID: GUILD,
    LVBT_DISCORD_PRODUCTION_GUILD_ID: '999999999999999999',
    LVBT_DISCORD_MEMBER_ROLE_ID: MEMBER_ROLE,
    LVBT_DISCORD_BOT_TOKEN: 'fixture-token',
  };
  const role = (id: string, name: string, permissions: number, extra = {}) => ({
    id,
    name,
    position: 1,
    permissions: String(permissions),
    managed: false,
    mentionable: false,
    ...extra,
  });
  const hidden = { id: GUILD, type: 0, allow: '0', deny: String(VIEW) };
  const channel = (id: string, name: string, type: number, more = {}) => ({
    id,
    name,
    type,
    position: Number(id.slice(-1)),
    parent_id: null,
    permission_overwrites: [] as { id: string; type: number; allow: string; deny: string }[],
    ...more,
  });
  const server = {
    status: 200,
    presidentRoles: [BOARD_ROLE],
    sent: [] as Sent[],
    roles: [
      role(GUILD, '@everyone', VIEW | SEND),
      role(BOT_ROLE, 'LVBT Bot', 0, { managed: true }),
      role(BOARD_ROLE, 'Board', 0, { mentionable: true }),
      role(QUIET_ROLE, 'Quiet', 0),
    ],
    channels: [
      channel(CATEGORY, 'Staff', 4),
      channel(LEADERSHIP, 'leadership', 0, {
        parent_id: CATEGORY,
        permission_overwrites: [
          hidden,
          { id: BOT, type: 1, allow: String(VIEW | SEND), deny: '0' },
          { id: BOARD_ROLE, type: 0, allow: String(VIEW), deny: '0' },
        ],
      }),
      channel(GENERAL, 'general', 0),
      channel(LOCKED, 'locked', 0, { permission_overwrites: [hidden] }),
      channel(VOICE, 'voice', 2),
    ],
  };
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const path = url.pathname.replace('/api/v10', '');
    if (init?.method === 'POST') {
      const channelId = path.split('/')[2] ?? '';
      if (server.status !== 200)
        return await Promise.resolve(
          Response.json({ message: 'secret detail' }, { status: server.status }),
        );
      server.sent.push({
        channel: channelId,
        body: JSON.parse(init.body as string) as Sent['body'],
      });
      return await Promise.resolve(
        Response.json({ id: '121212121212121212', channel_id: channelId }),
      );
    }
    if (path === '/users/@me') return Response.json({ id: BOT, bot: true });
    if (path.endsWith('/roles')) return Response.json(server.roles);
    if (path.endsWith('/channels')) return Response.json(server.channels);
    if (path.endsWith(`/members/${BOT}`))
      return Response.json({ user: { id: BOT, bot: true }, roles: [BOT_ROLE] });
    if (path.endsWith(`/members/${PRESIDENT}`))
      return Response.json({ user: { id: PRESIDENT }, roles: server.presidentRoles });
    return Response.json({ code: 10007 }, { status: 404 });
  };
  const ask = async (input: Record<string, unknown>, actorId = president) => {
    const response = await handleApplicationAlertsRequest(
      new Request('https://jobs.internal/discord/application-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorId, guildId: GUILD, ...input }),
      }),
      env,
      { fetch: fetcher },
    );
    return (await response.json()) as { kind?: string; channels?: unknown; roles?: unknown };
  };
  const apply = async (name: string) => {
    const outcome = await new CommitteeApplicationService(db).submit(
      await add(name),
      { committeeId: 'events', roleSlug: 'events-coordinator', roleTitle: 'Events *Coordinator*' },
      { note: 'My private note', availability: '' },
    );
    assert.equal(outcome.kind, 'ok');
    return outcome.kind === 'ok' ? outcome.id : '';
  };
  const send = (at?: Date) => sendApplicationAlerts(env, { fetch: fetcher, ...(at ? { at } : {}) });
  return { db, president, add, server, ask, apply, send, env };
}

void test('the list has channels the bot can post in and roles it can ping', async () => {
  const f = await fixture();
  assert.deepEqual(await f.ask({ action: 'list' }), {
    channels: [
      { id: GENERAL, name: 'general', category: null },
      { id: LEADERSHIP, name: 'leadership', category: 'Staff' },
    ],
    roles: [{ id: BOARD_ROLE, name: 'Board' }],
  });
  assert.deepEqual(await f.ask({ action: 'list' }, await f.add('Someone')), { kind: 'forbidden' });
  assert.deepEqual(await f.ask({ action: 'list', guildId: '999999999999999999' }), {
    kind: 'unavailable',
  });
});

void test('someone applies, and the president is pinged with a link and no applicant details', async () => {
  const f = await fixture();
  const ping = `person:${f.president}`;
  assert.deepEqual(await f.ask({ action: 'save', channelId: LEADERSHIP, ping }), { kind: 'ok' });
  const id = await f.apply('Rosa');
  assert.deepEqual(await f.send(), { sent: 1, failed: 0 });
  assert.deepEqual(await f.send(), { sent: 0, failed: 0 }, 'it posts once');
  const [message] = f.server.sent;
  assert.ok(message);
  assert.equal(message.channel, LEADERSHIP);
  assert.deepEqual(message.body.allowed_mentions, { parse: [], users: [PRESIDENT] });
  const text = JSON.stringify(message.body);
  assert.ok(
    message.body.components[0]?.content?.startsWith(
      `<@${PRESIDENT}> **New application: Events \\*Coordinator\\***`,
    ),
  );
  assert.equal(
    message.body.components[1]?.components?.[0]?.url,
    `https://staff.lasvegasfortransit.org/applications/${id}/`,
  );
  for (const secret of ['Rosa', 'example.invalid', 'private note'])
    assert.ok(!text.includes(secret));
});

void test('a role can be pinged instead', async () => {
  const f = await fixture();
  await f.ask({ action: 'save', channelId: LEADERSHIP, ping: `role:${BOARD_ROLE}` });
  assert.equal((await alertSettings(f.db))?.pingName, 'Board');
  assert.deepEqual(await f.ask({ action: 'test' }), { kind: 'ok' });
  assert.deepEqual(f.server.sent[0]?.body.allowed_mentions, { parse: [], roles: [BOARD_ROLE] });
});

void test('a choice that would not reach anyone is refused and changes nothing', async () => {
  const f = await fixture();
  const person = `person:${f.president}`;
  for (const [channelId, ping, kind] of [
    [LOCKED, person, 'channel_unavailable'],
    [VOICE, person, 'channel_unavailable'],
    [LEADERSHIP, `role:${QUIET_ROLE}`, 'ping_unavailable'],
    [LEADERSHIP, `person:${await f.add('Volunteer')}`, 'ping_unavailable'],
    [LEADERSHIP, 'everyone', 'invalid'],
  ] as const)
    assert.deepEqual(await f.ask({ action: 'save', channelId, ping }), { kind });
  f.server.presidentRoles = [];
  assert.deepEqual(await f.ask({ action: 'save', channelId: LEADERSHIP, ping: person }), {
    kind: 'ping_cannot_see',
  });
  assert.equal(await alertSettings(f.db), null);
  assert.deepEqual(await f.ask({ action: 'test' }), { kind: 'off' });
});

void test('a refused post is kept for another try without Discord’s own words', async () => {
  const f = await fixture();
  await f.ask({ action: 'save', channelId: LEADERSHIP, ping: '' });
  await f.apply('Rosa');
  f.server.status = 403;
  assert.deepEqual(await f.send(), { sent: 0, failed: 1 });
  const row = f.db.raw.prepare('SELECT state,last_error FROM application_alerts').get();
  assert.deepEqual({ ...(row as object) }, { state: 'queued', last_error: 'permission_denied' });
  f.server.status = 200;
  assert.deepEqual(await f.send(new Date(Date.now() + 6 * 60_000)), { sent: 1, failed: 0 });
  assert.deepEqual(f.server.sent[0]?.body.allowed_mentions, { parse: [] });
});

void test('the alert still posts when the chosen person can no longer be pinged', async () => {
  const f = await fixture();
  await f.ask({ action: 'save', channelId: LEADERSHIP, ping: `person:${f.president}` });
  f.db.raw.exec("DELETE FROM identities WHERE platform='discord'");
  await f.apply('Rosa');
  assert.deepEqual(await f.send(), { sent: 1, failed: 0 });
  assert.deepEqual(f.server.sent[0]?.body.allowed_mentions, { parse: [] });
});
