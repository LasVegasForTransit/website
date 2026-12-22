import { t } from '@lasvegasfortransit/platform-core/messages';
import { consumeFormToken } from '@lasvegasfortransit/platform-storage/form-tokens';
import {
  MEETING_LIMIT,
  saveNextMeeting,
  setInstantJoin,
} from '@lasvegasfortransit/platform-storage/team-details';
import type { StaffContext } from './context';
import { field } from './forms';
import { messageResponse } from './responses';

/** Save a change from the team page. Returns 'invalid' when the meeting needs fixing. */
export async function submitTeamAction(
  request: Request,
  staff: StaffContext,
  teamId: string,
): Promise<Response | 'invalid'> {
  const form = await request.formData();
  if (
    !(await consumeFormToken(staff.db, staff.actor, {
      action: `team:${teamId}`,
      token: field(form, 'token', 43),
    }))
  )
    return messageResponse(t('staff.common.formExpired'), 409);
  const action = field(form, 'action', 20);
  const back = (hash: string) =>
    new Response(null, { status: 303, headers: { Location: `/committees/${teamId}/#${hash}` } });
  if (action === 'meeting') {
    const outcome = await saveNextMeeting(staff.db, staff.actor, teamId, {
      on: field(form, 'meeting_on', 10),
      details: field(form, 'meeting_details', MEETING_LIMIT + 1),
    });
    if (outcome === 'invalid') return 'invalid';
    if (outcome === 'ok') return back('meeting');
  }
  if (
    (action === 'instant_start' || action === 'instant_stop') &&
    (await setInstantJoin(staff.db, staff.actor, {
      committeeId: teamId,
      on: action === 'instant_start',
    }))
  )
    return back('instant');
  return messageResponse(t('staff.common.accessDenied'), 403);
}
