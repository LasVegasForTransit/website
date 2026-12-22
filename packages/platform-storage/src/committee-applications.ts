// Members ask to join a committee, through a posted role or the committee itself. A committee
// lead or staff administrator accepts, which creates an ordinary committee assignment (so Google
// and Discord access follow the existing reconcilers), or declines.
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import { ApplicationConversation, DECIDER } from './application-conversation';
import {
  AVAILABILITY_LIMIT,
  NOTE_LIMIT,
  type DecisionOutcome,
  type StaffApplication,
} from './application-records';
import { CommitteeService } from './committees';
import { AVAILABLE_SLOTS, isHourSlot } from './availability-hours';
import { queueApplicationAlert } from './application-alerts';
import { notifyMember, notifyResponsible } from './member-notices';
import { giveTask, validTask, type NewTask } from './volunteer-tasks';

export {
  AVAILABILITY_LIMIT,
  NOTE_LIMIT,
  RESPONSE_DAYS,
  type ApplicationMessage,
  type ApplicationState,
  type DecisionOutcome,
  type MemberApplication,
  type OpenCommittee,
  type StaffApplication,
} from './application-records';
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

export interface ApplicationTarget {
  committeeId: string | null;
  roleSlug: string | null;
  roleTitle: string | null;
}
export type SubmitOutcome =
  | { kind: 'ok'; id: string }
  | { kind: 'invalid' | 'duplicate' | 'already_on_committee' | 'unavailable' };
export interface ApplicationInput {
  note: string;
  availableHours?: readonly string[];
  ifNeededHours?: readonly string[];
  availability: string;
}

/** The text and hours to save, or null when something is too long or not an hour. */
function checkedInput(
  input: ApplicationInput,
): { note: string; availability: string; availableHours: string; ifNeededHours: string } | null {
  const note = input.note.trim();
  const availability = input.availability.trim();
  const chosen = input.availableHours ?? [];
  const possible = input.ifNeededHours ?? [];
  if (note.length > NOTE_LIMIT || availability.length > AVAILABILITY_LIMIT) return null;
  if (![...chosen, ...possible].every(isHourSlot)) return null;
  return {
    note,
    availability,
    availableHours: AVAILABLE_SLOTS.filter((slot) => chosen.includes(slot)).join(' '),
    // An hour marked both ways counts as free.
    ifNeededHours: AVAILABLE_SLOTS.filter(
      (slot) => possible.includes(slot) && !chosen.includes(slot),
    ).join(' '),
  };
}

export function validTarget(target: ApplicationTarget): boolean {
  if (target.roleSlug === null) return target.committeeId !== null && target.roleTitle === null;
  return (
    ROLE_SLUG.test(target.roleSlug) &&
    target.roleTitle !== null &&
    target.roleTitle.trim().length > 0 &&
    target.roleTitle.length <= 200
  );
}

/**
 * The team to add someone to: the one chosen, or the one they applied to. Null adds them to none,
 * which is allowed when the work has no team. Undefined means no team was chosen and one is needed.
 */
function teamFor(application: StaffApplication, chosen: string | null): string | null | undefined {
  if (chosen === null) return application.committeeId === null ? null : undefined;
  return chosen || (application.committeeId ?? undefined);
}

export class CommitteeApplicationService extends ApplicationConversation {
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
    input: ApplicationInput,
    now = new Date(),
  ): Promise<SubmitOutcome> {
    const checked = checkedInput(input);
    if (!checked || !validTarget(target)) return { kind: 'invalid' };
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
        checked.note,
        checked.availableHours,
        checked.ifNeededHours,
        checked.availability,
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
    const note = input.note.trim();
    const committeeId = teamFor(application, input.committeeId);
    if (
      committeeId === undefined ||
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
