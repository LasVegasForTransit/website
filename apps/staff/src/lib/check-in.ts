import { t } from '@lasvegasfortransit/platform-core/messages';
import { consumeFormToken } from '@lasvegasfortransit/platform-storage/form-tokens';
import { recordCheckIn } from '@lasvegasfortransit/platform-storage/staff-outreach';
import type { StaffContext } from './context';
import { field } from './forms';
import { messageResponse } from './responses';

export async function submitCheckIn(
  form: FormData,
  staff: StaffContext,
  personId: string,
): Promise<Response> {
  if (
    !(await consumeFormToken(staff.db, staff.actor, {
      action: `check-in:${personId}`,
      token: field(form, 'token', 43),
    }))
  )
    return messageResponse(t('staff.common.profileExpired'), 409);
  const saved = await recordCheckIn(staff.db, staff.actor, {
    personId,
    note: field(form, 'note', 2001),
  });
  return saved
    ? new Response(null, {
        status: 303,
        headers: { Location: `/people/${personId}/?checked_in=1#next-step` },
      })
    : messageResponse(t('staff.common.accessDenied'), 403);
}
