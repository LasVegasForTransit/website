import { formatDate, t } from '@lasvegasfortransit/platform-core/messages';
import {
  daysBetween,
  formatDay,
  lasVegasDay,
} from '@lasvegasfortransit/platform-core/las-vegas-day';
import type { NeedKind } from '@lasvegasfortransit/platform-core/journey';
import type {
  Journey,
  Need,
  PipelinePerson,
} from '@lasvegasfortransit/platform-storage/volunteer-journeys';
import type { StaffContext } from './context';
import { openingHref } from './openings';

/** Words for a row's deadline. `attention` marks it as late. */
export interface Deadline {
  label: string;
  tone: 'attention' | 'plain' | 'neutral';
}
export function deadline(dueDay: string | null, now = new Date()): Deadline {
  if (!dueDay) return { label: t('staff.volunteers.noDeadline'), tone: 'neutral' };
  const days = daysBetween(lasVegasDay(now), dueDay);
  if (days < 0) return { label: t('staff.volunteers.late', { count: -days }), tone: 'attention' };
  return days === 0
    ? { label: t('staff.volunteers.dueToday'), tone: 'attention' }
    : { label: t('staff.volunteers.due', { date: formatDay(dueDay) }), tone: 'plain' };
}
export function dueDay(at: string | null): string | null {
  return at ? lasVegasDay(new Date(at)) : null;
}
export const toneClass = {
  attention: 'staff-status-attention',
  plain: '',
  neutral: 'staff-status-neutral',
} as const;

const NEED_LINKS: Record<NeedKind, (need: Need) => string> = {
  reply_application: (need) => `/applications/${need.id}/`,
  confirm_task: (need) => `/tasks/${need.id}/`,
  late_task: (need) => `/tasks/${need.id}/`,
  welcome: (need) => `/welcome/${need.id}/`,
  suggest_team: (need) => `/suggest/${need.id}/`,
  first_task: (need) => `/tasks/new/?person=${need.id}&team=${need.teamId ?? ''}`,
  next_task: (need) => `/tasks/new/?person=${need.id}&team=${need.teamId ?? ''}`,
  check_in: (need) => `/people/${need.id}/#next-step`,
  choose_lead: (need) => `/committees/#team-${need.id}`,
  listing_owner: (need) => openingHref({ kind: need.openingKind ?? 'role', id: need.id }),
  failed_emails: () => '/emails/',
  failed_alerts: () => '/applications/alerts/',
};
export function needLink(need: Need): string {
  return NEED_LINKS[need.kind](need);
}
export function needAction(need: Need): string {
  return t(`staff.volunteers.actions.${need.kind}`);
}
/** Who should do it, for administrators, who see every team's work. */
export function needOwner(need: Need): string | null {
  if (need.kind === 'welcome' || need.kind === 'suggest_team') return null;
  return need.teamName
    ? t('staff.volunteers.ownerTeam', { team: need.teamName })
    : t('staff.volunteers.ownerAdmin');
}

/** One line on what happens next for someone, for the pipeline and their profile. */
export function stepLine(entry: Journey): string {
  if (entry.stage === 'left') return t('staff.volunteers.step.left');
  if (entry.step === null)
    return entry.teamRole === 'lead'
      ? t('staff.volunteers.step.lead')
      : t('staff.volunteers.step.administrator');
  if (entry.step === 'suggest_team' && entry.stepDueAt === null && entry.lastCheckInAt)
    return t('staff.volunteers.step.suggested', {
      date: formatDate(new Date(entry.lastCheckInAt)),
    });
  return t(`staff.volunteers.step.${entry.step}`, { task: entry.taskTitle ?? '' });
}
export function stepDeadline(entry: Journey, now = new Date()): Deadline {
  const day = entry.stepDueOn ?? dueDay(entry.stepDueAt);
  // A check-in is only news once it is late.
  if (!day || (entry.step === 'check_in' && day > lasVegasDay(now)))
    return { label: t('staff.volunteers.onTrack'), tone: 'neutral' };
  return deadline(day, now);
}
/** Where staff do the next step, or null when it is the volunteer's turn. */
export function stepLink(entry: Journey): { href: string; label: string } | null {
  const team = entry.stepTeamId ?? '';
  switch (entry.step) {
    case 'reply_application':
      return {
        href: `/applications/${entry.applicationId ?? ''}/`,
        label: t('staff.volunteers.actions.reply_application'),
      };
    case 'answer_question':
      return {
        href: `/applications/${entry.applicationId ?? ''}/`,
        label: t('staff.applications.view'),
      };
    case 'confirm_task':
      return {
        href: `/tasks/${entry.taskId ?? ''}/`,
        label: t('staff.volunteers.actions.confirm_task'),
      };
    case 'finish_task':
      return { href: `/tasks/${entry.taskId ?? ''}/`, label: t('staff.volunteers.openTask') };
    case 'first_task':
    case 'next_task':
      return {
        href: `/tasks/new/?person=${entry.personId}&team=${team}`,
        label: t('staff.volunteers.actions.first_task'),
      };
    case 'welcome':
      return {
        href: `/welcome/${entry.personId}/`,
        label: t('staff.volunteers.actions.welcome'),
      };
    case 'suggest_team':
      return {
        href: `/suggest/${entry.personId}/`,
        label: t('staff.volunteers.actions.suggest_team'),
      };
    default:
      return null;
  }
}
export function pipelineName(person: PipelinePerson): string {
  return (
    [person.givenName, person.familyName].filter(Boolean).join(' ') ||
    t('staff.common.nameNotRecorded')
  );
}

const list = new Intl.ListFormat('en', { type: 'conjunction' });
/** "Events Committee and Media Committee", or null for administrators, who see every team. */
export async function ledTeams(staff: StaffContext): Promise<string | null> {
  if (staff.actor.staffAdmin) return null;
  const { results } = await staff.db
    .prepare(
      `SELECT c.name FROM committee_assignments a JOIN committees c ON c.id=a.committee_id WHERE a.person_id=? AND a.role='lead' AND a.ended_at IS NULL ORDER BY c.name`,
    )
    .bind(staff.actor.personId)
    .all<{ name: string }>();
  return list.format(results.map((row) => row.name));
}
