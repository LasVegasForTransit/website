// Members ask to join a committee, through a posted role or the committee itself. A committee
// lead or staff administrator accepts, which creates an ordinary committee assignment (so Google
// and Discord access follow the existing reconcilers), or declines.
import { leadCommitteeIds } from '@lasvegasfortransit/platform-core/permissions';
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { REPLY_DAYS } from '@lasvegasfortransit/platform-core/journey';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import type { Db, SqlValue } from './db';
import { CommitteeService } from './committees';
import { AVAILABLE_SLOTS, isHourSlot } from './availability-hours';
import { queueApplicationAlert } from './application-alerts';
import { notifyMember, notifyResponsible } from './member-notices';
import { giveTask, validTask, type NewTask } from './volunteer-tasks';

export type ApplicationState = 'submitted' | 'accepted' | 'declined' | 'withdrawn';
export const NOTE_LIMIT = 2000;
export const AVAILABILITY_LIMIT = 500;
export {
  AVAILABLE_DAYS,
  AVAILABLE_HOURS,
  availableRanges,
  hourLabel,
  hourSlot,
  isHourSlot,
  type AvailableDay,
  type AvailableRange,
} from './availability-hours';
const ROLE_SLUG = /^[a-z0-9-]{1,100}$/;
/** Days an application can wait before the queue marks it overdue. */
export const RESPONSE_DAYS = REPLY_DAYS;

export interface ApplicationTarget {
  committeeId: string | null;
  roleSlug: string | null;
  roleTitle: string | null;
}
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
export type SubmitOutcome =
  | { kind: 'ok'; id: string }
  | { kind: 'invalid' | 'duplicate' | 'already_on_committee' | 'unavailable' };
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
/** Re-checked at write time from current records, not the request's actor snapshot. */
const DECIDER = `EXISTS (SELECT 1 FROM people s WHERE s.id=? AND s.deleted_at IS NULL AND s.membership_status='member' AND
  (EXISTS (SELECT 1 FROM staff_administrators WHERE person_id=s.id) OR
   EXISTS (SELECT 1 FROM committee_assignments l WHERE l.person_id=s.id AND l.committee_id=committee_applications.committee_id
     AND l.role='lead' AND l.ended_at IS NULL)))`;

export function validTarget(target: ApplicationTarget): boolean {
  if (target.roleSlug === null) return target.committeeId !== null && target.roleTitle === null;
  return (
    ROLE_SLUG.test(target.roleSlug) &&
    target.roleTitle !== null &&
    target.roleTitle.trim().length > 0 &&
    target.roleTitle.length <= 200
  );
}

export class CommitteeApplicationService {
  constructor(private readonly db: Db) {}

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

  /**
   * Check the target committee. A posted role is its own opening, so it does not need the
   * committee to be taking applications, and a role naming a committee that does not exist is
   * left for the decider to place. Asking to join needs a committee open to applications.
   */
  private async placeTarget(
    personId: string,
    target: ApplicationTarget,
  ): Promise<ApplicationTarget | 'unavailable' | 'already_on_committee'> {
    if (target.committeeId === null) return target;
    const committee = await this.db
      .prepare(`SELECT accepting_members,taking_applications FROM committees WHERE id=?`)
      .bind(target.committeeId)
      .first<{ accepting_members: number; taking_applications: number }>();
    if (target.roleSlug !== null) return committee ? target : { ...target, committeeId: null };
    if (committee?.accepting_members !== 1 || committee.taking_applications !== 1)
      return 'unavailable';
    const current = await this.db
      .prepare(
        `SELECT 1 AS ok FROM committee_assignments WHERE person_id=? AND committee_id=? AND ended_at IS NULL`,
      )
      .bind(personId, target.committeeId)
      .first<{ ok: number }>();
    return current ? 'already_on_committee' : target;
  }

  async submit(
    personId: string,
    target: ApplicationTarget,
    input: {
      note: string;
      availableHours?: readonly string[];
      ifNeededHours?: readonly string[];
      availability: string;
    },
    now = new Date(),
  ): Promise<SubmitOutcome> {
    const note = input.note.trim();
    const availability = input.availability.trim();
    const chosen = input.availableHours ?? [];
    const possible = input.ifNeededHours ?? [];
    if (
      !validTarget(target) ||
      note.length > NOTE_LIMIT ||
      availability.length > AVAILABILITY_LIMIT ||
      !chosen.every(isHourSlot) ||
      !possible.every(isHourSlot)
    )
      return { kind: 'invalid' };
    const availableHours = AVAILABLE_SLOTS.filter((slot) => chosen.includes(slot)).join(' ');
    // An hour marked both ways counts as free.
    const ifNeededHours = AVAILABLE_SLOTS.filter(
      (slot) => possible.includes(slot) && !chosen.includes(slot),
    ).join(' ');
    const member = await this.db
      .prepare(
        `SELECT 1 AS ok FROM people WHERE id=? AND deleted_at IS NULL AND membership_status='member'`,
      )
      .bind(personId)
      .first<{ ok: number }>();
    if (!member) return { kind: 'unavailable' };
    const placed = await this.placeTarget(personId, target);
    if (typeof placed === 'string') return { kind: placed };
    target = placed;
    const id = ulid();
    const stamp = now.toISOString();
    // One open application per role, or per committee when no role was posted.
    const saved = {
      sql: 'EXISTS(SELECT 1 FROM committee_applications WHERE id=?)',
      values: [id],
    };
    const insert = this.db
      .prepare(
        `INSERT INTO committee_applications(id,person_id,committee_id,role_slug,role_title,note,available_hours,if_needed_hours,availability,state,submitted_at,updated_at)
         SELECT ?,?,?,?,?,?,?,?,?,'submitted',?,? WHERE NOT EXISTS (
           SELECT 1 FROM committee_applications WHERE person_id=? AND state='submitted' AND
             ((? IS NOT NULL AND role_slug=?) OR (? IS NULL AND role_slug IS NULL AND committee_id=?)))`,
      )
      .bind(
        id,
        personId,
        target.committeeId,
        target.roleSlug,
        target.roleTitle,
        note,
        availableHours,
        ifNeededHours,
        availability,
        stamp,
        stamp,
        personId,
        target.roleSlug,
        target.roleSlug,
        target.roleSlug,
        target.committeeId,
      );
    const about = { applicationId: id, committeeId: target.committeeId, stamp, when: saved };
    const results = (await this.db.batch([
      insert,
      notifyMember(this.db, personId, {
        kind: 'application_sent',
        key: `application_sent:${id}`,
        ...about,
      }),
      notifyResponsible(this.db, {
        kind: 'application_received',
        key: `application_received:${id}`,
        aboutPersonId: personId,
        namedPersonId: await this.namedFor(target.roleSlug),
        ...about,
      }),
      queueApplicationAlert(this.db, id, stamp, saved),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0 ? { kind: 'ok', id } : { kind: 'duplicate' };
  }

  /** The person named on the listing someone applied for. */
  private async namedFor(roleSlug: string | null): Promise<string | null> {
    if (!roleSlug) return null;
    const listing = await this.db
      .prepare('SELECT owner_id FROM openings WHERE slug=?')
      .bind(roleSlug)
      .first<{ owner_id: string | null }>();
    return listing?.owner_id ?? null;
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

  /** Ask the applicant something. The reply date starts again when they answer. */
  async ask(actor: Actor, id: string, body: string, now = new Date()): Promise<DecisionOutcome> {
    const application = await this.entry(actor, id, now);
    if (!application) return { kind: 'not_found' };
    if (application.state !== 'submitted') return { kind: 'conflict' };
    const text = body.trim();
    if (!text || text.length > NOTE_LIMIT) return { kind: 'invalid' };
    const messageId = ulid();
    const stamp = now.toISOString();
    const results = (await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO application_messages(id,application_id,author_id,from_applicant,body,sent_at)
           SELECT ?,id,?,0,?,? FROM committee_applications WHERE id=? AND state='submitted' AND ${DECIDER}`,
        )
        .bind(messageId, actor.personId, text, stamp, id, actor.personId),
      notifyMember(this.db, application.personId, {
        kind: 'question_asked',
        applicationId: id,
        committeeId: application.committeeId,
        aboutPersonId: actor.personId,
        key: `question_asked:${messageId}`,
        stamp,
        when: {
          sql: 'EXISTS(SELECT 1 FROM application_messages WHERE id=?)',
          values: [messageId],
        },
      }),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0 ? { kind: 'ok' } : { kind: 'forbidden' };
  }

  /** The applicant writes back. Allowed only after a question, so it stays a conversation. */
  async answer(personId: string, id: string, body: string, now = new Date()): Promise<boolean> {
    const text = body.trim();
    const application = await this.own(personId, id);
    if (!application?.waitingOnApplicant || !text || text.length > NOTE_LIMIT) return false;
    const asker = await this.db
      .prepare(
        `SELECT author_id FROM application_messages WHERE application_id=? AND from_applicant=0 ORDER BY sent_at DESC,id DESC LIMIT 1`,
      )
      .bind(id)
      .first<{ author_id: string | null }>();
    const messageId = ulid();
    const stamp = now.toISOString();
    const results = (await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO application_messages(id,application_id,author_id,from_applicant,body,sent_at)
           SELECT ?,id,person_id,1,?,? FROM committee_applications WHERE id=? AND person_id=? AND state='submitted'
             AND (SELECT from_applicant FROM application_messages WHERE application_id=committee_applications.id ORDER BY sent_at DESC,id DESC LIMIT 1)=0`,
        )
        .bind(messageId, text, stamp, id, personId),
      notifyResponsible(this.db, {
        kind: 'question_answered',
        applicationId: id,
        committeeId: application.committeeId,
        aboutPersonId: personId,
        namedPersonId: asker?.author_id ?? null,
        key: `question_answered:${messageId}`,
        stamp,
        when: {
          sql: 'EXISTS(SELECT 1 FROM application_messages WHERE id=?)',
          values: [messageId],
        },
      }),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0;
  }

  /** A member's own applications, newest first. */
  async forPerson(personId: string): Promise<MemberApplication[]> {
    const rows = await this.db
      .prepare(`${SELECT} WHERE a.person_id=? ORDER BY a.submitted_at DESC, a.id DESC LIMIT 50`)
      .bind(personId)
      .all<ApplicationRow>();
    return rows.results.map(memberView);
  }

  async withdraw(personId: string, id: string, now = new Date()): Promise<boolean> {
    const stamp = now.toISOString();
    const result = await this.db
      .prepare(
        `UPDATE committee_applications SET state='withdrawn',closed_reason='withdrawn',decided_at=?,updated_at=? WHERE id=? AND person_id=? AND state='submitted'`,
      )
      .bind(stamp, stamp, id, personId)
      .run();
    return result.meta.changes > 0;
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

  /**
   * Accept: add the person to the committee as a member, give them their first task, and record
   * the decision, all together. Retrying
   * with the same operation ID is safe. If the person is already on the committee, the
   * application is accepted against that existing assignment. A project with no team adds them
   * to none: only the application and the first task are saved.
   */
  async accept(
    actor: Actor,
    id: string,
    input: {
      /** Null accepts them without a team. Allowed when they applied for work that has none. */
      committeeId: string | null;
      operationId: string;
      note: string;
      task: NewTask;
    },
    now = new Date(),
  ): Promise<DecisionOutcome> {
    const application = await this.entry(actor, id, now);
    if (!application) return { kind: 'not_found' };
    if (application.state !== 'submitted') return { kind: 'conflict' };
    const committeeId =
      input.committeeId === null ? null : input.committeeId || application.committeeId;
    const note = input.note.trim();
    if (
      committeeId === '' ||
      (committeeId === null && (input.committeeId !== null || application.committeeId !== null)) ||
      !input.operationId ||
      note.length > NOTE_LIMIT ||
      !validTask(input.task, now)
    )
      return { kind: 'invalid' };
    if (committeeId === null)
      return await this.acceptAsIs(
        actor,
        application,
        { committeeId, note, task: input.task },
        now,
      );
    const assigned = await new CommitteeService(this.db).assign({
      personId: application.personId,
      committeeId,
      role: 'member',
      actorId: actor.personId,
      operationId: input.operationId,
      application: { id, note, task: input.task },
      now,
      reviewGuard: {
        sql: `EXISTS (SELECT 1 FROM committee_applications WHERE id=? AND person_id=? AND state='submitted')`,
        values: [id, application.personId],
      },
    });
    if (assigned.kind === 'forbidden') return { kind: 'forbidden' };
    if (assigned.kind === 'invalid') return { kind: 'invalid' };
    if (assigned.kind === 'ok') return { kind: 'ok' };
    return await this.acceptAsIs(actor, application, { committeeId, note, task: input.task }, now);
  }

  /** Accept without adding a team: they are already on it, or the project has none. */
  private async acceptAsIs(
    actor: Actor,
    application: StaffApplication,
    input: { committeeId: string | null; note: string; task: NewTask },
    now: Date,
  ): Promise<DecisionOutcome> {
    const stamp = now.toISOString();
    const taskId = ulid();
    const accepted = {
      sql: `EXISTS(SELECT 1 FROM committee_applications WHERE id=? AND state='accepted' AND decided_by=? AND decided_at=?)`,
      values: [application.id, actor.personId, stamp],
    };
    const update = this.db
      .prepare(
        `UPDATE committee_applications SET state='accepted',committee_id=?,decided_at=?,decided_by=?,decision_note=?,
         assignment_id=(SELECT id FROM committee_assignments WHERE person_id=committee_applications.person_id AND committee_id=? AND ended_at IS NULL),
         updated_at=? WHERE id=? AND state='submitted' AND ${DECIDER}
         AND (? IS NULL OR EXISTS(SELECT 1 FROM committee_assignments WHERE person_id=committee_applications.person_id AND committee_id=? AND ended_at IS NULL))`,
      )
      .bind(
        input.committeeId,
        stamp,
        actor.personId,
        input.note,
        input.committeeId,
        stamp,
        application.id,
        actor.personId,
        input.committeeId,
        input.committeeId,
      );
    const results = (await this.db.batch([
      update,
      giveTask(this.db, {
        id: taskId,
        task: input.task,
        personId: application.personId,
        committeeId: input.committeeId,
        applicationId: application.id,
        actorId: actor.personId,
        stamp,
        when: accepted,
      }),
      notifyMember(this.db, application.personId, {
        kind: 'application_accepted',
        applicationId: application.id,
        taskId,
        committeeId: input.committeeId,
        key: `accepted:${application.id}`,
        stamp,
        when: accepted,
      }),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0 ? { kind: 'ok' } : { kind: 'conflict' };
  }

  async decline(
    actor: Actor,
    id: string,
    input: { operationId: string; note: string },
    now = new Date(),
  ): Promise<DecisionOutcome> {
    const application = await this.entry(actor, id, now);
    if (!application) return { kind: 'not_found' };
    const note = input.note.trim();
    if (!input.operationId || note.length > NOTE_LIMIT) return { kind: 'invalid' };
    const stamp = now.toISOString();
    const results = (await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO staff_audits(id,actor_id,action,target_id,details,operation_id,occurred_at)
           SELECT ?,?,'committee_application.decline',?,?,?,? FROM committee_applications
           WHERE id=? AND state='submitted' AND ${DECIDER} ON CONFLICT DO NOTHING`,
        )
        .bind(
          ulid(),
          actor.personId,
          application.personId,
          JSON.stringify({ applicationId: id, committeeId: application.committeeId }),
          input.operationId,
          stamp,
          id,
          actor.personId,
        ),
      this.db
        .prepare(
          `UPDATE committee_applications SET state='declined',decided_at=?,decided_by=?,decision_note=?,updated_at=?
           WHERE id=? AND state='submitted' AND ${DECIDER}`,
        )
        .bind(stamp, actor.personId, note, stamp, id, actor.personId),
      notifyMember(this.db, application.personId, {
        kind: 'application_declined',
        applicationId: id,
        committeeId: application.committeeId,
        key: `declined:${id}`,
        stamp,
        when: {
          sql: `EXISTS(SELECT 1 FROM committee_applications WHERE id=? AND state='declined')`,
          values: [id],
        },
      }),
    ])) as ({ meta?: { changes?: number } } | undefined)[];
    if ((results[1]?.meta?.changes ?? 0) > 0) return { kind: 'ok' };
    const current = await this.entry(actor, id, now);
    if (current?.state === 'declined') return { kind: 'ok' };
    return current?.state === 'submitted' ? { kind: 'forbidden' } : { kind: 'conflict' };
  }
}
