import { t } from './messages';
import type { NeedKind } from './journey';

/** Why someone is in "Needs you", in the words the staff portal and the overdue email share. */
export function needReason(need: {
  kind: NeedKind;
  subject: string | null;
  teamName: string | null;
  answered: boolean;
  count: number;
}): string {
  const subject = need.subject ?? need.teamName ?? '';
  if (need.kind === 'failed_emails' || need.kind === 'failed_alerts')
    return t(`staff.volunteers.needs.${need.kind}`, { count: need.count });
  if (need.kind === 'reply_application' && need.answered)
    return t('staff.volunteers.needs.answered', { subject });
  return t(`staff.volunteers.needs.${need.kind}`, { subject });
}
