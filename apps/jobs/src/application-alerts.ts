import { WorkerEntrypoint } from 'cloudflare:workers';
import type { DiscordRuntimeEnv } from '@lasvegasfortransit/platform-integrations/discord-runtime';
import { runMeteredJob } from './job-database';
import { sendApplicationAlerts } from './application-alerts-send';

/** Posts to Discord when someone applies, including alerts that failed before. */
export class ApplicationAlerts extends WorkerEntrypoint<Env & DiscordRuntimeEnv> {
  async run() {
    return await runMeteredJob(this.env.PLATFORM_DB, 'ApplicationAlerts', async (budget) => ({
      ...(await sendApplicationAlerts({ ...this.env, PLATFORM_DB: budget.db })),
      queries: budget.queries,
    }));
  }
}
