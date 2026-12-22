// Writes and sends the emails queued in member_notices (platform-storage/src/member-notices.ts).
// The member site and the staff portal send right after a change; the jobs worker retries.
import { addDays, formatDay, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { REPLY_DAYS } from '@lasvegasfortransit/platform-core/journey';
import { formatDate, t } from '@lasvegasfortransit/platform-core/messages';
import { needReason } from '@lasvegasfortransit/platform-core/need-reason';
import type { Db } from '@lasvegasfortransit/platform-storage/db';
import {
  finishNotice,
  takeNotices,
  type NoticeKind,
} from '@lasvegasfortransit/platform-storage/member-notices';
import {
  noticeDetails,
  type NoticeDetails,
} from '@lasvegasfortransit/platform-storage/member-notice-details';
import { sendEmail, type Email } from './email';
import {
  transactionalEmailHtml,
  transactionalEmailText,
  type TransactionalEmail,
} from './transactional-email';

export const MEMBER_ORIGIN = 'https://lasvegasfortransit.org';
export const STAFF_ORIGIN = 'https://staff.lasvegasfortransit.org';

interface Draft extends Omit<TransactionalEmail, 'body' | 'note'> {
  subject: string;
  body: string[];
  /** Written to a lead or administrator, not to the volunteer. */
  staff?: boolean;
}
type Facts = [label: string, value: string][];
interface Words {
  details: NoticeDetails;
  /** The volunteer, for emails to a lead. */
  name: string;
  contact: string;
  team: string;
  title: string;
}

function meeting({ team }: NoticeDetails): Facts {
  return team?.nextMeetingOn
    ? [
        [
          t('notices.nextMeeting'),
          team.nextMeetingDetails
            ? t('notices.meeting', {
                date: formatDay(team.nextMeetingOn),
                details: team.nextMeetingDetails,
              })
            : formatDay(team.nextMeetingOn),
        ],
      ]
    : [];
}
function taskFacts({ task }: NoticeDetails, label: string): Facts {
  if (!task) return [];
  return [
    [label, task.details ? `${task.title}\n${task.details}` : task.title],
    [t('notices.finishBy'), formatDay(task.dueOn)],
  ];
}
function another({ another: listed }: NoticeDetails): Facts {
  return listed.map((entry) => [entry.timeEstimate, entry.title]);
}
const reviewLink = (details: NoticeDetails) =>
  `${STAFF_ORIGIN}/applications/${details.application?.id ?? ''}/`;
const teamLink = (details: NoticeDetails) =>
  `${STAFF_ORIGIN}/committees/${details.team?.id ?? ''}/`;

const DRAFTS: Record<NoticeKind, (words: Words) => Draft> = {
  application_received: ({ details, name, title }) => {
    const date = formatDate(new Date(details.application?.replyBy ?? details.notice.createdAt));
    return {
      staff: true,
      subject: t('notices.received.subject', { name, title }),
      heading: t('notices.received.heading', { name }),
      body: [t('notices.received.body', { name, title, date })],
      action: { href: reviewLink(details), label: t('notices.received.action') },
    };
  },
  application_sent: ({ details, contact, title }) => {
    const date = formatDate(new Date(details.application?.replyBy ?? details.notice.createdAt));
    return {
      subject: t('notices.sent.subject', { title }),
      heading: t('notices.sent.heading'),
      body: [t('notices.sent.body', { contact: capital(contact), title, date })],
      action: { href: `${MEMBER_ORIGIN}/account/`, label: t('notices.sent.action') },
    };
  },
  question_asked: ({ details, contact, title }) => {
    const asker = details.aboutName || contact;
    return {
      subject: t('notices.asked.subject', { title }),
      heading: t('notices.asked.heading', { contact: capital(asker) }),
      body: [t('notices.asked.body', { title, contact: asker }), `“${details.message}”`],
      action: {
        href: `${MEMBER_ORIGIN}/account/applications/?id=${details.application?.id ?? ''}`,
        label: t('notices.asked.action'),
      },
    };
  },
  question_answered: ({ details, name, title }) => ({
    staff: true,
    subject: t('notices.answered.subject', { name }),
    heading: t('notices.answered.heading', { name }),
    body: [t('notices.answered.body', { name, title }), `“${details.message}”`],
    action: { href: reviewLink(details), label: t('notices.answered.action') },
  }),
  application_accepted: ({ details, contact, team, title }) => ({
    // Someone accepted onto a project without a team is welcomed to the project.
    subject: t('notices.accepted.subject', { team: details.team ? team : title }),
    heading: t('notices.accepted.heading', { team: details.team ? team : title }),
    body: [
      t('notices.accepted.body', { contact: capital(contact) }),
      ...(details.application?.note ? [`“${details.application.note}”`] : []),
    ],
    facts: [...taskFacts(details, t('notices.firstTask')), ...meeting(details)],
    action: {
      href: `${MEMBER_ORIGIN}/account/tasks/?id=${details.task?.id ?? ''}`,
      label: t('notices.accepted.action'),
    },
  }),
  application_declined: ({ details, title }) => ({
    subject: t('notices.declined.subject', { title }),
    heading: t('notices.declined.heading', { title }),
    body: [
      t('notices.declined.body', { title }),
      ...(details.application?.note ? [`“${details.application.note}”`] : []),
      ...(details.another.length === 0 ? [t('notices.declined.none')] : []),
    ],
    facts: another(details),
    action: { href: `${MEMBER_ORIGIN}/join/#team`, label: t('notices.declined.action') },
  }),
  overdue_summary: ({ details }) => {
    const count = details.overdue.length;
    return {
      staff: true,
      subject: t('notices.overdue.subject', { count }),
      heading: t('notices.overdue.heading', { count }),
      body: [t('notices.overdue.body')],
      facts: details.overdue
        .slice(0, 10)
        .map((item) => [
          `${needReason(item)}${item.dueAt ? `, ${t('notices.overdue.since', { date: formatDate(new Date(item.dueAt)) })}` : ''}`,
          item.name,
        ]),
      action: { href: `${STAFF_ORIGIN}/`, label: t('notices.overdue.action') },
    };
  },
  task_given: ({ details, contact }) => ({
    subject: t('notices.given.subject', { title: details.task?.title ?? '' }),
    heading: t('notices.given.heading', { title: details.task?.title ?? '' }),
    body: [
      ...(details.task?.details ? [details.task.details] : []),
      t('notices.given.body', { contact }),
    ],
    facts: details.task ? [[t('notices.finishBy'), formatDay(details.task.dueOn)]] : [],
    action: {
      href: `${MEMBER_ORIGIN}/account/tasks/?id=${details.task?.id ?? ''}`,
      label: t('notices.given.action'),
    },
  }),
  task_submitted: ({ details, name }) => ({
    staff: true,
    subject: t('notices.submitted.subject', { name, title: details.task?.title ?? '' }),
    heading: t('notices.submitted.heading', { name }),
    body: [t('notices.submitted.body', { name })],
    facts: [
      [t('notices.task'), details.task?.title ?? ''],
      ...(details.task?.note
        ? ([[t('notices.submitted.note'), details.task.note]] satisfies Facts)
        : []),
    ],
    action: {
      href: `${STAFF_ORIGIN}/tasks/${details.task?.id ?? ''}/`,
      label: t('notices.submitted.action'),
    },
  }),
  task_confirmed: ({ details, contact }) => ({
    subject: t('notices.confirmed.subject', { title: details.task?.title ?? '' }),
    heading: t('notices.confirmed.heading'),
    body: [
      t('notices.confirmed.body', {
        contact: capital(contact),
        title: details.task?.title ?? '',
      }),
      t('notices.confirmed.next', { contact: capital(contact) }),
    ],
    action: { href: `${MEMBER_ORIGIN}/account/`, label: t('notices.confirmed.action') },
  }),
  team_invited: ({ details, contact, team }) => ({
    subject: t('notices.invited.subject', { team }),
    heading: t('notices.invited.heading', { team }),
    body: [
      t('notices.invited.body', { inviter: details.aboutName || capital(contact), team }),
      t('notices.invited.next'),
    ],
    facts: meeting(details),
    action: {
      href: `${MEMBER_ORIGIN}/account/apply/?team=${details.team?.id ?? ''}`,
      label: t('notices.invited.action'),
    },
  }),
  team_joined: ({ details, name, contact, team }) =>
    details.notice.aboutPersonId
      ? {
          staff: true,
          subject: t('notices.joinedLead.subject', { name, team }),
          heading: t('notices.joinedLead.heading', { name, team }),
          body: [
            t('notices.joinedLead.body', {
              date: formatDay(addDays(lasVegasDay(new Date(details.notice.createdAt)), REPLY_DAYS)),
            }),
          ],
          action: {
            href: `${STAFF_ORIGIN}/tasks/new/?person=${details.notice.aboutPersonId}&team=${details.team?.id ?? ''}`,
            label: t('notices.joinedLead.action'),
          },
        }
      : {
          subject: t('notices.joined.subject', { team }),
          heading: t('notices.joined.heading', { team }),
          body: [t('notices.joined.body', { contact: capital(contact) })],
          facts: meeting(details),
          action: { href: `${MEMBER_ORIGIN}/account/`, label: t('notices.joined.action') },
        },
  team_left: ({ details, name, team }) => ({
    staff: true,
    subject: t('notices.left.subject', { name, team }),
    heading: t('notices.left.heading', { name, team }),
    body: [t('notices.left.body', { name, team })],
    action: { href: teamLink(details), label: t('notices.left.action') },
  }),
  lvbt_left: ({ details, name, team }) => ({
    staff: true,
    subject: t('notices.leftLvbt.subject', { name }),
    heading: t('notices.leftLvbt.heading', { name }),
    body: [t('notices.leftLvbt.body', { name, team })],
    action: { href: teamLink(details), label: t('notices.leftLvbt.action') },
  }),
};

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Why they got the email, and who to ask. */
function closingNote({ contact }: NoticeDetails, staff: boolean | undefined): string {
  if (staff) return t('notices.staffNote');
  const { name, email } = contact ?? {};
  const questions = name && email ? [t('notices.questions', { name, email })] : [];
  return [...questions, t('notices.service')].join(' ');
}

/** The finished email for one notice. */
export function memberNoticeEmail(details: NoticeDetails): Email {
  const draft = DRAFTS[details.notice.kind]({
    details,
    name: details.aboutName || t('notices.someone'),
    contact: (details.contact?.name ?? '') || t('notices.theLead'),
    team: details.team?.name ?? t('notices.theTeam'),
    title: details.application?.title ?? '',
  });
  const content: TransactionalEmail = {
    heading: draft.heading,
    body: [
      details.to.givenName
        ? t('notices.greeting', { name: details.to.givenName })
        : t('notices.greetingUnnamed'),
      ...draft.body,
    ],
    ...(draft.facts ? { facts: draft.facts } : {}),
    ...(draft.action ? { action: draft.action } : {}),
    note: closingNote(details, draft.staff),
  };
  return {
    to: details.to.email,
    subject: draft.subject,
    template: details.notice.kind,
    text: `${transactionalEmailText(content)}\n\n${t('email.signOff')}`,
    html: transactionalEmailHtml(content),
  };
}

/**
 * Send what is due. It never throws: the change the email is about is already saved, and an
 * email that fails stays queued.
 */
export async function sendMemberNotices(
  env: { PLATFORM_DB: Db; LVBT_RESEND_API_KEY?: string | undefined },
  options: { now?: Date; limit?: number; fetcher?: typeof fetch } = {},
): Promise<{ sent: number; failed: number }> {
  const tally = { sent: 0, failed: 0 };
  try {
    const now = options.now ?? new Date();
    for (const notice of await takeNotices(env.PLATFORM_DB, now, options.limit ?? 5)) {
      const details = await noticeDetails(env.PLATFORM_DB, notice, now);
      const outcome = details
        ? await sendEmail(
            { resendApiKey: env.LVBT_RESEND_API_KEY },
            memberNoticeEmail(details),
            options.fetcher ?? fetch,
          )
        : 'skipped';
      await finishNotice(env.PLATFORM_DB, notice.id, outcome, now);
      if (outcome === 'sent') tally.sent += 1;
      else if (outcome !== 'skipped') tally.failed += 1;
    }
  } catch (error) {
    console.error('Volunteer emails could not be sent', error instanceof Error ? error.name : '');
  }
  return tally;
}
