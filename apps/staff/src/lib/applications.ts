import { t } from '@lasvegasfortransit/platform-core/messages';
import { leadCommitteeIds } from '@lasvegasfortransit/platform-core/permissions';
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { consumeFormToken } from '@lasvegasfortransit/platform-storage/form-tokens';
import {
  CommitteeApplicationService,
  NOTE_LIMIT,
  availableRanges,
  hourLabel,
  type AvailableDay,
  type DecisionOutcome,
  type StaffApplication,
} from '@lasvegasfortransit/platform-storage/committee-applications';
import type { StaffContext } from './context';
import { field } from './forms';
import { messageResponse } from './responses';
import { readTask } from './task-form';
import { deadline, dueDay, type Deadline } from './volunteers';

/** What the accept form sends when someone joins a project that has no team. */
export const NO_TEAM = 'none';

/** Administrators and committee leads decide applications. */
export function applicationsVisible(staff: StaffContext): boolean {
  return (
    staff.actor.membershipStatus === 'member' &&
    (staff.actor.staffAdmin || leadCommitteeIds(staff.actor).length > 0)
  );
}

export function applicantName(application: StaffApplication): string {
  return (
    [application.givenName, application.familyName].filter(Boolean).join(' ') ||
    t('staff.common.nameNotRecorded')
  );
}

const DAY_NAMES: Record<AvailableDay, string> = {
  mon: t('applications.monday'),
  tue: t('applications.tuesday'),
  wed: t('applications.wednesday'),
  thu: t('applications.thursday'),
  fri: t('applications.friday'),
  sat: t('applications.saturday'),
  sun: t('applications.sunday'),
};

function rangesByDay(slots: readonly string[]): Map<AvailableDay, string> {
  const lines = new Map<AvailableDay, string[]>();
  for (const range of availableRanges(slots)) {
    const hours = t('staff.applications.hoursRange', {
      start: hourLabel(range.start),
      end: hourLabel(range.end),
    });
    lines.set(range.day, [...(lines.get(range.day) ?? []), hours]);
  }
  return new Map([...lines].map(([day, hours]) => [day, hours.join(', ')]));
}

/** One line per day: the hours they're free, then the hours they could make if needed. */
export function applicationHours(
  application: StaffApplication,
): { day: string; free: string; ifNeeded: string }[] {
  const free = rangesByDay(application.availableHours);
  const ifNeeded = rangesByDay(application.ifNeededHours);
  return (Object.keys(DAY_NAMES) as AvailableDay[])
    .filter((day) => free.has(day) || ifNeeded.has(day))
    .map((day) => ({
      day: DAY_NAMES[day],
      free: free.get(day) ?? '',
      ifNeeded: ifNeeded.get(day) ?? '',
    }));
}

/** "Events Coordinator · Events Committee", the project alone without a team, or the team asked to join. */
export function applicationTarget(application: StaffApplication): string {
  const { roleTitle: role, committeeName: committee } = application;
  if (role && committee) return t('staff.applications.roleTarget', { role, committee });
  return role ?? committee ?? t('staff.applications.noCommittee');
}

/** When the reply is due, or that the applicant has a question to answer. */
export function applicationDeadline(application: StaffApplication): Deadline {
  return application.waitingOnApplicant
    ? { label: t('staff.applications.waitingOnThem'), tone: 'neutral' }
    : deadline(dueDay(application.replyBy));
}

/** "Nov 20" in Las Vegas time. */
export function applicationDay(iso: string | null): string {
  return iso
    ? new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'America/Los_Angeles',
      })
    : '';
}

/** "Accepted by Leon Staff · Nov 20", for a decided application. */
export function applicationDecision(application: StaffApplication): string {
  const by = application.decidedByName ?? '';
  const decision =
    application.state === 'accepted'
      ? t('staff.applications.accepted', { name: by })
      : application.state === 'declined'
        ? t('staff.applications.declined', { name: by })
        : application.closedReason === 'left_lvbt'
          ? t('staff.applications.closedLeft')
          : t('staff.applications.withdrawn');
  return t('staff.applications.decidedOn', {
    decision,
    date: applicationDay(application.decidedAt),
  });
}

type ActionKind = 'accept' | 'ask' | 'decline';
const INVALID: Record<ActionKind, string> = {
  accept: t('staff.applications.invalid'),
  ask: t('staff.applications.invalidQuestion'),
  decline: t('staff.applications.invalidNote'),
};

async function decide(
  form: FormData,
  staff: StaffContext,
  id: string,
  kind: ActionKind,
): Promise<DecisionOutcome> {
  const service = new CommitteeApplicationService(staff.db);
  const note = field(form, 'note', NOTE_LIMIT + 1);
  if (kind === 'ask') return await service.ask(staff.actor, id, note);
  const operationId = field(form, 'operation_id', 200) || ulid();
  if (kind === 'decline') return await service.decline(staff.actor, id, { operationId, note });
  const team = field(form, 'committee_id', 100);
  const committeeId = team === NO_TEAM ? null : team;
  const task = readTask(form);
  return await service.accept(staff.actor, id, { committeeId, operationId, note, task });
}

export async function applicationAction(
  request: Request,
  staff: StaffContext,
  id: string,
  kind: ActionKind,
): Promise<Response> {
  const form = await request.formData();
  if (
    !(await consumeFormToken(staff.db, staff.actor, {
      action: `application:${kind}:${id}`,
      token: field(form, 'token', 43),
    }))
  )
    return messageResponse(t('staff.applications.expired'), 409);
  const outcome = await decide(form, staff, id, kind);
  if (outcome.kind === 'forbidden' || outcome.kind === 'not_found')
    return messageResponse(t('staff.common.accessDenied'), 403);
  if (outcome.kind === 'invalid') return messageResponse(INVALID[kind], 400);
  if (outcome.kind !== 'ok') return messageResponse(t('staff.applications.changed'), 409);
  return new Response(null, { status: 303, headers: { Location: `/applications/${id}/` } });
}
