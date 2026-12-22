import { handleDiscordReadinessRequest } from './discord-readiness';
import { handleManualTaskUpdate } from './notion-task-manual';
export {
  WorkPreview,
  DiscordWorkCommands,
  DiscordWorkIngest,
  DiscordWorkEffects,
  DiscordWorkRefresh,
  DiscordWorkRouteScan,
} from './discord-work';
import type { TaskCheckinWorkerEnv } from '@lasvegasfortransit/platform-integrations/notion-task-runtime';
import type { DiscordRuntimeEnv } from '@lasvegasfortransit/platform-integrations/discord-runtime';
import type { BeehiivRuntimeEnv } from '@lasvegasfortransit/platform-integrations/beehiiv-runtime';
import type { MemberNoticeEnv } from './member-notice-schedule';
import { handleNewsletterEventRequest } from './newsletter-event';
import { handleNewsletterReviewRequest } from './newsletter-review';
import { handleDiscordDisconnectRequest } from './discord-disconnect';
import { handleDiscordJoinRequest } from './discord-join';
import { handleDiscordChannelsRequest } from './discord-channels';
import { handleApplicationAlertsRequest } from './application-alerts-request';
import { handleDiscordCommitteeRolesRequest } from './discord-committee-roles';
import { handleDiscordRegionRolesRequest } from './discord-region-roles';
import { runScheduledMembership } from './scheduled';
export {
  NewsletterAccount,
  NewsletterScan,
  NewsletterIncoming,
  NewsletterPollingChoices,
} from './newsletter';
export { DiscordAccount, DiscordScan, DiscordCommands } from './scheduled-discord';
export {
  StaffMaintenance,
  ProfileMaintenance,
  InactiveProfileMaintenance,
  ProviderCompletion,
} from './scheduled-maintenance';
export { MemberNotices, OverdueSummaries } from './member-notices';
export { ApplicationAlerts } from './application-alerts';
export {
  TaskCheckinEscalation,
  TaskCheckinRefresh,
  TaskCheckinRecovery,
  TaskCheckinDigest,
  TaskCheckinCommands,
  TaskCheckinScan,
  TaskCheckinQueue,
  TaskCheckinOperation,
} from './notion-task-checkins';
export default {
  async fetch(request, env) {
    if (request.url === 'https://jobs.internal/discord/readiness')
      return handleDiscordReadinessRequest(request, env);
    if (request.url === 'https://jobs.internal/notion/task-update')
      return handleManualTaskUpdate(request, env);
    if (request.url === 'https://jobs.internal/discord/channels')
      return await handleDiscordChannelsRequest(request, env);
    if (request.url === 'https://jobs.internal/discord/region-roles')
      return await handleDiscordRegionRolesRequest(request, env);
    if (request.url === 'https://jobs.internal/discord/committee-roles')
      return await handleDiscordCommitteeRolesRequest(request, env);
    if (request.url === 'https://jobs.internal/discord/application-alerts')
      return await handleApplicationAlertsRequest(request, env);
    if (request.url === 'https://jobs.internal/newsletter/review')
      return await handleNewsletterReviewRequest(request, env);
    if (request.url === 'https://jobs.internal/newsletter/event')
      return await handleNewsletterEventRequest(request, env);
    return request.url === 'https://jobs.internal/discord/disconnect'
      ? await handleDiscordDisconnectRequest(request, env)
      : await handleDiscordJoinRequest(request, env);
  },
  async scheduled(controller, env, context) {
    await runScheduledMembership(controller, env, context);
  },
} satisfies ExportedHandler<
  Env & DiscordRuntimeEnv & BeehiivRuntimeEnv & TaskCheckinWorkerEnv & MemberNoticeEnv
>;
