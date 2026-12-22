// What a team tells people who join it: the next meeting, its leads, and whether members can
// join without waiting for a reply.
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { addDays, isDay, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import type { Db } from './db';
import { notifyMember, notifyResponsible, responsibleFor, type Contact } from './member-notices';

export const MEETING_LIMIT = 200;
/** How long a team accepts people without a reply before it goes back to replying. */
export const INSTANT_JOIN_DAYS = 60;

export interface TeamDetails {
  id: string;
  name: string;
  /** The next meeting, or null when none is set or it has passed. */
  nextMeetingOn: string | null;
  nextMeetingDetails: string;
  /** Members join right away through this day. */
  instantJoinUntil: string | null;
  contacts: Contact[];
}
export async function teamDetails(
  db: Db,
  committeeId: string,
  now = new Date(),
): Promise<TeamDetails | null> {
  const row = await db
    .prepare(
      `SELECT id,name,next_meeting_on,next_meeting_details,instant_join_until FROM committees WHERE id=?`,
    )
    .bind(committeeId)
    .first<{
      id: string;
      name: string;
      next_meeting_on: string | null;
      next_meeting_details: string;
      instant_join_until: string | null;
    }>();
  if (!row) return null;
  const today = lasVegasDay(now);
  const upcoming = row.next_meeting_on !== null && row.next_meeting_on >= today;
  return {
    id: row.id,
    name: row.name,
    nextMeetingOn: upcoming ? row.next_meeting_on : null,
    nextMeetingDetails: upcoming ? row.next_meeting_details : '',
    instantJoinUntil:
      row.instant_join_until !== null && row.instant_join_until >= today
        ? row.instant_join_until
        : null,
    contacts: await responsibleFor(db, committeeId),
  };
}

const MAY_LEAD = `EXISTS(SELECT 1 FROM people s WHERE s.id=? AND s.deleted_at IS NULL AND s.membership_status='member' AND
  (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=s.id) OR
   EXISTS(SELECT 1 FROM committee_assignments l WHERE l.person_id=s.id AND l.committee_id=committees.id AND l.role='lead' AND l.ended_at IS NULL)))`;
const IS_ADMIN = `EXISTS(SELECT 1 FROM staff_administrators a JOIN people s ON s.id=a.person_id WHERE a.person_id=? AND s.deleted_at IS NULL AND s.membership_status='member')`;

/** Leads and administrators set the meeting. An empty date clears it. */
export async function saveNextMeeting(
  db: Db,
  actor: Actor,
  committeeId: string,
  input: { on: string; details: string },
): Promise<'ok' | 'invalid' | 'forbidden'> {
  const details = input.details.trim();
  if ((input.on && !isDay(input.on)) || details.length > MEETING_LIMIT) return 'invalid';
  const saved = await db
    .prepare(
      `UPDATE committees SET next_meeting_on=?,next_meeting_details=? WHERE id=? AND ${MAY_LEAD}`,
    )
    .bind(input.on || null, input.on ? details : '', committeeId, actor.personId)
    .run();
  return saved.meta.changes > 0 ? 'ok' : 'forbidden';
}

/** Administrators only. It turns itself off after 60 days. */
export async function setInstantJoin(
  db: Db,
  actor: Actor,
  { committeeId, on }: { committeeId: string; on: boolean },
  now = new Date(),
): Promise<boolean> {
  const stamp = now.toISOString();
  const until = on ? addDays(lasVegasDay(now), INSTANT_JOIN_DAYS) : null;
  const saved = (await db.batch([
    db
      .prepare(`UPDATE committees SET instant_join_until=? WHERE id=? AND ${IS_ADMIN}`)
      .bind(until, committeeId, actor.personId),
    db
      .prepare(
        `INSERT INTO staff_audits(id,actor_id,action,target_id,details,occurred_at) SELECT ?,?,'committee.instant_join',?,?,? WHERE ${IS_ADMIN}`,
      )
      .bind(ulid(), actor.personId, committeeId, JSON.stringify({ until }), stamp, actor.personId),
  ])) as { meta: { changes: number } }[];
  return (saved[0]?.meta.changes ?? 0) > 0;
}

export type JoinNowOutcome = 'joined' | 'already' | 'closed';
/** Join a team that is trying instant joining. Its lead hears about it and gives a first task. */
export async function joinTeamNow(
  db: Db,
  personId: string,
  committeeId: string,
  now = new Date(),
): Promise<JoinNowOutcome> {
  const id = ulid();
  const stamp = now.toISOString();
  const joined = {
    sql: 'EXISTS(SELECT 1 FROM committee_assignments WHERE id=?)',
    values: [id],
  };
  await db.batch([
    db
      .prepare(
        `INSERT INTO committee_assignments(id,person_id,committee_id,role,started_at,assigned_by,updated_at)
         SELECT ?,p.id,c.id,'member',?,p.id,? FROM people p JOIN committees c ON c.id=?
         WHERE p.id=? AND p.deleted_at IS NULL AND p.membership_status='member' AND c.instant_join_until>=? AND c.accepting_members=1
         ON CONFLICT(person_id,committee_id) WHERE ended_at IS NULL DO NOTHING`,
      )
      .bind(id, stamp, stamp, committeeId, personId, lasVegasDay(now)),
    db
      .prepare(
        `INSERT INTO engagement_events(id,person_id,type,occurred_at,source,reference,details,created_at)
         SELECT ?,?,'role_changed',?,'account',?,json_object('action','assign','committeeId',?,'role','member','endReason',NULL,'actorId',?,'oldRole',NULL,'newRole','member'),? WHERE ${joined.sql}`,
      )
      .bind(ulid(), personId, stamp, id, committeeId, personId, stamp, ...joined.values),
    db
      .prepare(
        `INSERT INTO reconcile_generations(person_id,target_id,generation) SELECT ?,?,1 WHERE ${joined.sql}
         ON CONFLICT(person_id,target_id) DO UPDATE SET generation=generation+1`,
      )
      .bind(personId, committeeId, ...joined.values),
    db
      .prepare(
        `INSERT INTO integration_outbox(id,kind,person_id,target_id,generation,payload,next_attempt_at,created_at,updated_at)
         SELECT ?,'committee_reconcile',g.person_id,g.target_id,g.generation,'{"source":"member_joined"}',?,?,? FROM reconcile_generations g
         WHERE g.person_id=? AND g.target_id=? AND ${joined.sql}`,
      )
      .bind(id, stamp, stamp, stamp, personId, committeeId, ...joined.values),
    db
      .prepare(
        `UPDATE committee_applications SET state='accepted',decided_at=?,decided_by=?,assignment_id=?,updated_at=?
         WHERE person_id=? AND committee_id=? AND state='submitted' AND ${joined.sql}`,
      )
      .bind(stamp, personId, id, stamp, personId, committeeId, ...joined.values),
    notifyMember(db, personId, {
      kind: 'team_joined',
      committeeId,
      key: `joined:${id}`,
      stamp,
      when: joined,
    }),
    notifyResponsible(db, {
      kind: 'team_joined',
      committeeId,
      aboutPersonId: personId,
      key: `joined_lead:${id}`,
      stamp,
      when: joined,
    }),
  ]);
  const current = await db
    .prepare(
      `SELECT id FROM committee_assignments WHERE person_id=? AND committee_id=? AND ended_at IS NULL`,
    )
    .bind(personId, committeeId)
    .first<{ id: string }>();
  if (current?.id === id) return 'joined';
  return current ? 'already' : 'closed';
}

/** Teams nobody can lead: no lead who is still a member. Administrators choose one. */
export async function teamsWithoutLead(db: Db): Promise<{ id: string; name: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT c.id,c.name FROM committees c WHERE c.id<>'board' AND NOT EXISTS(SELECT 1 FROM committee_assignments l JOIN people p ON p.id=l.person_id
         WHERE l.committee_id=c.id AND l.role='lead' AND l.ended_at IS NULL AND p.deleted_at IS NULL AND p.membership_status='member')
       AND (c.accepting_members=1 OR EXISTS(SELECT 1 FROM committee_assignments a WHERE a.committee_id=c.id AND a.ended_at IS NULL)) ORDER BY c.name`,
    )
    .bind()
    .all<{ id: string; name: string }>();
  return results;
}
