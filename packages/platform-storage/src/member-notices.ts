// Emails about volunteering: an application, a question, a task, someone leaving. Each is saved
// in the same batch as the change it is about, so a change is never recorded without its email,
// and a failed email stays visible until someone sends it again. Rows hold record IDs only; the
// words are written when the email is sent (platform-integrations/src/member-notices.ts).
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import type { Db, SqlValue, Statement } from './db';
import { STAFF_ADMIN_SCOPE } from './staff-scope';

export type NoticeKind =
  | 'application_received'
  | 'application_sent'
  | 'question_asked'
  | 'question_answered'
  | 'application_accepted'
  | 'application_declined'
  | 'overdue_summary'
  | 'task_given'
  | 'task_submitted'
  | 'task_confirmed'
  | 'team_invited'
  | 'team_joined'
  | 'team_left'
  | 'lvbt_left';

export interface Notice {
  id: string;
  kind: NoticeKind;
  personId: string;
  applicationId: string | null;
  taskId: string | null;
  committeeId: string | null;
  aboutPersonId: string | null;
  createdAt: string;
}
interface About {
  applicationId?: string | null;
  taskId?: string | null;
  committeeId?: string | null;
  aboutPersonId?: string | null;
}
export interface NewNotice extends About {
  kind: NoticeKind;
  /** Names the event, so a retry of the same change writes nothing twice. */
  key: string;
  stamp: string;
  /** A condition that is true only when the change this is about was saved. */
  when?: { sql: string; values: SqlValue[] };
}

const COLUMNS =
  'id,kind,person_id,application_id,task_id,committee_id,about_person_id,next_attempt_at,created_at,updated_at,dedupe_key';
function shared(notice: NewNotice): SqlValue[] {
  return [
    notice.applicationId ?? null,
    notice.taskId ?? null,
    notice.committeeId ?? null,
    notice.aboutPersonId ?? null,
    notice.stamp,
    notice.stamp,
    notice.stamp,
  ];
}

/** Write to the member an event is about. */
export function notifyMember(db: Db, personId: string, notice: NewNotice): Statement {
  return db
    .prepare(
      `INSERT INTO member_notices(${COLUMNS}) SELECT ?,?,p.id,?,?,?,?,?,?,?,? FROM people p
       WHERE p.id=? AND p.deleted_at IS NULL ${notice.when ? `AND ${notice.when.sql}` : ''} ON CONFLICT(dedupe_key) DO NOTHING`,
    )
    .bind(
      ulid(),
      notice.kind,
      ...shared(notice),
      `${notice.key}:${personId}`,
      personId,
      ...(notice.when?.values ?? []),
    );
}

/**
 * Who answers for a team's volunteers: the named person if they still can, or the team's leads,
 * or the administrators when the team has no lead. Bind the named person, then the team twice.
 * The named person must be an administrator or lead of the team.
 */
const RESPONSIBLE = `named(id) AS (SELECT p.id FROM people p WHERE p.id=? AND p.deleted_at IS NULL AND p.membership_status='member'
    AND (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=p.id)
      OR EXISTS(SELECT 1 FROM committee_assignments a WHERE a.person_id=p.id AND a.committee_id=? AND a.role='lead' AND a.ended_at IS NULL))),
  leads(id) AS (SELECT p.id FROM committee_assignments a JOIN people p ON p.id=a.person_id
    WHERE a.committee_id=? AND a.role='lead' AND a.ended_at IS NULL AND p.deleted_at IS NULL AND p.membership_status='member'),
  admins(id) AS (SELECT p.id FROM staff_administrators s JOIN people p ON p.id=s.person_id WHERE p.deleted_at IS NULL AND p.membership_status='member'),
  responsible(id) AS (SELECT id FROM named UNION SELECT id FROM leads WHERE NOT EXISTS(SELECT 1 FROM named)
    UNION SELECT id FROM admins WHERE NOT EXISTS(SELECT 1 FROM named) AND NOT EXISTS(SELECT 1 FROM leads))`;

export interface Contact {
  personId: string;
  name: string;
  email: string | null;
  lead: boolean;
}
/** The people a member should ask, named. Leads first by name. */
export async function responsibleFor(
  db: Db,
  committeeId: string | null,
  namedPersonId: string | null = null,
): Promise<Contact[]> {
  const { results } = await db
    .prepare(
      `WITH ${RESPONSIBLE} SELECT p.id AS personId,trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')) AS name,p.email,
         p.id IN (SELECT id FROM leads) AS lead FROM people p WHERE p.id IN (SELECT id FROM responsible) ORDER BY name,p.id LIMIT 10`,
    )
    .bind(namedPersonId, committeeId, committeeId)
    .all<Omit<Contact, 'lead'> & { lead: number }>();
  return results.map((row) => ({ ...row, lead: Boolean(row.lead) }));
}

/** Write to whoever answers for the team, except the person the event is about. */
export function notifyResponsible(
  db: Db,
  input: NewNotice & { namedPersonId?: string | null },
): Statement {
  return db
    .prepare(
      `WITH ${RESPONSIBLE} INSERT INTO member_notices(${COLUMNS})
       SELECT ? || ':' || r.id,?,r.id,?,?,?,?,?,?,?,? || ':' || r.id FROM responsible r
       WHERE r.id IS NOT ? ${input.when ? `AND ${input.when.sql}` : ''} ON CONFLICT(dedupe_key) DO NOTHING`,
    )
    .bind(
      input.namedPersonId ?? null,
      input.committeeId ?? null,
      input.committeeId ?? null,
      ulid(),
      input.kind,
      ...shared(input),
      input.key,
      input.aboutPersonId ?? null,
      ...(input.when?.values ?? []),
    );
}

export const NOTICE_ATTEMPTS = 5;
const LEASE_MINUTES = 5;
interface NoticeRow {
  id: string;
  kind: NoticeKind;
  person_id: string;
  application_id: string | null;
  task_id: string | null;
  committee_id: string | null;
  about_person_id: string | null;
  created_at: string;
}
const view = (row: NoticeRow): Notice => ({
  id: row.id,
  kind: row.kind,
  personId: row.person_id,
  applicationId: row.application_id,
  taskId: row.task_id,
  committeeId: row.committee_id,
  aboutPersonId: row.about_person_id,
  createdAt: row.created_at,
});

/** Take the emails that are due. Two senders never take the same one. */
export async function takeNotices(db: Db, now: Date, limit = 10): Promise<Notice[]> {
  const stamp = now.toISOString();
  const { results } = await db
    .prepare(
      `UPDATE member_notices SET state='sending',attempts=attempts+1,updated_at=?,next_attempt_at=?
       WHERE id IN (SELECT id FROM member_notices WHERE state IN ('queued','sending') AND next_attempt_at<=? ORDER BY next_attempt_at,id LIMIT ?)
       RETURNING id,kind,person_id,application_id,task_id,committee_id,about_person_id,created_at`,
    )
    .bind(stamp, new Date(now.getTime() + LEASE_MINUTES * 60_000).toISOString(), stamp, limit)
    .all<NoticeRow>();
  return results.map(view);
}

/** `skipped` is for an email that no longer makes sense, such as one to a deleted account. */
export async function finishNotice(
  db: Db,
  id: string,
  outcome: 'sent' | 'skipped' | 'failed' | 'not_configured',
  now: Date,
): Promise<void> {
  const stamp = now.toISOString();
  if (outcome === 'sent' || outcome === 'skipped') {
    await db
      .prepare(
        `UPDATE member_notices SET state=?,sent_at=?,last_error=NULL,updated_at=? WHERE id=? AND state='sending'`,
      )
      .bind(outcome, outcome === 'sent' ? stamp : null, stamp, id)
      .run();
    return;
  }
  // Wait 5, 10, 20 then 40 minutes between tries, then stop and show it in the staff portal.
  await db
    .prepare(
      `UPDATE member_notices SET state=CASE WHEN attempts>=? THEN 'failed' ELSE 'queued' END,last_error=?,updated_at=?,
       next_attempt_at=strftime('%Y-%m-%dT%H:%M:%fZ',julianday(?)+5.0*(1<<(attempts-1))/1440) WHERE id=? AND state='sending'`,
    )
    .bind(NOTICE_ATTEMPTS, outcome, stamp, stamp, id)
    .run();
}

export interface FailedNotice extends Notice {
  recipientName: string;
  error: string;
  /** True when it will be tried again without anyone doing anything. */
  retrying: boolean;
}
const TROUBLE = `(n.state='failed' OR (n.state IN ('queued','sending') AND n.last_error IS NOT NULL))`;
/** Emails that did not go out, for administrators. */
export async function failedNotices(db: Db, actor: Actor): Promise<FailedNotice[]> {
  const { results } = await db
    .prepare(
      `SELECT n.id,n.kind,n.person_id,n.application_id,n.task_id,n.committee_id,n.about_person_id,n.created_at,n.state,n.last_error,
         trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')) AS name,p.email
       FROM member_notices n JOIN people p ON p.id=n.person_id AND p.deleted_at IS NULL
       WHERE ${TROUBLE} AND ${STAFF_ADMIN_SCOPE} ORDER BY n.created_at DESC,n.id DESC LIMIT 50`,
    )
    .bind(actor.personId)
    .all<
      NoticeRow & { state: string; last_error: string | null; name: string; email: string | null }
    >();
  return results.map((row) => ({
    ...view(row),
    recipientName: row.name || (row.email ?? ''),
    error: row.last_error ?? 'failed',
    retrying: row.state !== 'failed',
  }));
}
/** Put failed emails back in the queue. */
export async function retryNotices(db: Db, actor: Actor, now = new Date()): Promise<number> {
  const stamp = now.toISOString();
  const result = await db
    .prepare(
      `UPDATE member_notices AS n SET state='queued',attempts=0,next_attempt_at=?,updated_at=? WHERE ${TROUBLE} AND n.state<>'sending' AND ${STAFF_ADMIN_SCOPE}`,
    )
    .bind(stamp, stamp, actor.personId)
    .run();
  return result.meta.changes;
}

/** One summary a day for each lead and administrator with late replies. Safe to run any time. */
export async function queueOverdueSummaries(db: Db, now: Date, day: string): Promise<void> {
  const stamp = now.toISOString();
  await db
    .prepare(
      `WITH late(team_id) AS (
         SELECT a.committee_id FROM committee_applications a LEFT JOIN application_messages m
           ON m.id=(SELECT id FROM application_messages WHERE application_id=a.id ORDER BY sent_at DESC,id DESC LIMIT 1)
         WHERE a.state='submitted' AND coalesce(m.from_applicant,1)=1 AND julianday(coalesce(m.sent_at,a.submitted_at))+3<=julianday(?)
         UNION SELECT t.committee_id FROM volunteer_tasks t WHERE t.state='submitted' AND julianday(t.submitted_at)+3<=julianday(?))
       INSERT INTO member_notices(${COLUMNS})
       SELECT lower(hex(randomblob(16))),'overdue_summary',p.id,NULL,NULL,NULL,NULL,?,?,?,'overdue:' || ? || ':' || p.id FROM people p
       WHERE p.deleted_at IS NULL AND p.membership_status='member' AND EXISTS(SELECT 1 FROM late)
         AND (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=p.id)
           OR EXISTS(SELECT 1 FROM committee_assignments l JOIN late ON late.team_id=l.committee_id WHERE l.person_id=p.id AND l.role='lead' AND l.ended_at IS NULL))
       ON CONFLICT(dedupe_key) DO NOTHING`,
    )
    .bind(stamp, stamp, stamp, stamp, stamp, day)
    .run();
}
