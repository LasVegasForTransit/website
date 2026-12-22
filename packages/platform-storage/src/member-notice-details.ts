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

export async function noticeDetails(
  db: Db,
  notice: Notice,
  now = new Date(),
): Promise<NoticeDetails | null> {
  const recipient = await person(db, notice.personId);
  if (!recipient?.email) return null;
  const details: NoticeDetails = {
    notice,
    to: { email: recipient.email, givenName: recipient.given_name ?? '' },
    aboutName: fullName(await person(db, notice.aboutPersonId)),
    team: notice.committeeId ? await teamDetails(db, notice.committeeId, now) : null,
    contact: null,
    application: null,
    message: '',
    task: null,
    overdue: [],
    another: [],
  };
  if (notice.applicationId) {
    const row = await db
      .prepare(
        `SELECT a.id,coalesce(a.role_title,c.name,'') AS title,a.submitted_at,a.decision_note,a.decided_by,o.owner_id,
         (SELECT body FROM application_messages WHERE application_id=a.id AND from_applicant=? ORDER BY sent_at DESC,id DESC LIMIT 1) AS message
         FROM committee_applications a LEFT JOIN committees c ON c.id=a.committee_id LEFT JOIN openings o ON o.slug=a.role_slug WHERE a.id=?`,
      )
      .bind(notice.kind === 'question_answered' ? 1 : 0, notice.applicationId)
      .first<{
        id: string;
        title: string;
        submitted_at: string;
        decision_note: string;
        decided_by: string | null;
        owner_id: string | null;
        message: string | null;
      }>();
    if (!row) return null;
    const own =
      (await new CommitteeApplicationService(db).own(notice.personId, row.id))?.replyBy ??
      new Date(Date.parse(row.submitted_at) + 3 * 86_400_000).toISOString();
    details.application = {
      id: row.id,
      title: row.title,
      replyBy: own,
      note: row.decision_note,
    };
    details.message = row.message ?? '';
    const named = notice.kind === 'application_accepted' ? row.decided_by : row.owner_id;
    details.contact = (await responsibleFor(db, notice.committeeId, named))[0] ?? null;
  }
  if (notice.taskId) {
    const row = await db
      .prepare(
        `SELECT id,title,details,due_on,submit_note,contact_id,committee_id,state FROM volunteer_tasks WHERE id=?`,
      )
      .bind(notice.taskId)
      .first<{
        id: string;
        title: string;
        details: string;
        due_on: string;
        submit_note: string;
        contact_id: string | null;
        committee_id: string | null;
        state: string;
      }>();
    if (!row) return null;
    if (notice.kind === 'task_submitted' && row.state !== 'submitted') return null;
    if (notice.kind === 'task_given' && row.state !== 'assigned') return null;
    details.task = {
      id: row.id,
      title: row.title,
      details: row.details,
      dueOn: row.due_on,
      note: row.submit_note,
    };
    details.contact ??= (await responsibleFor(db, row.committee_id, row.contact_id))[0] ?? null;
  }
  details.contact ??= details.team?.contacts[0] ?? null;
  if (notice.kind === 'overdue_summary') {
    const actor = await loadActor(db, notice.personId);
    if (!actor) return null;
    const needs = await new JourneyService(db).needsYou(actor, now);
    details.overdue = needs.items.filter((item) => item.overdue);
    if (details.overdue.length === 0) return null;
  }
  if (notice.kind === 'application_declined') {
    details.another = (await publicOpenings(db, now))
      .filter((entry) => entry.title !== details.application?.title)
      .slice(0, 3)
      .map(({ title, slug, timeEstimate }) => ({ title, slug, timeEstimate }));
  }
  return details;
}
