import type { Db } from './db';
import { MEMBER_SINCE } from './membership-policy';
/** p is the target; bind the current viewer ID. A claim grants no authority. */
export const WELCOME_SCOPE = `EXISTS (SELECT 1 FROM people viewer
 WHERE viewer.id=? AND viewer.deleted_at IS NULL AND viewer.membership_status='member'
 AND (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=viewer.id)
 OR EXISTS(SELECT 1 FROM committee_assignments a JOIN member_team_interests i ON i.committee_id=a.committee_id
 WHERE a.person_id=viewer.id AND a.role='lead' AND a.ended_at IS NULL AND i.person_id=p.id)))`;
/** Names of the teams `p` is interested in, as a JSON array. */
export const TEAM_INTERESTS = `(SELECT json_group_array(name) FROM (SELECT t.name FROM member_team_interests i JOIN committees t ON t.id=i.committee_id WHERE i.person_id=p.id ORDER BY t.name))`;
/**
 * Being accepted onto a team is a welcome, so nobody is welcomed twice. Someone added to a team
 * during a welcome stays on the list until the person welcoming them finishes.
 */
export const UNWELCOMED = `NOT EXISTS (SELECT 1 FROM engagement_events e WHERE e.person_id=p.id
 AND e.type='welcomed' AND (${MEMBER_SINCE} IS NULL OR julianday(e.occurred_at)>=julianday(${MEMBER_SINCE})))
 AND (EXISTS(SELECT 1 FROM welcome_claims w WHERE w.person_id=p.id AND julianday(w.expires_at)>julianday('now'))
 OR (NOT EXISTS(SELECT 1 FROM committee_assignments a WHERE a.person_id=p.id AND a.ended_at IS NULL)
 AND NOT EXISTS(SELECT 1 FROM volunteer_tasks t WHERE t.person_id=p.id AND t.state<>'released')))`;
/**
 * The earliest join date still on the welcome list. People stay on it until someone welcomes
 * them; this only keeps out members who joined long before the list worked that way.
 */
export const WELCOME_FROM = `(SELECT julianday(effective_at)-60 FROM membership_rules WHERE version=3)`;
export async function canWelcomePerson(
  db: Db,
  actorId: string,
  personId: string,
): Promise<boolean> {
  return Boolean(
    await db
      .prepare(
        `SELECT 1 FROM people p WHERE p.id=? AND p.deleted_at IS NULL
    AND p.membership_status='member' AND ${WELCOME_SCOPE}`,
      )
      .bind(personId, actorId)
      .first(),
  );
}
