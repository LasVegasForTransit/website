import { WorkerEntrypoint } from 'cloudflare:workers';
import { lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { sendMemberNotices } from '@lasvegasfortransit/platform-integrations/member-notices';
import { queueOverdueSummaries } from '@lasvegasfortransit/platform-storage/member-notices';
import { runMeteredJob } from './job-database';
import type { MemberNoticeEnv } from './member-notice-schedule';

/** Sends volunteer emails that are due, including ones that failed before. */
export class MemberNotices extends WorkerEntrypoint<Env & MemberNoticeEnv> {
  async run() {
    return await runMeteredJob(this.env.PLATFORM_DB, 'MemberNotices', async (budget) => ({
      ...(await sendMemberNotices({
        PLATFORM_DB: budget.db,
        LVBT_RESEND_API_KEY: this.env.LVBT_RESEND_API_KEY,
      })),
      queries: budget.queries,
    }));
  }
}

/** Queues one email a day for each lead with replies that are late. */
export class OverdueSummaries extends WorkerEntrypoint<Env> {
  async run(scheduledTime: number) {
    return await runMeteredJob(this.env.PLATFORM_DB, 'OverdueSummaries', async (budget) => {
      const now = new Date(scheduledTime);
      await queueOverdueSummaries(budget.db, now, lasVegasDay(now));
      return { queries: budget.queries };
    });
  }
}
