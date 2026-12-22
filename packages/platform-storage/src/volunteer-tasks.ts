// One piece of work a lead gave one person, usually when accepting them. Finishing takes two people: the member says it is done, and a lead
// confirms. Larger ongoing work stays in Notion.
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { REPLY_DAYS } from '@lasvegasfortransit/platform-core/journey';
import { addDays, isDay, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { leadCommitteeIds } from '@lasvegasfortransit/platform-core/permissions';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import type { Db, SqlValue, Statement } from './db';
import { notifyMember, notifyResponsible } from './member-notices';

export type TaskState = 'assigned' | 'submitted' | 'done' | 'released';
export const TASK_LIMITS = { title: 200, details: 2000, note: 2000 } as const;
/** The furthest away a task can be due. */
const LATEST_DAYS = 365;

export interface VolunteerTask {
  id: string;
  personId: string;
  committeeId: string | null;
  committeeName: string | null;
  title: string;
  details: string;
  dueOn: string;
  contactId: string | null;
  state: TaskState;
  assignedAt: string;
  submittedAt: string | null;
  submitNote: string;
  doneAt: string | null;
  confirmedByName: string | null;
}
export interface StaffTask extends VolunteerTask {
  givenName: string | null;
  familyName: string | null;
  email: string | null;
  /** When a lead should answer a finished task. */
  answerBy: string | null;
}
interface TaskRow {
  id: string;
  person_id: string;
  committee_id: string | null;
  committee_name: string | null;
  title: string;
  details: string;
  due_on: string;
  contact_id: string | null;
  state: TaskState;
  assigned_at: string;
  submitted_at: string | null;
  submit_note: string;
  done_at: string | null;
  confirmed_by_name: string | null;
  given_name: string | null;
  family_name: string | null;
  email: string | null;
}
const SELECT = `SELECT t.id,t.person_id,t.committee_id,c.name AS committee_name,t.title,t.details,
  t.due_on,t.contact_id,t.state,t.assigned_at,t.submitted_at,t.submit_note,t.done_at,p.given_name,p.family_name,p.email,
  (SELECT nullif(trim(coalesce(b.given_name,'')||' '||coalesce(b.family_name,'')),'') FROM people b WHERE b.id=t.confirmed_by AND b.deleted_at IS NULL) AS confirmed_by_name
  FROM volunteer_tasks t JOIN people p ON p.id=t.person_id AND p.deleted_at IS NULL
  LEFT JOIN committees c ON c.id=t.committee_id`;
function task(row: TaskRow): VolunteerTask {
  return {
    id: row.id,
    personId: row.person_id,
    committeeId: row.committee_id,
    committeeName: row.committee_name,
    title: row.title,
    details: row.details,
    dueOn: row.due_on,
    contactId: row.contact_id,
    state: row.state,
    assignedAt: row.assigned_at,
    submittedAt: row.submitted_at,
    submitNote: row.submit_note,
    doneAt: row.done_at,
    confirmedByName: row.confirmed_by_name,
  };
}
function staffTask(row: TaskRow): StaffTask {
  return {
    ...task(row),
    givenName: row.given_name,
    familyName: row.family_name,
    email: row.email,
    answerBy: row.submitted_at
      ? new Date(Date.parse(row.submitted_at) + REPLY_DAYS * 86_400_000).toISOString()
      : null,
  };
}

/** A day someone can be asked to finish by. */
export function validDueDay(day: string, now: Date): boolean {
  const today = lasVegasDay(now);
  return isDay(day) && day >= today && day <= addDays(today, LATEST_DAYS);
}

export interface NewTask {
  title: string;
  details: string;
  dueOn: string;
}
export function validTask(input: NewTask, now: Date): boolean {
  const title = input.title.trim();
  return (
    title.length > 0 &&
    title.length <= TASK_LIMITS.title &&
    input.details.trim().length <= TASK_LIMITS.details &&
    validDueDay(input.dueOn, now)
  );
}
/** Save a lead's task inside another change's batch. `when` is true only if that change was saved. */
export function giveTask(
  db: Db,
  input: {
    id: string;
    task: NewTask;
    personId: string;
    /** Null for a project that has no team. */
    committeeId: string | null;
    applicationId?: string | null;
    actorId: string;
    stamp: string;
    when: { sql: string; values: SqlValue[] };
  },
): Statement {
  return db
    .prepare(
      `INSERT INTO volunteer_tasks(id,person_id,committee_id,application_id,title,details,due_on,contact_id,state,assigned_by,assigned_at,updated_at)
       SELECT ?,?,?,?,?,?,?,?,'assigned',?,?,? WHERE ${input.when.sql}`,
    )
    .bind(
      input.id,
      input.personId,
      input.committeeId,
      input.applicationId ?? null,
      input.task.title.trim(),
      input.task.details.trim(),
      input.task.dueOn,
      input.actorId,
      input.actorId,
      input.stamp,
      input.stamp,
      ...input.when.values,
    );
}

/** A member's own tasks. */
export class MemberTaskService {
  constructor(private readonly db: Db) {}

  async list(personId: string): Promise<VolunteerTask[]> {
    const { results } = await this.db
      .prepare(
        `${SELECT} WHERE t.person_id=? AND t.state<>'released' ORDER BY t.state='done',t.due_on,t.id LIMIT 50`,
      )
      .bind(personId)
      .all<TaskRow>();
    return results.map(task);
  }

  async entry(personId: string, id: string): Promise<VolunteerTask | null> {
    const row = await this.db
      .prepare(`${SELECT} WHERE t.id=? AND t.person_id=?`)
      .bind(id, personId)
      .first<TaskRow>();
    return row ? task(row) : null;
  }

  /** "I finished this." A lead confirms it next. */
  async submit(personId: string, id: string, note: string, now = new Date()): Promise<boolean> {
    const text = note.trim();
    const current = await this.entry(personId, id);
    if (current?.state !== 'assigned' || text.length > TASK_LIMITS.note) return false;
    const stamp = now.toISOString();
    const results = (await this.db.batch([
      this.db
        .prepare(
          `UPDATE volunteer_tasks SET state='submitted',submitted_at=?,submit_note=?,updated_at=? WHERE id=? AND person_id=? AND state='assigned'`,
        )
        .bind(stamp, text, stamp, id, personId),
      notifyResponsible(this.db, {
        kind: 'task_submitted',
        taskId: id,
        committeeId: current.committeeId,
        aboutPersonId: personId,
        namedPersonId: current.contactId,
        key: `task_submitted:${id}:${stamp}`,
        stamp,
        when: {
          sql: `EXISTS(SELECT 1 FROM volunteer_tasks WHERE id=? AND submitted_at=?)`,
          values: [id, stamp],
        },
      }),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0;
  }

  /** Give it back. The lead gives them another. */
  async giveBack(personId: string, id: string, now = new Date()): Promise<boolean> {
    const stamp = now.toISOString();
    const result = await this.db
      .prepare(
        `UPDATE volunteer_tasks SET state='released',released_at=?,release_reason='gave_back',updated_at=? WHERE id=? AND person_id=? AND state='assigned'`,
      )
      .bind(stamp, stamp, id, personId)
      .run();
    return result.meta.changes > 0;
  }
}

/** Tasks (alias `t`) this staff member answers for. */
function scope(actor: Actor): { sql: string; values: SqlValue[] } {
  if (actor.membershipStatus !== 'member') return { sql: '0', values: [] };
  if (actor.staffAdmin) return { sql: '1', values: [] };
  return {
    sql: `(t.committee_id IN (SELECT value FROM json_each(?)))`,
    values: [JSON.stringify(leadCommitteeIds(actor))],
  };
}
/** Checked again when something is saved. Bind the staff member, then the team. */
const MAY_LEAD = `EXISTS(SELECT 1 FROM people s WHERE s.id=? AND s.deleted_at IS NULL AND s.membership_status='member' AND
  (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=s.id) OR
   EXISTS(SELECT 1 FROM committee_assignments l WHERE l.person_id=s.id AND l.committee_id=? AND l.role='lead' AND l.ended_at IS NULL)))`;

export class StaffTaskService {
  constructor(private readonly db: Db) {}

  /** Work that is not finished, for the actor's teams. */
  async open(actor: Actor): Promise<StaffTask[]> {
    const allowed = scope(actor);
    const { results } = await this.db
      .prepare(
        `${SELECT} WHERE t.state IN ('assigned','submitted') AND ${allowed.sql} ORDER BY t.due_on,t.id LIMIT 200`,
      )
      .bind(...allowed.values)
      .all<TaskRow>();
    return results.map(staffTask);
  }

  async entry(actor: Actor, id: string): Promise<StaffTask | null> {
    const allowed = scope(actor);
    const row = await this.db
      .prepare(`${SELECT} WHERE t.id=? AND ${allowed.sql}`)
      .bind(id, ...allowed.values)
      .first<TaskRow>();
    return row ? staffTask(row) : null;
  }

  /** Every task for one person that the actor may see. */
  async forPerson(actor: Actor, personId: string): Promise<StaffTask[]> {
    const allowed = scope(actor);
    const { results } = await this.db
      .prepare(
        `${SELECT} WHERE t.person_id=? AND ${allowed.sql} ORDER BY t.assigned_at DESC,t.id DESC LIMIT 50`,
      )
      .bind(personId, ...allowed.values)
      .all<TaskRow>();
    return results.map(staffTask);
  }

  /** Give a task to someone on the team, or on a project that has none. */
  async give(
    actor: Actor,
    input: { personId: string; committeeId: string | null; task: NewTask },
    now = new Date(),
  ): Promise<'ok' | 'invalid' | 'forbidden'> {
    if (!validTask(input.task, now)) return 'invalid';
    const id = ulid();
    const stamp = now.toISOString();
    await this.db.batch([
      giveTask(this.db, {
        id,
        task: input.task,
        personId: input.personId,
        committeeId: input.committeeId,
        actorId: actor.personId,
        stamp,
        when: {
          sql: `${MAY_LEAD} AND (EXISTS(SELECT 1 FROM committee_assignments WHERE person_id=? AND committee_id=? AND ended_at IS NULL)
            OR (? IS NULL AND EXISTS(SELECT 1 FROM volunteer_journeys WHERE person_id=? AND project_title IS NOT NULL)))`,
          values: [
            actor.personId,
            input.committeeId,
            input.personId,
            input.committeeId,
            input.committeeId,
            input.personId,
          ],
        },
      }),
      this.audit(actor, 'volunteer_task.give', { personId: input.personId, taskId: id, stamp }),
      notifyMember(this.db, input.personId, {
        kind: 'task_given',
        taskId: id,
        key: `task_given:${id}`,
        stamp,
        when: { sql: 'EXISTS(SELECT 1 FROM volunteer_tasks WHERE id=?)', values: [id] },
      }),
    ]);
    return (await this.entry(actor, id)) ? 'ok' : 'forbidden';
  }

  private audit(
    actor: Actor,
    action: string,
    { personId, taskId, stamp }: { personId: string; taskId: string; stamp: string },
  ): Statement {
    return this.db
      .prepare(
        `INSERT INTO staff_audits(id,actor_id,action,target_id,details,occurred_at)
         SELECT ?,?,?,?,?,? FROM volunteer_tasks WHERE id=? AND updated_at=?`,
      )
      .bind(
        ulid(),
        actor.personId,
        action,
        personId,
        JSON.stringify({ taskId }),
        stamp,
        taskId,
        stamp,
      );
  }

  /** The work is done. This is what moves someone on to their next task. */
  async confirm(actor: Actor, id: string, now = new Date()): Promise<boolean> {
    const current = await this.entry(actor, id);
    if (!current || !['assigned', 'submitted'].includes(current.state)) return false;
    const stamp = now.toISOString();
    const done = {
      sql: `EXISTS(SELECT 1 FROM volunteer_tasks WHERE id=? AND done_at=?)`,
      values: [id, stamp],
    };
    await this.db.batch([
      this.db
        .prepare(
          `UPDATE volunteer_tasks SET state='done',done_at=?,submitted_at=coalesce(submitted_at,?),confirmed_by=?,updated_at=? WHERE id=? AND state IN ('assigned','submitted') AND ${MAY_LEAD}`,
        )
        .bind(stamp, stamp, actor.personId, stamp, id, actor.personId, current.committeeId),
      this.db
        .prepare(
          `INSERT INTO engagement_events(id,person_id,type,occurred_at,source,reference,details,created_at)
           SELECT ?,?,'task_finished',?,'staff',?,json_object('title',?,'actorId',?),? WHERE ${done.sql} ON CONFLICT DO NOTHING`,
        )
        .bind(
          ulid(),
          current.personId,
          stamp,
          id,
          current.title,
          actor.personId,
          stamp,
          ...done.values,
        ),
      this.audit(actor, 'volunteer_task.confirm', {
        personId: current.personId,
        taskId: id,
        stamp,
      }),
      notifyMember(this.db, current.personId, {
        kind: 'task_confirmed',
        taskId: id,
        committeeId: current.committeeId,
        key: `task_confirmed:${id}`,
        stamp,
        when: done,
      }),
    ]);
    return (await this.entry(actor, id))?.state === 'done';
  }

  /** Set another day, which also hands a finished task back when it needs more work. */
  async changeDue(actor: Actor, id: string, dueOn: string, now = new Date()): Promise<boolean> {
    const current = await this.entry(actor, id);
    if (!current || !validDueDay(dueOn, now)) return false;
    const stamp = now.toISOString();
    const results = (await this.db.batch([
      this.db
        .prepare(
          `UPDATE volunteer_tasks SET due_on=?,state='assigned',updated_at=? WHERE id=? AND state IN ('assigned','submitted') AND ${MAY_LEAD}`,
        )
        .bind(dueOn, stamp, id, actor.personId, current.committeeId),
      this.audit(actor, 'volunteer_task.change_due', {
        personId: current.personId,
        taskId: id,
        stamp,
      }),
      notifyMember(this.db, current.personId, {
        kind: 'task_given',
        taskId: id,
        key: `task_due:${id}:${dueOn}:${stamp}`,
        stamp,
        when: {
          sql: `EXISTS(SELECT 1 FROM volunteer_tasks WHERE id=? AND updated_at=? AND state='assigned')`,
          values: [id, stamp],
        },
      }),
    ])) as { meta: { changes: number } }[];
    return (results[0]?.meta.changes ?? 0) > 0;
  }
}
