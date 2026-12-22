// Everything an email about volunteering needs, read when it is sent. Null means it no longer
// makes sense to send it: the person or the record is gone, or things have moved on.
import { loadActor } from './staff-roles';
import { CommitteeApplicationService } from './committee-applications';
import type { Db } from './db';
import { responsibleFor, type Contact, type Notice } from './member-notices';
import { publicOpenings } from './openings';
import { teamDetails, type TeamDetails } from './team-details';
import { JourneyService, type Need } from './volunteer-journeys';

export interface NoticeDetails {
  notice: Notice;
  to: { email: string; givenName: string };
  /** The volunteer it is about, or the staff member who asked. */
  aboutName: string;
  team: TeamDetails | null;
  /** Who to ask, by name. */
  contact: Contact | null;
  application: { id: string; title: string; replyBy: string; note: string } | null;
  message: string;
  task: { id: string; title: string; details: string; dueOn: string; note: string } | null;
  overdue: Need[];
  /** Another way to help, for someone who was declined. */
  another: { title: string; slug: string; timeEstimate: string }[];
}

interface PersonRow {
  given_name: string | null;
  family_name: string | null;
  email: string | null;
}
async function person(db: Db, id: string | null): Promise<PersonRow | null> {
  if (!id) return null;
  return await db
    .prepare('SELECT given_name,family_name,email FROM people WHERE id=? AND deleted_at IS NULL')
    .bind(id)
    .first<PersonRow>();
}
const fullName = (row: PersonRow | null) =>
  [row?.given_name, row?.family_name].filter(Boolean).join(' ');

interface ApplicationRow {
  id: string;
  title: string;
  submitted_at: string;
  decision_note: string;
  decided_by: string | null;
  owner_id: string | null;
  message: string | null;
}
type ApplicationDetails = Pick<NoticeDetails, 'application' | 'message' | 'contact'>;
async function applicationDetails(
  db: Db,
  notice: Notice,
  applicationId: string,
): Promise<ApplicationDetails | null> {
  const row = await db
    .prepare(
      `SELECT a.id,coalesce(a.role_title,c.name,'') AS title,a.submitted_at,a.decision_note,a.decided_by,o.owner_id,
       (SELECT body FROM application_messages WHERE application_id=a.id AND from_applicant=? ORDER BY sent_at DESC,id DESC LIMIT 1) AS message
       FROM committee_applications a LEFT JOIN committees c ON c.id=a.committee_id LEFT JOIN openings o ON o.slug=a.role_slug WHERE a.id=?`,
    )
    .bind(notice.kind === 'question_answered' ? 1 : 0, applicationId)
    .first<ApplicationRow>();
  if (!row) return null;
  const own = await new CommitteeApplicationService(db).own(notice.personId, row.id);
  const named = notice.kind === 'application_accepted' ? row.decided_by : row.owner_id;
  return {
    application: {
      id: row.id,
      title: row.title,
      replyBy:
        own?.replyBy ?? new Date(Date.parse(row.submitted_at) + 3 * 86_400_000).toISOString(),
      note: row.decision_note,
    },
    message: row.message ?? '',
    contact: (await responsibleFor(db, notice.committeeId, named))[0] ?? null,
  };
}

interface TaskRow {
  id: string;
  title: string;
  details: string;
  due_on: string;
  submit_note: string;
  contact_id: string | null;
  committee_id: string | null;
  state: string;
}
/** The state a task has to be in for the email about it to make sense. */
const TASK_STATE: Partial<Record<Notice['kind'], string>> = {
  task_submitted: 'submitted',
  task_given: 'assigned',
};
async function taskDetails(
  db: Db,
  notice: Notice,
  taskId: string,
): Promise<Pick<NoticeDetails, 'task' | 'contact'> | null> {
  const row = await db
    .prepare(
      `SELECT id,title,details,due_on,submit_note,contact_id,committee_id,state FROM volunteer_tasks WHERE id=?`,
    )
    .bind(taskId)
    .first<TaskRow>();
  const expected = TASK_STATE[notice.kind];
  if (!row || (expected && row.state !== expected)) return null;
  return {
    task: {
      id: row.id,
      title: row.title,
      details: row.details,
      dueOn: row.due_on,
      note: row.submit_note,
    },
    contact: (await responsibleFor(db, row.committee_id, row.contact_id))[0] ?? null,
  };
}

/** What the daily summary lists. Null when there is nothing left to say in it. */
async function overdueNeeds(db: Db, notice: Notice, now: Date): Promise<Need[] | null> {
  if (notice.kind !== 'overdue_summary') return [];
  const actor = await loadActor(db, notice.personId);
  if (!actor) return null;
  const needs = await new JourneyService(db).needsYou(actor, now);
  const overdue = needs.items.filter((item) => item.overdue);
  return overdue.length > 0 ? overdue : null;
}

async function otherWork(
  db: Db,
  title: string | undefined,
  now: Date,
): Promise<NoticeDetails['another']> {
  return (await publicOpenings(db, now))
    .filter((entry) => entry.title !== title)
    .slice(0, 3)
    .map(({ title: name, slug, timeEstimate }) => ({ title: name, slug, timeEstimate }));
}

/** The application and task it is about. Null when either no longer fits the email. */
async function subject(
  db: Db,
  notice: Notice,
): Promise<(ApplicationDetails & Pick<NoticeDetails, 'task'>) | null> {
  const none = { application: null, message: '', contact: null };
  const about = notice.applicationId
    ? await applicationDetails(db, notice, notice.applicationId)
    : none;
  if (!about) return null;
  if (!notice.taskId) return { ...about, task: null };
  const work = await taskDetails(db, notice, notice.taskId);
  return work && { ...about, task: work.task, contact: about.contact ?? work.contact };
}

export async function noticeDetails(
  db: Db,
  notice: Notice,
  now = new Date(),
): Promise<NoticeDetails | null> {
  const recipient = await person(db, notice.personId);
  if (!recipient?.email) return null;
  const about = await subject(db, notice);
  if (!about) return null;
  const overdue = await overdueNeeds(db, notice, now);
  if (!overdue) return null;
  const team = notice.committeeId ? await teamDetails(db, notice.committeeId, now) : null;
  return {
    ...about,
    notice,
    to: { email: recipient.email, givenName: recipient.given_name ?? '' },
    aboutName: fullName(await person(db, notice.aboutPersonId)),
    team,
    contact: about.contact ?? team?.contacts[0] ?? null,
    overdue,
    another:
      notice.kind === 'application_declined'
        ? await otherWork(db, about.application?.title, now)
        : [],
  };
}
