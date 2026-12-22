import type {
  AlertChoices,
  AlertOutcome,
} from '@lasvegasfortransit/platform-core/application-alerts';
import { consumeFormToken } from '@lasvegasfortransit/platform-storage/form-tokens';
import {
  retryAlerts,
  saveAlertSettings,
} from '@lasvegasfortransit/platform-storage/application-alerts';
import { t } from '@lasvegasfortransit/platform-core/messages';
import type { StaffContext } from './context';
import { field } from './forms';
import { messageResponse } from './responses';

const HERE = '/applications/alerts/';
/** The jobs worker holds the Discord bot token, so it talks to Discord for this page. */
async function call(staff: StaffContext, input: Record<string, unknown>): Promise<Response | null> {
  const discord = staff.accessConfiguration?.discord;
  if (!discord?.configured || !staff.newsletterJobs) return null;
  try {
    return await staff.newsletterJobs.fetch(
      new Request('https://jobs.internal/discord/application-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...input,
          actorId: staff.actor.personId,
          guildId: discord.contextId,
        }),
      }),
    );
  } catch {
    return null;
  }
}
/** Null when Discord does not respond. */
export async function alertChoices(staff: StaffContext): Promise<AlertChoices | null> {
  const response = await call(staff, { action: 'list' });
  return response?.ok ? await response.json() : null;
}
async function outcome(staff: StaffContext, input: Record<string, unknown>): Promise<AlertOutcome> {
  const response = await call(staff, input);
  if (!response) return 'unavailable';
  const { kind } = await response.json<{ kind: AlertOutcome }>();
  return kind;
}

const PROBLEMS = [
  'invalid',
  'channel_unavailable',
  'ping_unavailable',
  'ping_cannot_see',
  'off',
  'unavailable',
] as const;
/** What went wrong, from the address the form sent them back to. */
export function alertProblem(value: string | null): string | null {
  const problem = PROBLEMS.find((item) => item === value);
  return problem ? t(`staff.alerts.problems.${problem}`) : null;
}

async function run(staff: StaffContext, form: FormData): Promise<[AlertOutcome, string]> {
  const action = field(form, 'action', 20);
  if (action === 'retry') {
    await retryAlerts(staff.db, staff.actor);
    return ['ok', 'retried'];
  }
  if (action === 'test') return [await outcome(staff, { action: 'test' }), 'tested'];
  const channelId = field(form, 'channel', 21);
  // Turning alerts off works even while Discord is down.
  if (!channelId)
    return [(await saveAlertSettings(staff.db, staff.actor, null)) ? 'ok' : 'forbidden', 'saved'];
  return [
    await outcome(staff, { action: 'save', channelId, ping: field(form, 'ping', 100) }),
    'saved',
  ];
}
export async function alertAction(request: Request, staff: StaffContext): Promise<Response> {
  const form = await request.formData();
  if (
    !(await consumeFormToken(staff.db, staff.actor, {
      action: 'application-alerts',
      token: field(form, 'token', 43),
    }))
  )
    return messageResponse(t('staff.common.formExpired'), 409);
  const [kind, done] = await run(staff, form);
  if (kind === 'forbidden') return messageResponse(t('staff.common.accessDenied'), 403);
  const query = kind === 'ok' ? `done=${done}` : `problem=${kind}`;
  return new Response(null, { status: 303, headers: { Location: `${HERE}?${query}` } });
}
