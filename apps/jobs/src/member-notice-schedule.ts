export interface MemberNoticeEnv {
  LVBT_RESEND_API_KEY?: string;
}
/**
 * Without the key this worker leaves emails queued. The website and staff portal still send them
 * the next time someone saves a change.
 */
export function canSendMemberNotices(env: MemberNoticeEnv): boolean {
  return Boolean(env.LVBT_RESEND_API_KEY);
}

const FIRST_HOUR = 8;
const lasVegasHour = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  hour: 'numeric',
  hourCycle: 'h23',
});
/** Leads hear about late replies in the morning. A missed hour is made up later the same day. */
export function overdueSummaryDue(now: Date): boolean {
  return Number(lasVegasHour.format(now)) >= FIRST_HOUR;
}
