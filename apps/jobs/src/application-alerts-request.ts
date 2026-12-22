// The staff portal asks which channels and roles an alert can use, saves the choice, and sends a
// test. Every answer checks that the person asking is still an administrator.
import type { AlertOutcome } from '@lasvegasfortransit/platform-core/application-alerts';
import {
  renderTestAlert,
  type AlertMention,
} from '@lasvegasfortransit/platform-integrations/application-alerts';
import type { DiscordOptions } from '@lasvegasfortransit/platform-integrations/discord-role-catalog';
import type { DiscordRuntimeEnv } from '@lasvegasfortransit/platform-integrations/discord-runtime';
import {
  alertPeople,
  alertSettings,
  saveAlertSettings,
  type NewAlertSettings,
} from '@lasvegasfortransit/platform-storage/application-alerts';
import type { Db } from '@lasvegasfortransit/platform-storage/db';
import { loadActor } from '@lasvegasfortransit/platform-storage/staff-roles';
import { alertClient, alertMention } from './application-alerts-send';
import { readDiscordInput } from './discord-request';

interface Input {
  actorId: string;
  guildId: string;
  action: 'list' | 'save' | 'test';
  channelId: string;
  ping: string;
}
type Discord = NonNullable<ReturnType<typeof alertClient>>;
const STATUS: Partial<Record<AlertOutcome, number>> = { ok: 200, forbidden: 403, unavailable: 503 };

function response(value: unknown, status = 200): Response {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
const answer = (kind: AlertOutcome) => response({ kind }, STATUS[kind] ?? 400);

function parse(value: unknown): Input | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { actorId, guildId, action, channelId = '', ping = '' } = value as Record<string, unknown>;
  if (![actorId, guildId, channelId, ping].every((x) => typeof x === 'string' && x.length <= 100))
    return null;
  if (!actorId || !guildId || !['list', 'save', 'test'].includes(String(action))) return null;
  return { actorId, guildId, action, channelId, ping } as Input;
}

/** Who to ping, from `person:<id>`, `role:<id>` or nothing. */
async function chosen(
  db: Db,
  discord: Discord,
  ping: string,
): Promise<
  | { mention: AlertMention; saved: Pick<NewAlertSettings, 'pingPersonId' | 'pingRole'> }
  | 'ping_unavailable'
  | 'invalid'
> {
  if (!ping) return { mention: null, saved: { pingPersonId: null, pingRole: null } };
  const [, kind, id] = /^(person|role):(.+)$/.exec(ping) ?? [];
  if (kind === 'role') {
    const role = (await discord.client.choices()).roles.find((item) => item.id === id);
    return role
      ? { mention: { roleId: role.id }, saved: { pingPersonId: null, pingRole: role } }
      : 'ping_unavailable';
  }
  if (kind !== 'person') return 'invalid';
  const person = (await alertPeople(db)).find((item) => item.id === id);
  return person?.discordId
    ? { mention: { userId: person.discordId }, saved: { pingPersonId: person.id, pingRole: null } }
    : 'ping_unavailable';
}
async function save(db: Db, input: Input, discord: Discord): Promise<AlertOutcome> {
  const { channels } = await discord.client.choices();
  const channel = channels.find((item) => item.id === input.channelId);
  if (!channel) return 'channel_unavailable';
  const ping = await chosen(db, discord, input.ping);
  if (typeof ping === 'string') return ping;
  const reach = await discord.client.reaches(channel.id, ping.mention);
  if (reach !== 'ok') return reach === 'missing' ? 'ping_unavailable' : 'ping_cannot_see';
  // Discord took a moment to answer, so check again that they may do this.
  const actor = await loadActor(db, input.actorId);
  const settings = {
    guildId: discord.guildId,
    channelId: channel.id,
    channelName: channel.name,
    ...ping.saved,
  };
  return actor && (await saveAlertSettings(db, actor, settings)) ? 'ok' : 'forbidden';
}
async function test(db: Db, discord: Discord): Promise<AlertOutcome> {
  const settings = await alertSettings(db);
  if (settings?.guildId !== discord.guildId) return 'off';
  await discord.client.post(
    settings.channelId,
    renderTestAlert(alertMention(settings)),
    `test:${crypto.randomUUID()}`,
  );
  return 'ok';
}
export async function handleApplicationAlertsRequest(
  request: Request,
  env: DiscordRuntimeEnv & { PLATFORM_DB: Db },
  options: DiscordOptions = {},
): Promise<Response> {
  if (request.method !== 'POST') return response({ kind: 'not_found' }, 404);
  if (request.headers.get('Content-Type') !== 'application/json') return answer('invalid');
  const input = parse(await readDiscordInput(request));
  if (!input) return answer('invalid');
  const db = env.PLATFORM_DB;
  const actor = await loadActor(db, input.actorId);
  if (!actor?.staffAdmin || actor.membershipStatus !== 'member') return answer('forbidden');
  const discord = alertClient(env, options);
  if (discord?.guildId !== input.guildId) return answer('unavailable');
  try {
    if (input.action === 'list') return response(await discord.client.choices());
    return answer(
      input.action === 'save' ? await save(db, input, discord) : await test(db, discord),
    );
  } catch {
    return answer('unavailable');
  }
}
