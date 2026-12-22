// Reading applications to join a team, a role or a project. committee-applications.ts saves and
// decides them.
import { leadCommitteeIds } from '@lasvegasfortransit/platform-core/permissions';
import { REPLY_DAYS } from '@lasvegasfortransit/platform-core/journey';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import { isHourSlot } from './availability-hours';
import type { Db, SqlValue } from './db';

export type ApplicationState = 'submitted' | 'accepted' | 'declined' | 'withdrawn';
export const NOTE_LIMIT = 2000;
export const AVAILABILITY_LIMIT = 500;
/** Days an application can wait before the queue marks it overdue. */
export const RESPONSE_DAYS = REPLY_DAYS;

export interface OpenCommittee {
  id: string;
  name: string;
  description: string;
  timeCommitment: string;
}
export interface MemberApplication {
  id: string;
  committeeId: string | null;
  committeeName: string | null;
  roleSlug: string | null;
  roleTitle: string | null;
  state: ApplicationState;
  submittedAt: string;
  decidedAt: string | null;
  decisionNote: string;
  /** Why it closed without a decision. */
  closedReason: 'withdrawn' | 'left_lvbt' | null;
  /** When their time on the team ended, for an accepted application. */
  endedAt: string | null;
  /** When the lead owes a reply: 3 days after it arrived, or after the applicant's last answer. */
  replyBy: string;
  /** The lead asked something and is waiting for the applicant. */
  waitingOnApplicant: boolean;
}
export interface ApplicationMessage {
  id: string;
  fromApplicant: boolean;
  authorName: string | null;
  body: string;
  sentAt: string;
}
export interface StaffApplication extends MemberApplication {
  personId: string;
  givenName: string | null;
  familyName: string | null;
  email: string | null;
  phone: string | null;
  /** They agreed to calls and texts about volunteering. */
  mayCall: boolean;
  /** Teams they told us they are interested in. */
  interests: string[];
  note: string;
  /** Hour slots like `mon-18`, in week order. */
  availableHours: string[];
  /** Hours they could make if needed, never also in availableHours. */
  ifNeededHours: string[];
  availability: string;
  waitingDays: number;
  overdue: boolean;
  decidedByName: string | null;
}
export type DecisionOutcome =
  { kind: 'ok' } | { kind: 'forbidden' | 'conflict' | 'invalid' | 'not_found' };

interface ApplicationRow {
  id: string;
  person_id: string;
  committee_id: string | null;
  committee_name: string | null;
  role_slug: string | null;
  role_title: string | null;
  note: string;
  available_hours: string;
  if_needed_hours: string;
  availability: string;
  state: ApplicationState;
  submitted_at: string;
  decided_at: string | null;
  decision_note: string;
  closed_reason: 'withdrawn' | 'left_lvbt' | null;
  ended_at: string | null;
  given_name: string | null;
  family_name: string | null;
  email: string | null;
  phone: string | null;
  may_call: number;
  interests: string;
  last_from_applicant: number | null;
  last_message_at: string | null;
  decided_by_given: string | null;
  decided_by_family: string | null;
}

const SELECT = `SELECT a.id,a.person_id,a.committee_id,c.name AS committee_name,a.role_slug,a.role_title,a.note,
  a.available_hours,a.if_needed_hours,a.availability,a.state,a.submitted_at,a.decided_at,a.decision_note,a.closed_reason,m.ended_at,p.given_name,p.family_name,p.email,p.phone,
  EXISTS(SELECT 1 FROM consent_records k WHERE k.person_id=p.id AND k.scope='volunteer_contact' AND k.withdrawn_at IS NULL) AS may_call,
  (SELECT json_group_array(name) FROM (SELECT t.name FROM member_team_interests i JOIN committees t ON t.id=i.committee_id WHERE i.person_id=p.id ORDER BY t.name)) AS interests,
  (SELECT m.from_applicant FROM application_messages m WHERE m.application_id=a.id ORDER BY m.sent_at DESC,m.id DESC LIMIT 1) AS last_from_applicant,
  (SELECT max(m.sent_at) FROM application_messages m WHERE m.application_id=a.id) AS last_message_at,
  d.given_name AS decided_by_given,d.family_name AS decided_by_family
  FROM committee_applications a
  JOIN people p ON p.id=a.person_id AND p.deleted_at IS NULL
  LEFT JOIN committees c ON c.id=a.committee_id
  LEFT JOIN committee_assignments m ON m.id=a.assignment_id
  LEFT JOIN people d ON d.id=a.decided_by`;

function memberView(row: ApplicationRow): MemberApplication {
  const since = row.last_from_applicant === 1 ? row.last_message_at : null;
  return {
    id: row.id,
    committeeId: row.committee_id,
    committeeName: row.committee_name,
    roleSlug: row.role_slug,
    roleTitle: row.role_title,
    state: row.state,
    submittedAt: row.submitted_at,
    decidedAt: row.decided_at,
    decisionNote: row.decision_note,
    closedReason: row.closed_reason,
    endedAt: row.ended_at,
    replyBy: new Date(
      Date.parse(since ?? row.submitted_at) + RESPONSE_DAYS * 86_400_000,
    ).toISOString(),
    waitingOnApplicant: row.state === 'submitted' && row.last_from_applicant === 0,
  };
}
function staffView(row: ApplicationRow, now: Date): StaffApplication {
  const waitingDays = Math.max(
    0,
    Math.floor((now.getTime() - new Date(row.submitted_at).getTime()) / 86_400_000),
  );
  const member = memberView(row);
  const decidedBy = [row.decided_by_given, row.decided_by_family].filter(Boolean).join(' ');
  return {
    ...member,
    personId: row.person_id,
    givenName: row.given_name,
    familyName: row.family_name,
    email: row.email,
    phone: row.phone,
    mayCall: Boolean(row.may_call),
    interests: JSON.parse(row.interests) as string[],
    note: row.note,
    availableHours: row.available_hours.split(' ').filter(isHourSlot),
    ifNeededHours: row.if_needed_hours.split(' ').filter(isHourSlot),
    availability: row.availability,
    waitingDays,
    overdue:
      row.state === 'submitted' &&
      !member.waitingOnApplicant &&
      now.getTime() >= Date.parse(member.replyBy),
    decidedByName: decidedBy || null,
  };
}

/** SQL limiting applications (alias `a`) to those the actor may decide, with its values. */
function staffScope(actor: Actor): { sql: string; values: SqlValue[] } {
  if (actor.membershipStatus !== 'member') return { sql: '0', values: [] };
  if (actor.staffAdmin) return { sql: '1', values: [] };
  return {
    sql: 'a.committee_id IN (SELECT value FROM json_each(?))',
    values: [JSON.stringify(leadCommitteeIds(actor))],
  };
}

export class ApplicationReader {
  constructor(protected readonly db: Db) {}

  /** Committees accepting members, for "Ask to join" and for checking a role's committee. */
  async openCommittees(): Promise<OpenCommittee[]> {
    const rows = await this.db
      .prepare(
        `SELECT id,name,description,time_commitment FROM committees WHERE taking_applications=1 AND accepting_members=1 ORDER BY name`,
      )
      .all<{ id: string; name: string; description: string; time_commitment: string }>();
    return rows.results.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      timeCommitment: row.time_commitment,
    }));
  }

  /** The committees a person is on now, for "You're on this team." */
  async memberCommittees(personId: string): Promise<Set<string>> {
    const rows = await this.db
      .prepare(
        `SELECT committee_id FROM committee_assignments WHERE person_id=? AND ended_at IS NULL`,
      )
      .bind(personId)
      .all<{ committee_id: string }>();
    return new Set(rows.results.map((row) => row.committee_id));
  }

  /** The questions and answers on an application, oldest first. Check who may see it first. */
  async messages(applicationId: string): Promise<ApplicationMessage[]> {
    const { results } = await this.db
      .prepare(
        `SELECT m.id,m.from_applicant,m.body,m.sent_at,nullif(trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')),'') AS author
         FROM application_messages m LEFT JOIN people p ON p.id=m.author_id AND p.deleted_at IS NULL
         WHERE m.application_id=? ORDER BY m.sent_at,m.id LIMIT 100`,
      )
      .bind(applicationId)
      .all<{
        id: string;
        from_applicant: number;
        body: string;
        sent_at: string;
        author: string | null;
      }>();
    return results.map((row) => ({
      id: row.id,
      fromApplicant: Boolean(row.from_applicant),
      authorName: row.author,
      body: row.body,
      sentAt: row.sent_at,
    }));
  }

  /** One of a member's own applications. */
  async own(personId: string, id: string): Promise<MemberApplication | null> {
    const row = await this.db
      .prepare(`${SELECT} WHERE a.id=? AND a.person_id=?`)
      .bind(id, personId)
      .first<ApplicationRow>();
    return row ? memberView(row) : null;
  }

  /** What the member wrote when they applied. */
  async ownNote(personId: string, id: string): Promise<string> {
    const row = await this.db
      .prepare('SELECT note FROM committee_applications WHERE id=? AND person_id=?')
      .bind(id, personId)
      .first<{ note: string }>();
    return row?.note ?? '';
  }

  /** A member's own applications, newest first. */
  async forPerson(personId: string): Promise<MemberApplication[]> {
    const rows = await this.db
      .prepare(`${SELECT} WHERE a.person_id=? ORDER BY a.submitted_at DESC, a.id DESC LIMIT 50`)
      .bind(personId)
      .all<ApplicationRow>();
    return rows.results.map(memberView);
  }

  /** Applications waiting for a decision, longest waiting first. */
  async queue(actor: Actor, now = new Date()): Promise<StaffApplication[]> {
    const scope = staffScope(actor);
    const rows = await this.db
      .prepare(
        `${SELECT} WHERE a.state='submitted' AND ${scope.sql} ORDER BY a.submitted_at, a.id LIMIT 100`,
      )
      .bind(...scope.values)
      .all<ApplicationRow>();
    return rows.results.map((row) => staffView(row, now));
  }

  /** Recently decided applications, newest first. */
  async decided(actor: Actor, now = new Date()): Promise<StaffApplication[]> {
    const scope = staffScope(actor);
    const rows = await this.db
      .prepare(
        `${SELECT} WHERE (a.state IN ('accepted','declined') OR a.closed_reason='left_lvbt') AND ${scope.sql} ORDER BY a.decided_at DESC, a.id DESC LIMIT 20`,
      )
      .bind(...scope.values)
      .all<ApplicationRow>();
    return rows.results.map((row) => staffView(row, now));
  }

  async entry(actor: Actor, id: string, now = new Date()): Promise<StaffApplication | null> {
    const scope = staffScope(actor);
    const row = await this.db
      .prepare(`${SELECT} WHERE a.id=? AND ${scope.sql}`)
      .bind(id, ...scope.values)
      .first<ApplicationRow>();
    return row ? staffView(row, now) : null;
  }
}
