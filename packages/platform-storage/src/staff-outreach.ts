// What staff do to keep a volunteer moving between tasks: invite them to a team, or check in.
// Both are recorded as a check-in, which is what the next step in volunteer_journeys reads.
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { leadCommitteeIds } from '@lasvegasfortransit/platform-core/permissions';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import type { Db, SqlValue, Statement } from './db';
import { memberInterests, type MemberInterests } from './member-preferences';
import { notifyMember } from './member-notices';
import { STAFF_PERSON_SCOPE } from './staff-scope';
import { canWelcomePerson } from './welcome-scope';

export interface InvitableTeam {
  id: string;
  name: string;
  /** They picked this team as an interest. */
  interested: boolean;
  invitedAt: string | null;
}
export interface Outreach {
  personId: string;
  name: string;
  interests: MemberInterests;
  teams: InvitableTeam[];
}

const MAY_INVITE = `EXISTS(SELECT 1 FROM people s WHERE s.id=? AND s.deleted_at IS NULL AND s.membership_status='member' AND
  (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=s.id) OR
   EXISTS(SELECT 1 FROM committee_assignments l JOIN member_team_interests i ON i.committee_id=l.committee_id AND i.person_id=p.id
     WHERE l.person_id=s.id AND l.committee_id=c.id AND l.role='lead' AND l.ended_at IS NULL)))`;

/** The teams this staff member can invite someone to. Leads see only people interested in theirs. */
export async function outreachFor(
  db: Db,
  actor: Actor,
  personId: string,
): Promise<Outreach | null> {
  if (!(await canWelcomePerson(db, actor.personId, personId))) return null;
  const person = await db
    .prepare(
      `SELECT trim(coalesce(given_name,'')||' '||coalesce(family_name,'')) AS name FROM people WHERE id=? AND deleted_at IS NULL`,
    )
    .bind(personId)
    .first<{ name: string }>();
  if (!person) return null;
  const { results } = await db
    .prepare(
      `SELECT c.id,c.name,EXISTS(SELECT 1 FROM member_team_interests i WHERE i.person_id=p.id AND i.committee_id=c.id) AS interested,
         (SELECT max(n.created_at) FROM member_notices n WHERE n.person_id=p.id AND n.kind='team_invited' AND n.committee_id=c.id) AS invitedAt
       FROM committees c JOIN people p ON p.id=? WHERE c.accepting_members=1 AND c.taking_applications=1 AND ${MAY_INVITE}
         AND NOT EXISTS(SELECT 1 FROM committee_assignments a WHERE a.person_id=p.id AND a.committee_id=c.id AND a.ended_at IS NULL)
       ORDER BY interested DESC,c.name`,
    )
    .bind(personId, actor.personId)
    .all<{ id: string; name: string; interested: number; invitedAt: string | null }>();
  return {
    personId,
    name: person.name,
    interests: await memberInterests(db, personId),
    teams: results.map((team) => ({ ...team, interested: Boolean(team.interested) })),
  };
}

function checkIn(
  db: Db,
  input: { id: string; actor: Actor; personId: string; note: string; stamp: string },
  when: { sql: string; values: SqlValue[] },
): Statement {
  return db
    .prepare(
      `INSERT INTO engagement_events(id,person_id,type,occurred_at,source,reference,details,created_at)
       SELECT ?,p.id,'check_in_held',?,'staff',?,json_object('note',?,'actorId',?),? FROM people p
       WHERE p.id=? AND p.deleted_at IS NULL AND p.membership_status='member' AND ${when.sql} ON CONFLICT DO NOTHING`,
    )
    .bind(
      ulid(),
      input.stamp,
      input.id,
      input.note,
      input.actor.personId,
      input.stamp,
      input.personId,
      ...when.values,
    );
}

/** Email someone an invitation to a team. They still decide, and the team still replies. */
export async function inviteToTeam(
  db: Db,
  actor: Actor,
  input: { personId: string; teamId: string },
  now = new Date(),
): Promise<'ok' | 'already' | 'forbidden'> {
  const outreach = await outreachFor(db, actor, input.personId);
  const team = outreach?.teams.find((entry) => entry.id === input.teamId);
  if (!team) return 'forbidden';
  if (team.invitedAt) return 'already';
  const stamp = now.toISOString();
  const key = `team_invited:${input.teamId}:${input.personId}`;
  const invited = {
    sql: 'EXISTS(SELECT 1 FROM member_notices WHERE dedupe_key=? AND created_at=?)',
    values: [key, stamp],
  };
  await db.batch([
    notifyMember(db, input.personId, {
      kind: 'team_invited',
      committeeId: input.teamId,
      aboutPersonId: actor.personId,
      key,
      stamp,
    }),
    checkIn(db, { id: key, actor, personId: input.personId, note: '', stamp }, invited),
  ]);
  return 'ok';
}

/** "I checked in": someone on the actor's team, reached outside the portal. */
export async function recordCheckIn(
  db: Db,
  actor: Actor,
  input: { personId: string; note: string },
  now = new Date(),
): Promise<boolean> {
  const note = input.note.trim();
  if (note.length > 2000 || (!actor.staffAdmin && leadCommitteeIds(actor).length === 0))
    return false;
  const id = ulid();
  await checkIn(
    db,
    { id: `check_in:${id}`, actor, personId: input.personId, note, stamp: now.toISOString() },
    { sql: STAFF_PERSON_SCOPE, values: [actor.personId] },
  ).run();
  return Boolean(
    await db
      .prepare('SELECT 1 AS ok FROM engagement_events WHERE reference=? AND person_id=?')
      .bind(`check_in:${id}`, input.personId)
      .first(),
  );
}
