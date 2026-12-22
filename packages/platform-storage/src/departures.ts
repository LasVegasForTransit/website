// Leaving, as the member's own choice. There are three separate choices, and each does only
// what it says: turning off the newsletter (person-service.ts), leaving one team, and leaving
// LVBT. See person-service.md, "Leaving".
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import type { Db, SqlValue, Statement } from './db';
import { notifyResponsible } from './member-notices';

/** An administrator who can still sign in to the staff portal, other than the person bound. */
const ANOTHER_ADMINISTRATOR = `EXISTS(SELECT 1 FROM staff_administrators a JOIN people other ON other.id=a.person_id
  WHERE a.person_id<>? AND other.deleted_at IS NULL AND other.membership_status='member')`;
const IS_ADMINISTRATOR = `EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=?)`;

export interface OwnTeam {
  assignmentId: string;
  committeeId: string;
  name: string;
  role: 'member' | 'lead';
}
export interface LeavingSummary {
  teams: OwnTeam[];
  applications: { id: string; title: string }[];
  /** True when nobody else can administer the portal, so this person must add someone first. */
  onlyAdministrator: boolean;
}
export type LeaveOutcome = 'left' | 'only_administrator' | 'unavailable';

/** What ends when this person leaves, to show before they confirm. */
export async function leavingSummary(db: Db, personId: string): Promise<LeavingSummary> {
  const teams = await db
    .prepare(
      `SELECT a.id AS assignmentId,c.id AS committeeId,c.name,a.role FROM committee_assignments a
       JOIN committees c ON c.id=a.committee_id WHERE a.person_id=? AND a.ended_at IS NULL ORDER BY c.name`,
    )
    .bind(personId)
    .all<OwnTeam>();
  const applications = await db
    .prepare(
      `SELECT a.id,coalesce(a.role_title,c.name,'') AS title FROM committee_applications a
       LEFT JOIN committees c ON c.id=a.committee_id WHERE a.person_id=? AND a.state='submitted' ORDER BY a.submitted_at`,
    )
    .bind(personId)
    .all<{ id: string; title: string }>();
  const administrator = await db
    .prepare(`SELECT (${IS_ADMINISTRATOR} AND NOT ${ANOTHER_ADMINISTRATOR}) AS only_one`)
    .bind(personId, personId)
    .first<{ only_one: number }>();
  return {
    teams: teams.results,
    applications: applications.results,
    onlyAdministrator: Boolean(administrator?.only_one),
  };
}

interface EndTeams {
  personId: string;
  stamp: string;
  reason: 'stepped_back' | 'left_lvbt';
  operationId: string;
  /** Which open assignments end, for `committee_assignments` rows of this person. */
  which: { sql: string; values: SqlValue[] };
}
/** End the person's own assignments with the same history a staff change writes. */
function endOwnTeams(db: Db, input: EndTeams): Statement[] {
  const { personId, stamp, reason, operationId, which } = input;
  const rows = `FROM committee_assignments a WHERE a.person_id=? AND a.ended_at IS NULL AND ${which.sql}`;
  const values = [personId, ...which.values];
  return [
    db
      .prepare(
        `INSERT INTO engagement_events(id,person_id,type,occurred_at,source,reference,details,created_at)
         SELECT ? || ':' || a.id,a.person_id,'role_changed',?,'account',? || ':' || a.id,
           json_object('action','end','committeeId',a.committee_id,'role',a.role,'endReason',?,'actorId',a.person_id,'oldRole',a.role,'newRole',NULL),? ${rows}`,
      )
      .bind(operationId, stamp, operationId, reason, stamp, ...values),
    db
      .prepare(
        `INSERT INTO reconcile_generations(person_id,target_id,generation)
         SELECT a.person_id,a.committee_id,1 ${rows} ON CONFLICT(person_id,target_id) DO UPDATE SET generation=generation+1`,
      )
      .bind(...values),
    db
      .prepare(
        `INSERT INTO integration_outbox(id,kind,person_id,target_id,generation,payload,next_attempt_at,created_at,updated_at)
         SELECT ? || ':' || a.id,'committee_reconcile',a.person_id,a.committee_id,
           (SELECT generation FROM reconcile_generations g WHERE g.person_id=a.person_id AND g.target_id=a.committee_id),
           json_object('source','member_left'),?,?,? ${rows}`,
      )
      .bind(operationId, stamp, stamp, stamp, ...values),
    db
      .prepare(
        `UPDATE committee_assignments AS a SET ended_at=?,end_reason=?,ended_by=?,updated_at=?
         WHERE a.person_id=? AND a.ended_at IS NULL AND ${which.sql}`,
      )
      .bind(stamp, reason, personId, stamp, ...values),
  ];
}

/** Leave one team. Membership, the newsletter and every other team stay as they are. */
export async function leaveTeam(
  db: Db,
  personId: string,
  committeeId: string,
  now = new Date(),
): Promise<boolean> {
  const stamp = now.toISOString();
  const operationId = ulid();
  await db.batch([
    ...endOwnTeams(db, {
      personId,
      stamp,
      reason: 'stepped_back',
      operationId,
      which: { sql: 'a.committee_id=?', values: [committeeId] },
    }),
    notifyResponsible(db, {
      kind: 'team_left',
      committeeId,
      aboutPersonId: personId,
      key: `team_left:${operationId}`,
      stamp,
      when: {
        sql: `EXISTS(SELECT 1 FROM committee_assignments WHERE person_id=? AND committee_id=? AND ended_at=?)`,
        values: [personId, committeeId, stamp],
      },
    }),
  ]);
  const ended = await db
    .prepare(
      `SELECT 1 AS ok FROM committee_assignments WHERE person_id=? AND committee_id=? AND ended_at=?`,
    )
    .bind(personId, committeeId, stamp)
    .first<{ ok: number }>();
  return Boolean(ended);
}

/** End every email and contact permission. */
function endConsents(
  db: Db,
  input: {
    personId: string;
    stamp: string;
    id: string;
    when: { sql: string; values: SqlValue[] };
  },
): Statement[] {
  const { personId, stamp, id, when } = input;
  return [
    db
      .prepare(
        `INSERT INTO engagement_events(id,person_id,type,occurred_at,source,reference,created_at)
         SELECT ? || ':' || c.id,c.person_id,'unsubscribed',?,'account',c.id,? FROM consent_records c
         WHERE c.person_id=? AND c.scope='newsletter' AND c.withdrawn_at IS NULL AND ${when.sql} ON CONFLICT DO NOTHING`,
      )
      .bind(id, stamp, stamp, personId, ...when.values),
    ...['newsletter', 'event_reminders', 'volunteer_contact'].map((scope) =>
      db
        .prepare(
          `INSERT INTO consent_withdrawals(id,person_id,origin_person_id,scope,source,withdrawn_at,recorded_at)
           SELECT ?,?,?,?,'account',?,? WHERE ${when.sql}
             AND (?='newsletter' OR EXISTS(SELECT 1 FROM consent_records WHERE person_id=? AND scope=? AND withdrawn_at IS NULL))
           ON CONFLICT(origin_person_id,scope,source,withdrawn_at) DO NOTHING`,
        )
        .bind(
          ulid(),
          personId,
          personId,
          scope,
          stamp,
          stamp,
          ...when.values,
          scope,
          personId,
          scope,
        ),
    ),
    db
      .prepare(
        `UPDATE consent_records SET withdrawn_at=?,withdrawn_source='account',updated_at=?
         WHERE person_id=? AND withdrawn_at IS NULL AND ${when.sql}`,
      )
      .bind(stamp, stamp, personId, ...when.values),
  ];
}

/**
 * Leave LVBT: membership, teams, organization roles, staff access, waiting applications and
 * every email or contact permission end together, or nothing does. The account itself stays,
 * so the person can download their data, delete the account or join again.
 */
export async function leaveLvbt(db: Db, personId: string, now = new Date()): Promise<LeaveOutcome> {
  const stamp = now.toISOString();
  const id = ulid();
  // Every later write checks that this departure was recorded, so a refusal changes nothing.
  const left = `EXISTS(SELECT 1 FROM membership_departures WHERE id=? AND person_id=?)`;
  const guard = [id, personId];
  const before = await leavingSummary(db, personId);
  // Each team's lead hears once, about the team or the application that ended.
  const waiting = await db
    .prepare(
      `SELECT DISTINCT committee_id FROM committee_applications WHERE person_id=? AND state='submitted' AND committee_id IS NOT NULL`,
    )
    .bind(personId)
    .all<{ committee_id: string }>();
  const told = new Set([
    ...before.teams.map((team) => team.committeeId),
    ...waiting.results.map((row) => row.committee_id),
  ]);
  await db.batch([
    db
      .prepare(
        `INSERT INTO membership_departures(id,person_id,left_at,source,recorded_by,created_at)
         SELECT ?,p.id,?,'account',p.id,? FROM people p WHERE p.id=? AND p.deleted_at IS NULL AND p.membership_status='member'
           AND (NOT ${IS_ADMINISTRATOR} OR ${ANOTHER_ADMINISTRATOR})`,
      )
      .bind(id, stamp, stamp, personId, personId, personId),
    db
      .prepare(
        `INSERT INTO engagement_events(id,person_id,type,occurred_at,source,reference,created_at)
         SELECT ?,?,'left_lvbt',?,'account',?,? WHERE ${left}`,
      )
      .bind(ulid(), personId, stamp, id, stamp, ...guard),
    ...endConsents(db, { personId, stamp, id, when: { sql: left, values: guard } }),
    ...endOwnTeams(db, {
      personId,
      stamp,
      reason: 'left_lvbt',
      operationId: id,
      which: { sql: left, values: guard },
    }),
    db
      .prepare(
        `UPDATE committee_applications SET state='withdrawn',closed_reason='left_lvbt',decided_at=?,updated_at=?
         WHERE person_id=? AND state='submitted' AND ${left}`,
      )
      .bind(stamp, stamp, personId, ...guard),
    db
      .prepare(
        `UPDATE person_organization_roles SET ended_at=?,ended_by=?,updated_at=?
         WHERE person_id=? AND ended_at IS NULL AND ${left}`,
      )
      .bind(stamp, personId, stamp, personId, ...guard),
    db
      .prepare(`DELETE FROM staff_administrators WHERE person_id=? AND ${left}`)
      .bind(personId, ...guard),
    db
      .prepare(`DELETE FROM welcome_claims WHERE (person_id=? OR actor_id=?) AND ${left}`)
      .bind(personId, personId, ...guard),
    // Last, so a team that just lost its lead is reported to the administrators.
    ...[...told].map((committeeId) =>
      notifyResponsible(db, {
        kind: 'lvbt_left',
        committeeId,
        aboutPersonId: personId,
        key: `lvbt_left:${id}:${committeeId}`,
        stamp,
        when: { sql: left, values: guard },
      }),
    ),
  ]);
  const saved = await db
    .prepare('SELECT 1 AS ok FROM membership_departures WHERE id=?')
    .bind(id)
    .first<{ ok: number }>();
  if (saved) return 'left';
  const summary = await leavingSummary(db, personId);
  return summary.onlyAdministrator ? 'only_administrator' : 'unavailable';
}
