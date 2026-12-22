import {
  DiscordAlertClient,
  renderApplicationAlert,
  type AlertMention,
} from '@lasvegasfortransit/platform-integrations/application-alerts';
import { discordRateLimit } from '@lasvegasfortransit/platform-integrations/discord-rate-limit';
import type { DiscordOptions } from '@lasvegasfortransit/platform-integrations/discord-role-catalog';
import {
  discordRuntime,
  type DiscordRuntimeEnv,
} from '@lasvegasfortransit/platform-integrations/discord-runtime';
import {
  alertSettings,
  finishApplicationAlert,
  takeApplicationAlerts,
  type AlertSettings,
} from '@lasvegasfortransit/platform-storage/application-alerts';
import type { Db } from '@lasvegasfortransit/platform-storage/db';

type AlertEnv = DiscordRuntimeEnv & { PLATFORM_DB: Db };
/** Null pings nobody, which is also what happens once the chosen person can't be pinged. */
export function alertMention(settings: AlertSettings): AlertMention {
  if (settings.pingRoleId) return { roleId: settings.pingRoleId };
  return settings.pingDiscordId ? { userId: settings.pingDiscordId } : null;
}
export function alertClient(env: AlertEnv, options: DiscordOptions = {}) {
  const runtime = discordRuntime(env);
  return runtime
    ? {
        guildId: runtime.configuration.guildId,
        client: new DiscordAlertClient(runtime.configuration, {
          ...options,
          rateLimit: discordRateLimit(env.PLATFORM_DB, runtime.applicationId),
        }),
      }
    : null;
}

export async function sendApplicationAlerts(
  env: AlertEnv,
  options: DiscordOptions & { at?: Date } = {},
): Promise<{ sent: number; failed: number }> {
  const db = env.PLATFORM_DB;
  const at = options.at ?? new Date();
  const discord = alertClient(env, options);
  const result = { sent: 0, failed: 0 };
  if (!discord) return result;
  const settings = await alertSettings(db);
  const active = settings?.guildId === discord.guildId ? settings : null;
  for (const alert of await takeApplicationAlerts(db, at)) {
    let outcome = 'skipped';
    if (active && alert.waiting) {
      try {
        const message = renderApplicationAlert(alert, alertMention(active));
        await discord.client.post(active.channelId, message, `application:${alert.applicationId}`);
        outcome = 'sent';
        result.sent += 1;
      } catch (error) {
        outcome = failureKind(error);
        result.failed += 1;
      }
    }
    await finishApplicationAlert(db, alert.applicationId, outcome, at);
  }
  return result;
}
/** The kind of failure, never the provider's own words. */
function failureKind(error: unknown): string {
  return error instanceof Error && 'kind' in error && typeof error.kind === 'string'
    ? error.kind
    : 'failed';
}
